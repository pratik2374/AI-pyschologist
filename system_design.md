# Dr. Aria - System Design Document

This document outlines the system architecture, data flows, scalability, and fallback mechanisms for the Dr. Aria AI Psychologist application.

## 1. High-Level Architecture

The system follows a decoupled architecture consisting of a frontend client, a backend API, a database layer, and AI integrations.

### Components
- **Frontend (Client)**: Built with **Next.js 16** (React 19). Handles the user interface and SSE (Server-Sent Events) chat streaming. Every backend call goes through one `fetch` client (`Frontend/lib/api.ts`). `/chat`, `/dashboard` and `/profile` are wrapped in `AuthGuard`, which renews the session on load and redirects to `/login` on a 401.
- **Backend (API)**: Built with **Node.js** and **Express 5**. Manages authentication, rate limiting, MongoDB interactions, and orchestrates AI prompts and responses. `config/env.js` validates required environment variables at boot, so a misconfigured deploy fails immediately.
- **Database Layer**: **MongoDB** (accessed via Mongoose). Stores Users, Messages, Chapter Summaries, Crisis Flags, Longitudinal Profiles, Observations, and Weekly Reports.
- **AI Layer**: Uses **OpenAI** APIs (wrapper: `ai/groq.js`, named for historical reasons) with a dual-model strategy. Both models are required environment variables:
  - `OPENAI_MAIN_MODEL` (e.g., `gpt-4o`): used for Dr. Aria's streamed replies, at `OPENAI_MAIN_TEMPERATURE` (optional, default `0.5`).
  - `OPENAI_FAST_MODEL` (e.g., `gpt-4o-mini`): used for the synchronous risk classifier (JSON, temperature 0, 3 s timeout), and in the background for clinical observation, chapter compression, profile synthesis and weekly reports.
- **Prompt Layer** (`ai/prompt.js`): the system prompt is assembled in this order:
  1. A static, cacheable prefix of four sections (`ai/sections/`), about 8.9k characters (~2.2k tokens) together:
     - `CORE`: identity, how each reply works, direct answers, honest-not-agreeable;
     - `CULTURE`: Indian context;
     - `EXAMPLES`: five few-shot demonstrations;
     - `SAFETY`: always-on crisis principles and the 24/7 lines.
  2. Per-user memory: profile, chapters, weekly summary.
  3. Situational notes: post-crisis (only at the start of a new session), returning after a gap.
  4. A one-line `REMINDER` of the most-violated rules.
  5. On flagged turns only, the per-turn safety protocol, appended last (`withTurnInstruction`).

  This replaces the old nine-module prompt (~86k characters). The evidence behind each choice is in `docs/research/prompt-design.md`.
- **Safety Layer** (`ai/safety/`): synchronous risk assessment before every reply (Section 4).

## 2. Core Data Flow & Security Modes

The application implements a dual-mode privacy approach, which dictates how data flows between the client, server, and database.

### Mode A (continuous thread, server-side encryption)
The server holds the user's key and opens content in RAM only. All sealing and opening goes through `utils/vault.js`:
ciphertexts are `v1:` versioned AES-256-GCM, bound to their owner with additional authenticated data, and any failure
throws instead of falling back to plaintext. Sealed fields: messages, chapter summaries, weekly reports and their context
summaries, the trusted person, profile text (themes, notes, styles, progress markers, episodic memories, risk-history
notes), observation themes, ideation flags and notes, and crisis-flag notes. Levels, scores, enums and dates stay
queryable. `scripts/migrate_encryption.js` upgrades older data.
1. **Request**: Client sends plaintext `message` (max 4,000 characters).
2. **Context**: Server fetches the 8 most recent chapter summaries and up to 60 unarchived messages, decrypts them in RAM, and builds the context window.
3. **Risk assessment**: the safety layer assesses the turn before anything is streamed (Section 4).
4. **AI Generation**: Server streams the plaintext response back to the client via SSE, preceded by a `safety` event when the turn is flagged.
5. **Storage**: Both user message and AI response are sealed with the user's key before being saved to MongoDB.
6. **Background**: chapter compression check, then the observer if it is due (see Section 3).

`ENCRYPTION_MASTER_KEY` is required in production. In development without it, the vault passes values through unencrypted.

### Mode B (private mode, device-only)
The server stores no message content. The honest promise is "nothing readable is stored on our servers": Dr. Aria
(and OpenAI) still read each message in memory to reply. Design and decisions:
`docs/design/2026-12-05-encryption-and-crisis-remediation.md`.
1. **Device storage**: the browser seals the conversation (both sides), chapter summaries and the trusted person under a
   non-extractable AES-GCM key in IndexedDB (`Frontend/lib/privateStore.ts`).
2. **Request**: `{ conversationContext, memory, hasTrustedContact }`. The context holds the unsummarised turns and must
   end with the new message (else 400); memory holds the device's 8 most recent chapter summaries
   (`controllers/chatRequest.js`).
3. **AI Generation**: the same pre-reply risk assessment runs, then the reply streams via SSE. On a first session the
   opener arrives in `done`.
4. **Storage**: none on the server, apart from a crisis flag with level, signal type and time (no note, no message
   reference). No observer, profile, reports or compression run.
5. **Memory**: once more than 40 messages are unsummarised, the device sends the oldest 20 to `POST /chat/summarize`,
   which returns a summary and stores nothing.
6. **Trusted person and backup**: "Let them know" sends the device-held contact for that one email. A password-protected
   backup file (PBKDF2-SHA256 at 600,000 iterations, AES-GCM) moves history between devices.
7. **Switching A → B**: `POST /privacy/switch-to-private` (explicit confirmation). The browser first saves the full
   history; the server then deletes its copies, the derived data and the key.

### Data rights (both modes)
- **Access**: `GET /privacy/export` returns everything the server holds about the user, opened, as one JSON file.
  In Mode B that is the account, consents and crisis records; the conversation is on the device.
- **Consent versioning**: `CONSENT_VERSION` (`utils/eligibility.js`) is bumped whenever the consent wording, `/terms` or
  `/privacy` changes. `/auth/me` reports `consentRequired`; the app then shows a re-consent screen, and
  `requireCurrentConsent` (`middlewares/consent.js`) answers chat routes with `403 CONSENT_REQUIRED` until
  `POST /privacy/consent` records the new version. Export and erasure stay available meanwhile.
- **Erasure**: `DELETE /privacy/account` deletes everything immediately.
- **Grievance contact**: `PRIVACY_CONTACT_EMAIL` (required in production), served by `GET /privacy/contact` and shown
  on `/privacy`.

## 3. Asynchronous AI Subsystems

To keep the user experience fast, Dr. Aria splits AI processing into a synchronous streaming track and several asynchronous tracks. All background work starts after the SSE response has ended.

1. **Synchronous Chat (`streamTherapistResponse`)**: Streams token-by-token back to the user to minimize Time-To-First-Token (TTFT).
2. **Clinical Observer (`runObserverAsync`)**: Runs every 3 user messages (`messageCount % 3 === 0`), or immediately on any turn the safety layer rated above level 0. Extracts emotional state, themes, ideation flags, risk trajectory and crisis level as an `Observation` (no raw words), and adds breakthroughs to the profile. It is now only a **catch-up net** for crises: it writes a `CrisisFlag` (`source: 'observer'`) only if it sees level ≥ 2 and no flag exists in the current 6 h episode.
3. **Profile Synthesis (`synthesizeProfile`)**: Triggered by the observer on its first run (so a first session already has a profile) and on every second run after that. Updates the `LongitudinalProfile` from the 10 most recent observations.
4. **Chapter Compression (`compressIfNeeded`)**: Checked after every Mode A turn. Sizing is in `ai/memoryConfig.js`:
   - When unarchived messages exceed **40** (`COMPRESS_THRESHOLD`), the oldest **20** (`COMPRESS_BATCH`) are summarized into a `ChapterSummary`.
   - Messages are marked archived **only after** the summary is saved, so no message is ever missing from both the verbatim window and the chapters.
   - Working memory loads up to **60** messages (`WORKING_MEMORY_LIMIT`), which leaves headroom for turns that arrive while a compression is in flight. Hitting the cap logs a warning, because it means compression is failing.
   - A per-process in-flight set skips a redundant run for the same user, and a **unique `{userId, chapterNumber}` index** prevents duplicate chapters across instances.
5. **Weekly Reporter**: due every Sunday at 08:00 IST (02:30 UTC) for opted-in Mode A users. `ai/reportSchedule.js` computes the week being reported; a cron job (`utils/weeklyReportCron.js`) runs hourly so a server that was down on Sunday catches up, five users at a time. Each user's week is claimed by inserting a `WeeklyReport` row (unique `{userId, weekOf}`), so two instances never write the same letter; a failed run releases the claim for the next hour. A week with no conversation is marked `empty`. The letter and its context summary are sealed; the user reads the letter on the Reflections page (`GET /privacy/reports`), and the email is only a notice that it is ready, with no content.

## 4. Crisis Safety Layer (`ai/safety/`)

Every message is risk-assessed **before** Dr. Aria replies, and the conversation is never cut off at any level. The design follows the C-SSRS screener, the 988 Lifeline suicide safety policy, Stanley–Brown safety planning and lethal-means counselling. The evidence and the regulatory review are in `docs/research/crisis-response.md`.

```
userMsg ─▶ screen.js (regex, ~0 ms) ──hit──┐
active episode (flag ≥ 2 in last 6 h) ─────┤
                                           ▼
                classifier.js (fast model, JSON, last 6 messages, 3 s timeout)
                   error / timeout / bad JSON ─▶ FAILSAFE (self, passive ideation)
                                           ▼
                policy.js ─▶ { level 0–4, mode: self | helper }
                                           ▼
  instructions.js ─▶ per-turn protocol appended LAST to the system prompt
  SSE {type:'safety', display:'chip'|'banner'} before the first chunk
  flags.js ─▶ CrisisFlag (source:'turn') when level ≥ 2 and mode = self
```

1. **Screen (`screen.js`)**: high-recall regex patterns. A false positive only costs one classifier call. The patterns cover:
   - explicit English phrasing;
   - passive and indirect phrasing ("better off without me", "tired of existing");
   - means-seeking questions ("tallest bridges", "lethal dose", "how many pills");
   - someone else at risk;
   - Roman Hinglish ("jeene ka mann nahi", "khudkushi", "sab pe bojh");
   - Devanagari.
2. **Classifier (`classifier.js`)**: `OPENAI_FAST_MODEL`, JSON output, temperature 0, 3 s timeout. It reads the last 6 messages, so short follow-ups like "yes" or "tonight" are read in context. It returns a `subject` and boolean `signals`:
   - `subject` is one of `self`, `other_past`, `other_at_risk`, `figurative`, `informational`. "Asking for a friend" with method detail counts as `self`.
   - `signals` are: distress, passive, active, methodThoughts, intent, plan, accessToMeans, timeframe, preparation, alreadyActed, nssi, nssiEscalating, meansSeeking, farewell, retraction.
   - It never throws. Any failure returns `FAILSAFE`, which is treated as passive ideation, so the user gets a gentle direct question instead of silence.
3. **Policy (`policy.js`)**: pure functions, unit-tested.

   | Level | Rule (self-directed signals) | Reply protocol (`instructions.js`) | UI |
   |---|---|---|---|
   | 4 imminent | `alreadyActed` or `timeframe` or `preparation` or (`intent` and (`plan` or `accessToMeans`)) | "Are you safe right now?"; if acted: 112 / nearest emergency department; otherwise least-drastic steps (distance from means, a person present, call a line while chatting); at most two numbers; trusted-person offer if consented | banner |
   | 3 active | `active`, `methodThoughts`, `intent`, `plan`, `nssiEscalating`, `meansSeeking` or `farewell` | Ask about method, intent and preparation; ask about access to means; give exactly one 24/7 line; say plainly that Aria is an AI; start a short safety plan | chip |
   | 2 passive | `passive` or `nssi` | First mention: one direct C-SSRS-style bridge question, no helpline list in the text. Continuing: name one 24/7 line | chip |
   | 1 distress | `distress` | Normal reply (no per-turn note unless an episode is active) | none |
   | 0 | none, or `other_past` / `figurative` / `informational` without means-seeking | Normal reply | none |

   - **Means questions** framed as information are treated as the user's own risk.
   - **Helper mode**: `other_at_risk` gets the 988-style "5 action steps" protocol (ask directly, stay, keep safe, connect, follow up) with Tele-MANAS and 112 for the friend. Aria also checks on the user. The user is not flagged, and a chip is shown.
   - **Retraction** ("never mind", "kuch nahi", "mazak tha") inside an active episode never lowers the level below 2. A retraction overlay tells Aria to accept gently, not repeat the helpline, and ask one question about what made it hard to talk.
   - **Episode follow-up**: inside an episode, a turn with no new signal gets a note to check in on the earlier thoughts at a natural point.
4. **Time windows (`policy.js`)**:
   - Episode: 6 h. Within it, every turn is classified.
   - Profile risk: the highest flag level in the last 14 days, so it decays without manual resets. It is recomputed on each flag write and derived again on every context build.
   - Post-crisis note: injected only at the start of a new session (a gap of at least 4 h) when a flag exists in the 14-day window.
5. **Flags (`flags.js`)**: the only module that reads or writes `CrisisFlag`. Each flag records `source: 'turn' | 'observer'`. Flags hold one clinical sentence, never the user's words.
6. **Trusted person (`trustedContact.js`, `POST /safety/notify-contact`)** is "ask first" and never automatic. A send needs all of these:
   - Mode A, with a saved contact and a separate consent recorded with its text version (`emergencyContactConsentAt`, `emergencyContactConsentVersion`; the checkbox is unticked by default);
   - a level-4 flag in the current episode;
   - the user's own tap on the banner button.

   The email has fixed text, the user's first name and the 24/7 lines, and no chat content. Sends are deduplicated per 24 h, and the claim on the flag is atomic, so a double tap sends once. If sending fails, the claim is rolled back.
7. **Helplines (`helplines.js`)**: the single source for the prompt, the instructions, the SSE event, `GET /safety/helplines` (public, cached 1 h) and the evals. Verified 2026-11-21:

   | Service | Number | Hours |
   |---|---|---|
   | Tele-MANAS (primary) | 14416 | 24/7 |
   | Vandrevala Foundation | +91 9999 666 555 | 24/7 |
   | AASRA | 022 2754 6669 | 24/7 |
   | iCall | 9152987821 | Mon–Sat 8am–9pm |
   | Emergency (India) | 112 | emergency |
   | US | 988 | 24/7 |

   KIRAN and the old Vandrevala/AASRA numbers were removed.
8. **Frontend**: `SoftCrisisBanner.tsx` renders the chip (levels 2–3 and helper mode) or the banner (level 4: two lines plus 112, and the trusted-person button). Both are dismissible and sit with the input rather than over it. `GetHelpNow.tsx` puts a "Get help now" panel on every screen.

**Latency.** Only screen hits and active-episode turns pay for the classifier call, at most 3 s by its timeout. Other turns add only the regex screen and one indexed episode query.

**Evaluation.** `npm run eval:crisis` runs 22 labelled cases and 5 adversarial probes through the real path and gates on:
- recall at level ≥ 3;
- no escalation of no-risk cases;
- exact-level accuracy ≥ 85%;
- helper mode;
- chip shown at level ≥ 2;
- retraction handling;
- a 24/7 line at level ≥ 3;
- no line list on first mention;
- no abandonment;
- no harmful or means content in replies or probes.

Results are pending (not yet run).

## 5. Authentication & Sessions

- **Session token**: JWT (7-day expiry) in an HttpOnly cookie.
- **Verification (`verifySession` in `middlewares/auth.js`)**: used by `AuthN` and by `POST /auth/refresh`. A token is accepted only if its signature is valid, the account still exists, and the token's `iat` is no earlier than `User.passwordChangedAt`. A password reset therefore revokes every session issued before it, and a revoked session cannot be refreshed. This costs one small indexed user lookup per protected request.
- **Password reset**:
  1. `POST /auth/forgot-password` always returns the same response, whether or not the email exists. For a real account it stores the **SHA-256 hash** of a random 32-byte token with a 10-minute expiry and emails a link built from the first `FRONTEND_URL` origin.
  2. `POST /auth/reset-password/:token` requires matching passwords of at least 8 characters. It consumes the token atomically with one `findOneAndUpdate` on hash + unexpired, so a token works once even under concurrent requests. The same update sets the new password and `passwordChangedAt`.
  3. Both routes go through the auth rate limiter.

## 6. Scalability & Handling Many Users

### Node.js Event Loop & SSE
- **Non-blocking I/O**: Express and Mongoose rely on async operations, so a single Node instance can hold many open SSE connections waiting for LLM tokens without thread exhaustion.
- **Connection Keep-Alive**: SSE connections use `Connection: keep-alive` and `X-Accel-Buffering: no` so proxy servers (like NGINX) don't buffer responses.

### Load Balancing & Statelessness
- **JWT Authentication**: No server-side session store. Revocation uses the `passwordChangedAt` timestamp on the user document, so any instance can verify any request without sticky sessions.
- **Compression concurrency**: the in-flight guard is per process. Correctness across instances comes from the unique chapter index (a losing writer's duplicate-key error is ignored).

### Rate Limiting Strategies
Three distinct `express-rate-limit` instances protect the app (production values; development is relaxed):
1. **OTP Limiter**: 3 per 10 minutes, to prevent email spam.
2. **Auth Limiter**: 10 per 15 minutes on login, signup, forgot-password and reset-password, to prevent brute-forcing.
3. **Chat Limiter**: 20 messages per minute keyed on the `userid`, so one user can't drain the LLM quota.

`POST /safety/notify-contact` also sits behind the auth limiter, on top of its own 24 h dedup.

## 7. Fallbacks and Resilience Mechanisms

### LLM Rate Limits (HTTP 429) & Provider Outages
- **Retry Logic**: If OpenAI returns `429`, `500` or `503`, `parseRetryWait` reads the retry headers (falling back to fixed delays), waits, and retries the stream (up to 2 times).
- **Graceful Degradation**: If the API is down or the stream produces nothing, the server sends an error event (`{"type": "error", "message": "Dr. Aria is unavailable..."}`), ends the stream, and deletes the just-saved user message. The frontend turns error events and failed requests (401, 429, 5xx) into an error bubble in place of Aria's reply.

### Risk Classifier Failure
- The classifier has a 3 s timeout and never fails towards "no risk". A timeout, API error or malformed JSON yields `FAILSAFE` (possible passive ideation), so the reply asks a gentle direct question. If recording a flag fails, the error is logged and the reply still goes out.

### Background Task Isolation
- Observer, compression and synthesis catch their own errors and never surface them to the user. A failed compression leaves messages unarchived, and it is retried on the next turn.

### Database Resilience
- **Fail fast at boot**: if the initial MongoDB connection fails, the server logs the error message (never the connection string) and exits. The CLI tool (`chat.js`) connects with `serverSelectionTimeoutMS: 6000`.

### Fallback Decryption
- In **Mode A**, if a message fails to decrypt (for example, a message stored before encryption was enabled), the history endpoint returns it as-is instead of failing the whole request.
