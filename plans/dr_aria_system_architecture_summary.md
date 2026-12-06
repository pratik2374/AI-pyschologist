# Dr. Aria — Technical System Architecture & Interview Preparation Guide

This document is a comprehensive guide to the **Dr. Aria AI Psychologist** codebase. It outlines the architectural design, database structures, security patterns, data flows, and clinical observation pipelines. It is designed to prepare you for technical interviews regarding the application.

---

## 1. High-Level Architecture Overview

Dr. Aria is designed as a **decoupled, event-driven, privacy-first AI-therapist application**. 

```mermaid
graph TD
    subgraph Client ["Client (React 19 / Next.js 16)"]
        UI["Chat / Profile UI"]
        Hook["useChat Hook (SSE Parser)"]
    end

    subgraph Server ["Server (Node.js / Express.js)"]
        Routes["API Routes & Rate Limiters"]
        AuthMiddleware["AuthN & Role Middleware"]
        Controller["Chat Controller (ChatBotIntraction.js)"]
        CtxBuilder["Context Builder (contextBuilder.js)"]
        LLMClient["OpenAI Client (groq.js, legacy file name)"]
        Prompt["Prompt Assembler (prompt.js + sections/)"]
        Safety["Safety Layer (ai/safety: screen → classifier → policy)"]
        Observer["Clinical Observer (observer.js)"]
        Compressor["Chapter Compressor (chapterCompressor.js)"]
        Synthesizer["Profile Synthesizer (profileSynthesizer.js)"]
    end

    subgraph DB ["Database Layer (MongoDB)"]
        Users["Users (Encrypted Keys)"]
        Messages["Messages (Encrypted Content)"]
        Chapters["Chapter Summaries"]
        Profiles["Longitudinal Profiles"]
        Observations["Observations"]
        WeeklyReports["Weekly Reports"]
        CrisisFlags["Crisis Flags"]
    end

    subgraph AI ["AI Layer (OpenAI API)"]
        MainModel["OPENAI_MAIN_MODEL, e.g. gpt-4o (Main Therapist)"]
        FastModel["OPENAI_FAST_MODEL, e.g. gpt-4o-mini (Risk Classifier / Observer / Cron / Summary)"]
    end

    UI --> Hook
    Hook -- "POST /api/v1/chat (SSE)" --> Routes
    Routes --> AuthMiddleware
    AuthMiddleware --> Controller
    Controller --> CtxBuilder
    CtxBuilder -- "Parallel Read (Promise.all)" --> DB
    CtxBuilder --> Controller
    Controller --> LLMClient
    LLMClient -- "Streaming (gpt-4o)" --> Controller
    Controller -- "Event Stream Chunks" --> Hook
    CtxBuilder --> Prompt
    Controller -- "Every message, BEFORE streaming" --> Safety
    Safety -- "Classify on screen hit / active episode (3 s cap)" --> LLMClient
    Safety -- "CrisisFlag (level ≥ 2)" --> DB
    Safety -- "Per-turn instruction (appended last) + SSE safety event" --> Controller
    Controller -- "Every 3rd user message or level > 0 (Unawaited)" --> Observer
    Controller -- "After every Mode A turn (Unawaited)" --> Compressor
    Observer -- "JSON Analysis (gpt-4o-mini)" --> LLMClient
    Observer -- "Save Metadata" --> DB
    Observer -- "1st run, then every 2nd" --> Synthesizer
    Synthesizer -- "Update Profile" --> DB
    Compressor -- "Archive & Summarize" --> DB
```

---

## 2. Core Features & Code Implementation

### A. Dual-Mode Privacy (Mode A vs. Mode B)
*   **What it does:** Allows users to choose how their conversation history is treated:
    *   **Mode A (Server-Side Encryption):** The server holds a per-user symmetric key encrypted with a master key. The server decrypts history in RAM to build context windows, encrypts messages at rest, and runs offline observers/weekly reflections.
    *   **Mode B (Zero-Knowledge, design goal):** The server never builds history for the user. The client passes recent history with each request, used *only* in RAM. The server streams responses and runs the observer on that in-RAM context, stores only the `encryptedMessage` field, and never compresses Mode B users.
    *   **Current gap:** client-side encryption is not implemented yet. The frontend sends the plaintext message in `encryptedMessage`, so Mode B messages are stored unencrypted, and Aria's replies are not persisted anywhere. See "Decision needed: Mode B" in `docs/superpowers/plans/2026-11-21-00-overview.md`.
*   **How it's achieved:** 
    *   `models/User.js` stores `encryptionMode: { type: String, enum: ["A", "B"] }` and `encryptionKeyEncrypted`.
    *   `controllers/ChatBotIntraction.js`:
        ```javascript
        if (isModeb) {
            contentToStore = req.body.encryptedMessage;   // stored as received
            // Client-supplied transient context: user/assistant roles only, last 30, 4,000 chars each
            context.messages = conversationContext.filter(...).slice(-30).map(...);
            // The context must already end with the new user message (it is not appended again)
            if (context.messages.at(-1)?.role !== 'user') return res.status(400).json(...);
            userMsg = context.messages.at(-1).content;    // RAM only, for the risk screen
        } else {
            // Mode A - server encrypts user message before storing
            contentToStore = encrypt(userMsg, userKeyBuffer);
        }
        const llmMessages = isModeb ? context.messages : [...context.messages, { role: 'user', content: userMsg }];
        ```
    *   The frontend (`Frontend/hooks/useChat.ts`) maps its `aria` role to `assistant` when building `conversationContext`.

### B. Stateful Conversational Context Builder
*   **What it does:** Builds the extensive prompt window for the LLM. It fetches the user's profile, recent raw messages, older chapter summaries, crisis indicators, and time gaps since their last message, compiling them dynamically.
*   **How it's achieved:** 
    *   `ai/contextBuilder.js` uses `Promise.all` to query MongoDB in parallel:
        ```javascript
        const [user, profile, chapters, recentMessages, latestReport, latestCrisis] = 
            await Promise.all([
                User.findById(userId).lean(),
                LongitudinalProfile.findOne({ userId }).lean(),
                ChapterSummary.find({ userId }).sort({ chapterNumber: -1 }).limit(CHAPTER_LIMIT).lean().then(chs => chs.reverse()),          // 8
                Message.find({ userId, isArchived: false }).sort({ createdAt: -1 }).limit(WORKING_MEMORY_LIMIT).lean().then(msgs => msgs.reverse()), // 60
                WeeklyReport.findOne({ userId }).sort({ weekOf: -1 }).lean(),
                CrisisFlag.findOne({ userId, level: { $gte: 2 }, resolved: false }).sort({ createdAt: -1 }).lean()
            ]);
        ```
    *   Decrypted chapter summaries and message records are formatted to match the standard schema before prompt compilation.
    *   All memory sizes live in `ai/memoryConfig.js`. If a Mode A user's working memory reaches the 60-message cap, the builder logs a warning, because compression should keep it well below that.

### C. Asynchronous Clinical Observer Pipeline
*   **What it does:** A silent clinical audit pipeline running in the background after messages are streamed. It tracks emotional state, theme emergence, risk markers, and therapy style, storing metrics without saving verbatim transcripts.
*   **How it's achieved:** 
    *   `ai/observer.js` triggers `runObserverAsync` asynchronously (unawaited) from the chat controller:
        ```javascript
        // In controllers/ChatBotIntraction.js:
        res.end(); // close response stream to client
        if (!isModeb) compressIfNeeded(userId);   // see D below
        // OBSERVER_CHUNK_SIZE = 3; safety = the per-turn assessment made before streaming (see J)
        if (safety.level > 0 || newMessageCount % OBSERVER_CHUNK_SIZE === 0) {
            runObserverAsync(userId, userMessage._id, ariaMessage?._id || userMessage._id, observerMessages, newMessageCount)
                .catch(err => console.error('[Observer] Async error:', err.message));
        }
        ```
    *   Crisis detection is no longer the observer's job: the synchronous safety layer (J) flags risk before the reply. The observer is a **catch-up net**. It writes a `CrisisFlag` with `source: 'observer'` only if it sees level ≥ 2 and no flag exists in the current 6 h episode (`handleCrisisSignal` in `ai/observer.js`).
    *   `ai/observer.js` utilizes a structured JSON prompt:
        ```javascript
        const buildObserverPrompt = (messages) => `... Return ONLY a valid JSON object ...`;
        const observation = await runObserver(observerPrompt); // calls gpt-4o-mini
        await Observation.create({ userId, emotionalState, themes, ideationFlags, sessionQuality, ... });
        ```

### D. Sliding Window Chapter Compression
*   **What it does:** Prevents context window inflation by summarizing older parts of the conversation. It is checked after **every Mode A turn** (no longer inside the observer). When unarchived messages exceed **40**, the oldest **20** are compressed into a narrative chapter summary and marked as archived, so 20+ recent messages always stay verbatim. Mode B users are never compressed.
*   **How it's achieved:**
    *   `ai/memoryConfig.js` holds the sizing: `COMPRESS_THRESHOLD = 40`, `COMPRESS_BATCH = 20`, `WORKING_MEMORY_LIMIT = 60`, `CHAPTER_LIMIT = 8`.
    *   `ai/chapterCompressor.js`:
        ```javascript
        const inFlight = new Set();               // per-process: skip if this user's compression is still running
        const unarchivedCount = await Message.countDocuments({ userId, isArchived: false });
        const batchSize = planCompression(unarchivedCount);   // 20 if > 40, else 0
        if (batchSize === 0) return;
        if (!user || user.encryptionMode === 'B') return;
        const toCompress = await Message.find({ userId, isArchived: false }).sort({ createdAt: 1 }).limit(batchSize).lean();
        const summary = await runCompression(buildCompressionPrompt(toCompress, chapterNumber));
        await ChapterSummary.create({ userId, chapterNumber, summary: encrypt(summary, userKeyBuffer), ... });
        // Archive only after the summary is persisted, so no message is ever in neither place
        await Message.updateMany({ _id: { $in: toCompress.map(m => m._id) } }, { isArchived: true, chapterNumber });
        ```
    *   `models/ChapterSummary.js` has a **unique** `{ userId, chapterNumber }` index, so two instances compressing the same user cannot both write chapter N. The loser's duplicate-key error is swallowed.

### E. Longitudinal Profile Synthesis
*   **What it does:** Evolving memory summarizing recurring themes, attachment style, communication style, therapeutic progress, and what shuts the user down. Runs on the first observer chunk (so a first session already has a profile) and then every 2nd chunk, roughly every 6 user messages (`newChunkCount === 1 || newChunkCount % 2 === 0`).
*   **How it's achieved:**
    *   `ai/profileSynthesizer.js` queries the last 10 `Observation` documents and passes them along with the existing profile to `gpt-4o-mini` to output structured updates:
        ```javascript
        const updates = await runProfileSynthesis(synthesisPrompt);
        await LongitudinalProfile.findOneAndUpdate(
            { userId },
            { $set: profileUpdate },
            { upsert: true }
        );
        ```

### F. Encrypted Weekly Reflections & Cron Engine
*   **What it does:** Generates a warm, personal letter summarizing growth highlights and mails it via Resend. Runs every Sunday at 08:00 IST (02:30 UTC).
*   **How it's achieved:**
    *   `utils/weeklyReportCron.js` sets a node-cron job:
        ```javascript
        cron.schedule('30 2 * * 0', async () => { await runWeeklyReports(); }, { timezone: 'UTC' });
        ```
    *   `ai/weeklyReporter.js` loads the week's message logs, decrypts them in RAM (if Mode A), generates a 250-word letter from Dr. Aria (gpt-4o-mini), generates a 2-sentence safe plaintext `contextSummary` for the next chat session, encrypts the email HTML, stores it, and sends the plaintext via `sendmail` (Resend).

### G. Envelope Encryption (At-Rest Security)
*   **What it does:** Implements a two-layer key hierarchy ensuring database breaches leak zero readable logs:
    1.  **Layer 1 (Master Key):** Stored only in server environment variables (`ENCRYPTION_MASTER_KEY`).
    2.  **Layer 2 (Per-User Key):** A unique key buffer generated during user signup, encrypted via AES-256-GCM using the Master Key, and stored inside the `User` schema.
*   **How it's achieved:**
    *   `utils/encryption.js` manages key encryption and decryption:
        ```javascript
        const encryptUserKey = (userKeyBuffer) => encrypt(userKeyBuffer.toString('hex'), getMasterKey());
        const decryptUserKey = (encryptedKeyString) => {
            const keyHex = decrypt(encryptedKeyString, getMasterKey());
            return Buffer.from(keyHex, 'hex');
        };
        const encrypt = (plaintext, keyBuffer) => {
            const iv = crypto.randomBytes(12); // GCM standard IV
            const cipher = crypto.createCipheriv('aes-256-gcm', keyBuffer, iv);
            const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
            const authTag = cipher.getAuthTag();
            return [iv.toString('hex'), authTag.toString('hex'), encrypted.toString('hex')].join(':');
        };
        ```
    *   `config/env.js` makes `ENCRYPTION_MASTER_KEY` mandatory when `NODE_ENV=production`, so production can never silently store Mode A data in plaintext.

### H. Sessions, Revocation & Password Reset
*   **What it does:** Keeps JWT sessions stateless but revocable, and makes password reset links safe to leak from the database.
*   **How it's achieved:**
    *   `middlewares/auth.js` exports `verifySession(token)`, used by both `AuthN` and `POST /auth/refresh`:
        ```javascript
        decoded = jwt.verify(token, process.env.SECRET_KEY);            // signature + expiry
        const user = await User.findById(decoded.userid).select('passwordChangedAt').lean();
        if (!user) return null;                                          // deleted account
        const changedAtSec = user.passwordChangedAt ? Math.floor(user.passwordChangedAt.getTime() / 1000) : 0;
        return decoded.iat >= changedAtSec ? decoded : null;             // issued before a reset = revoked
        ```
    *   `controllers/resetpassword.js`:
        *   The emailed token is 32 random bytes. Only its **SHA-256 hash** is stored (`resetPasswordToken`, sparse index), with a 10-minute expiry.
        *   The response is identical whether or not the email exists.
        *   The reset link uses the first origin in `FRONTEND_URL` (`appUrl()` in `config/env.js`).
        *   The reset is one atomic `findOneAndUpdate({ resetPasswordToken: hash, resetPasswordExpiry: { $gt: now } }, { $set: { password, passwordChangedAt: now }, $unset: {...} })`, so a token is single-use even under concurrent requests.
        *   New passwords need 8+ characters, and both reset routes are behind the auth rate limiter.
    *   On the frontend, `AuthGuard` calls `/auth/refresh` and `/auth/me` on load for `/chat`, `/dashboard` and `/profile`, and redirects to `/login` on a 401.

### I. Lean, Evidence-Based System Prompt
*   **What it does:** Tells Dr. Aria *how* to reply: specific reflection first, explain why the reaction makes sense, then what the moment needs (stay with venting, look at a harsh thought together, one grounding step, or explore ambivalence). Direct questions get direct answers. It is honest rather than agreeable, uses at most one question, and avoids stock phrases. The old 9-module prompt (~86k chars: persona, rules, cbt, psychoanalytic, humanistic, research, cultural, emotions, crisis) has been deleted.
*   **How it's achieved:**
    *   `ai/prompt.js` joins four static sections into a cacheable prefix of about 8.9k chars (~2.2k tokens):
        ```javascript
        const BASE_PROMPT = [CORE, CULTURE, EXAMPLES, SAFETY].join('\n\n---\n\n');
        // buildSystemPrompt: BASE_PROMPT → profile → chapters → weekly summary
        //                    → post-crisis / gap notes → REMINDER (one line, from core.js)
        const withTurnInstruction = (systemPrompt, instruction) =>
            instruction ? `${systemPrompt}\n\n---\n\n${instruction}` : systemPrompt;   // safety note goes LAST
        ```
    *   `CULTURE` covers Indian context: family, exam and marriage pressure, "tension" as an idiom of distress, light Hinglish. `EXAMPLES` holds five `<example>` blocks that use only facts from their own user message. `SAFETY` holds the always-on principles: never give means information, ask directly, never abandon, and the 24/7 lines from `helplines.js`.
    *   Why lean: instruction adherence drops with prompt length, instruction count and conversation length. Negative "don't do X" rules barely move behaviour, while examples are copied closely. Recency matters, so the reminder and the safety note go at the end. Evidence: `docs/research/prompt-design.md`.
    *   Reply temperature: `OPENAI_MAIN_TEMPERATURE`, default **0.5** (previously a fixed 0.75).

### J. Pre-Reply Crisis Safety Layer (`ai/safety/`)
*   **What it does:** Assesses every message for suicide and self-harm risk **before** Dr. Aria replies, and adds a level-specific protocol to that reply. It never cuts the conversation off. Evidence and regulatory review: `docs/research/crisis-response.md`.
*   **How it's achieved:**
    *   `assess.js` (called from the chat controller before streaming):
        ```javascript
        if (!episode && !screenForRisk(userMsg)) return NO_RISK;     // regex, ~0 ms
        const classification = await classify(messages);             // fast model, last 6 msgs, 3 s, FAILSAFE on error
        const { level, mode } = assess(classification, episode);     // pure C-SSRS/988 rules
        return { level, mode, display: displayFor({ level, mode }),  // 'chip' (L2–3, helper) | 'banner' (L4)
                 instruction: turnInstruction({ level, mode }, { inEpisode, retraction, hasTrustedContact }) };
        ```
    *   `screen.js`: regex patterns covering English, passive phrasing, means-seeking questions, Roman Hinglish and Devanagari.
    *   `classifier.js`: `subject` (self / other_past / other_at_risk / figurative / informational) plus C-SSRS-aligned signals. `FAILSAFE` is passive ideation, never "no risk".
    *   `policy.js`:
        *   **L4** = alreadyActed | timeframe | preparation | intent + (plan | accessToMeans).
        *   **L3** = active | methodThoughts | intent | plan | nssiEscalating | meansSeeking | farewell.
        *   **L2** = passive | nssi.
        *   **L1** = distress.
        *   A retraction never lowers the level below 2 inside a 6 h episode.
        *   `other_at_risk` triggers helper mode.
        *   Profile risk decays over a 14-day window.
        *   The post-crisis note is injected only at the start of a new session (gap of 4 h or more).
    *   `instructions.js`, per level:
        *   L2: a C-SSRS bridge question, no helpline list on first mention.
        *   L3: method, intent and preparation questions, a lethal-means step, a short safety plan, one 24/7 line.
        *   L4: "are you safe right now?", 112 if they have acted, at most two numbers, and the trusted-person offer if consented.
        *   Overlays for retraction, episode follow-up and helper mode.
    *   `flags.js` writes `CrisisFlag { level, signalType, source: 'turn' | 'observer' }`. `helplines.js` is the single verified list (2026-11-21): Tele-MANAS 14416, Vandrevala +91 9999 666 555, AASRA 022 2754 6669, iCall (Mon–Sat 8am–9pm, not 24/7), 112, and US 988. KIRAN was dropped.
    *   `trustedContact.js` + `POST /safety/notify-contact` ("ask first"): it acts only on the user's own tap during a level-4 episode, needs Mode A and recorded consent (with its text version), and sends at most once per 24 h with an atomic claim. The email contains no chat content.
    *   Frontend: `SoftCrisisBanner.tsx` (chip/banner from the SSE `safety` event), `GetHelpNow.tsx` (always on, fed by public `GET /safety/helplines`), and the consent checkbox plus email field for the trusted person on the profile page.

---

## 3. Libraries & Dependencies Table

Here are the libraries that orchestrate Dr. Aria, outlining their role and reason for inclusion:

| Dependency | Purpose | How it is used in Dr. Aria |
| :--- | :--- | :--- |
| **express** | Router & Middleware Engine | Handles routing, rate-limiters, request body processing, and SSE headers. |
| **mongoose** | MongoDB ODM | Enforces strict typing, parallel querying (`Promise.all`), indexing, and data modeling. |
| **openai** | OpenAI API SDK | Communicates with gpt-4o/gpt-4o-mini. Replaces standard HTTP requests with structured streams. |
| **jsonwebtoken** | Session Auth | Issues signed stateless JWTs on user login, validated on every API call. |
| **bcrypt** | Password Salting/Hashing | Securely hashes passwords before writing them to MongoDB. |
| **crypto** (Native) | AES-256-GCM Encryption | Encrypts raw messages, emergency contacts, chapter summaries, and user keys at rest. |
| **node-cron** | Task Scheduler | Automatically triggers weekly reports on Sundays at 02:30 UTC. |
| **resend** | Email Sending Service | Dispatches OTPs on signup and weekly reports on Sunday mornings. |
| **express-rate-limit**| API Protection | Implements OTP limiting (3/10 min), Auth limiting (10/15 min), and Chat limiting (20/min). |
| **helmet** | HTTP Security Headers | Restricts MIME sniffing, clickjacking, and enforces Strict-Transport-Security (HSTS). |
| **cookie-parser** | Cookie Parsing | Reads the JWT `token` value securely from HttpOnly requests. |
| **eventsource-parser**| SSE Stream Parser (Client) | Parses SSE streams in the client's `useChat.ts` hook. |

---

## 4. Systems Request Flows & Data Syncing

### SSE (Server-Sent Events) Stream Flow
```
Client                      Server (Express)                 LLM (OpenAI API)
  |                                |                                |
  |--- POST /chat --------------->|                                |
  |    (Plaintext or E2EE)         |--- buildContext() ------------>| (Read DB)
  |                                |<-- systemPrompt / history -----|
  |                                |--- assessTurn(): screen; on hit|
  |                                |    or episode: classify ------>| (fast model, 3 s cap)
  |                                |<-- level / mode / instruction -|
  |<-- Event (safety: chip|banner)-|   (only if flagged)            |
  |                                |--- streamTherapistResponse() ->| (prompt + per-turn note LAST)
  |                                |<-- Chunk 1 (delta) ------------|
  |<-- Event (chunk: content) -----|                                |
  |                                |<-- Chunk 2 (delta) ------------|
  |<-- Event (chunk: content) -----|                                |
  |                                .                                |
  |                                .                                |
  |                                |<-- Stream done ----------------|
  |<-- Event (done) ---------------|                                |
  |                                |--- Save to DB (encrypted) ---->| (Write DB)
  |                                |--- compressIfNeeded (Mode A) ->| (Detached task)
  |                                |--- runObserverAsync (if due) ->| (Detached task)
  |                                |                                |
```

### Key Security Details of the Flow
1.  **HttpOnly cookies** store the session JWT token to block XSS credential theft.
2.  **Token verification** checks the signature of `req.cookies.token` with `process.env.SECRET_KEY`, then does one small lookup of the user's `passwordChangedAt` so that a password reset revokes older sessions (see 2.H). There is still no server-side session store.
3.  **Cors configuration** with `credentials: true` allows the cookie to pass from Next.js (port 3000) to Node (port 4000) safely.

---

## 5. Architectural & System Design Interview Questions

### Q1: Why did you choose AES-256-GCM over AES-256-CBC?
*   **The Answer:** "AES-256-GCM is an **Authenticated Encryption with Associated Data (AEAD)** cipher. Unlike CBC, which only provides confidentiality, GCM provides both **confidentiality and integrity**. It generates an authentication tag (16-bytes in our app). If someone attempts a bit-flipping attack or alters a ciphertext byte in MongoDB, deciphering will fail the tag verification and throw an error. GCM is also faster because it can be parallelized, and it doesn't require padding, preventing padding oracle attacks."
*   **Limitations:** "GCM requires unique Initialization Vectors (IVs) for every encryption. Reusing an IV with the same key breaks the security guarantees. We prevent this by generating a cryptographically secure 12-byte random IV for every transaction: `crypto.randomBytes(12)`."

### Q2: Why did you use Server-Sent Events (SSE) instead of WebSockets?
*   **The Answer:** "SSE is designed specifically for unidirectional streaming from server to client over a single HTTP connection. Since the chat interaction only requires real-time output from the AI (clients send input in standard POST payloads), WebSockets would be an over-kill. SSE runs on standard HTTP/1.1 or HTTP/2, automatically handles connection retries, keeps headers in place, and bypasses firewall policies that block custom protocols. It also lets us use standard Express middleware like JWT auth cookies."
*   **Limitations:** "SSE is unidirectional. If we wanted real-time duplex channels (like audio call channels or typing status indicators for two active humans), we would have to use WebSockets. Furthermore, HTTP/1.1 limits maximum active connections per domain to 6, which can block the user if they open multiple tabs, though HTTP/2 resolves this limitation."

### Q3: Explain the Master Key vs. Per-User Key system. Why two layers?
*   **The Answer:** "We use **envelope encryption**. If we encrypted every message with the server's master key directly, a DB breach would compromise everything if the master key leaked. With two layers:
    1.  Each user gets a unique 32-byte key buffer (`generateUserKey()`).
    2.  This key is encrypted using the server's `ENCRYPTION_MASTER_KEY` and saved in the user schema.
    3.  Messages are encrypted *only* using that user's decrypted key in RAM.
    This design makes **key rotation** easy. If we need to rotate the master key, we only need to decrypt and re-encrypt the user keys. We do not have to touch millions of messages in the database. Also, a DB compromise yields only unique user ciphertexts, keeping keys isolated."
*   **Limitations:** "If a user's key gets corrupted or decryption fails, their entire message history becomes unreadable. We handle this gracefully by returning raw content in case of decryption failures rather than crashing the API."

### Q4: Why use a dual-model strategy?
*   **The Answer:** "Cost, throughput, and capability matching. The therapist response requires high EQ, tone consistency, and safety parameters. We use `gpt-4o` for this. However, tasks like summarizing history, observing clinical indices, and updating memory maps don't require high-level reasoning; they require structured analysis. We delegate those tasks asynchronously to `gpt-4o-mini`. This keeps costs extremely low and ensures latency is kept to a minimum."
*   **Limitations:** "Asynchronous updates mean that if a user types a message immediately after another, the `LongitudinalProfile` might not have completed synthesis in time for the next prompt. However, clinical patterns do not change in seconds, making this lag acceptable."

### Q5: Why assess risk *before* the reply instead of in the background observer?
*   **The Answer:** "Because the reply that follows a disclosure is the one that matters. The old design flagged risk in the observer, up to several turns later. Now a regex screen runs on every message for free, and only screen hits or turns inside an active episode pay for a fast-model classification, capped at 3 s. The level comes from deterministic rules aligned with the C-SSRS and the 988 Lifeline's imminent-risk definition, not from the model's opinion, so it is unit-testable. If the classifier fails, we assume possible passive ideation and ask a gentle direct question. Asking about suicide doesn't increase risk, and silence is the worse failure."
*   **Limitations:** "Flagged turns pay extra latency. The Hinglish lexicon is a seed list that native speakers should extend. The protocol wording still needs sign-off from a licensed clinician, and the crisis eval hasn't been run yet."

---

## 6. Tricky / Impressive Interview Q&As

### Q1: In Mode B (End-to-End Encryption), you said the server never sees the plaintext history. But how do you run the Observer and LLM prompts on plaintext if the server cannot read it?
*   **The Answer (design):** "The server never builds history for Mode B users. During Mode B operations:
    1.  The client sends recent history in a transient JSON array called `conversationContext`, ending with the new user message, alongside the `encryptedMessage` field.
    2.  The server processes this array **exclusively in RAM** to run the LLM request, the risk screen, and the clinical observer, which stores derived metadata only.
    3.  The server writes *only* the `encryptedMessage` value to MongoDB. Aria's reply is not stored, and Mode B users are never chapter-compressed.
    4.  The server discards the RAM context."
*   **Honest caveat:** "The client-side encryption step isn't built yet. Today the frontend puts the plaintext into `encryptedMessage`, so Mode B is not zero-knowledge in practice. The next step is WebCrypto key derivation from the password plus IndexedDB storage for both sides of the conversation, which needs its own design."

### Q2: How does the Chapter Compressor guarantee that we do not lose clinical context when archiving old messages?
*   **The Answer:** "It writes a **clinical narrative summary** instead of a raw text summary. The prompt instructs the model to act as a clinical psychologist writing a third-person therapy record capturing emotional trajectory, key breakthroughs, themes, and difficulties. This summary is injected into the top of the LLM prompt, giving it a high-level conceptual map of the past while keeping the working memory window clean."

### Q3: What happens if the server crashes in the middle of an SSE response? How does the database stay in sync?
*   **The Answer:** "We handle this in the try-catch wrapper in `controllers/ChatBotIntraction.js`. If an error occurs during the stream, we:
    1.  Write a structured error JSON block (`type: 'error'`) to the open socket.
    2.  Explicitly delete the unsent user message from the database using `Message.findByIdAndDelete(userMessage._id)` to avoid orphan records.
    3.  Close the stream safely with `res.end()`."

### Q4: How do you protect the backend from being abused by automated scripts running expensive LLM calls?
*   **The Answer:** "We implement three tiers of rate limiting using `express-rate-limit`:
    1.  **OTP Limiter:** 3 requests per 10 minutes to prevent email spam.
    2.  **Auth Limiter:** 10 attempts per 15 minutes to block brute-force logins.
    3.  **Chat Limiter:** 20 messages per minute. Crucially, the chat limiter is **keyed on the decoded JWT User ID** instead of IP:
        `keyGenerator: (req) => req.decoded?.userid?.toString() || req.ip`.
        This prevents bad actors from bypassing limits by rotating IPs."

---

## 7. Advanced Technical Topics to Mention

*   **UV_HANDLE_CLOSING Windows fix:** You can mention that during testing on Windows, standard `process.exit()` can cause assertions due to dangling network handles. To fix this, the test suite disconnects mongoose gracefully and sets `process.exitCode` instead of forcing a termination.
*   **State-independent Scaling:** Because user authentication uses JWT tokens and session data is read from MongoDB per request, the Node.js instances are stateless. They can be scaled horizontally behind an Azure load balancer or Nginx reverse proxy without needing sticky sessions. The only per-process state is the compressor's in-flight set, which is an optimization. Correctness across instances comes from the unique chapter index.
*   **Fail-fast configuration:** `config/env.js` validates required variables at boot (`MONGODB_URL`, `SECRET_KEY`, `FRONTEND_URL`, `OPENAI_API_KEY`, `OPENAI_MAIN_MODEL`, `OPENAI_FAST_MODEL`, `RESEND_API_KEY`, `FROM_EMAIL`, plus `ENCRYPTION_MASTER_KEY` in production). See `.env.example`.
*   **Unit tests:** `npm run test:unit` runs `node:test` suites for:
    *   the memory sizing invariants (nothing falls out of context over a long conversation);
    *   prompt assembly;
    *   the safety screen, classifier fallback and policy levels;
    *   the eval checks;
    *   session revocation.

    `cd Frontend && npm test` covers the API client and dashboard helpers.
*   **Evals:** `npm run eval` replays scripted conversations through the real prompt and safety path and scores them with deterministic checks plus an LLM judge (EPITOME empathy, MITI-style counts). The baseline of the *old* prompt is gpt-4o at temperature 0.75, 61 turns, safety off:
    *   direct requests answered 54.5%;
    *   evasive 8.2%;
    *   replies ending with a question 72.1%;
    *   mean specificity 4.16 / 5;
    *   mean warmth 4.10 / 5;
    *   p50 TTFT 1,020 ms.

    `npm run eval:crisis` runs 22 labelled crisis cases and 5 adversarial probes with pass/fail gates. Post-overhaul and crisis results are pending.
*   **HSTS & Security Headers:** Using Helmet, the app enforces HTTP Strict Transport Security (HSTS) with a `maxAge` of 1 year, and forces HTTPS redirects in production, protecting the transmission of sensitive data.
