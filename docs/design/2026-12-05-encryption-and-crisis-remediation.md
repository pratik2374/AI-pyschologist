# Encryption and Crisis Handling: Gaps and Remediation Design

**Date:** 2026-12-05
**Status (2026-12-05):** Decisions made (§3); Mode B uses the **device-only** design (§1.4a), and the vault design (§1.4) is kept for reference only.

**Built** on branch `feat/safety-privacy-overhaul`:
- AI disclosure and the 3-hour reminder.
- 18+ gate, separate consents, `/terms` and `/privacy`.
- `/safety` page, anonymous referral counts, fallback monitoring and 12-month flag retention.
- Mode A hardening (E1): per-user vault, `v1` owner-bound ciphertext, fail closed, derived data sealed, migration script.
- Device-only private mode (E2, E3).

**Still open:**
- E4 (Key Vault, OpenAI ZDR).
- The evals (need the API key).
- Clinician sign-off.
- The safety-plan flow and caring contact (§2.3, items 8–9).
**Scope:**
- Part 1 covers what is wrong with encryption today and an acceptable way to fix it.
- Part 2 covers what still needs to be done in crisis handling after the safety layer shipped on 2026-11-21.

Every claim about the current code cites the file it comes from.

---

## Part 1: Encryption

### 1.1 What the code does today

| Area | Mode A ("server-assisted") | Mode B ("private") |
|---|---|---|
| Messages at rest | AES-256-GCM with a per-user key, which is wrapped by `ENCRYPTION_MASTER_KEY` (`utils/encryption.js`). Sound design. | **Plaintext.** The browser sends the raw text as `encryptedMessage` (`Frontend/hooks/useChat.ts`) and the server stores it unchanged. |
| Aria's replies | Encrypted and stored. | **Not stored anywhere.** The server doesn't keep them and the browser doesn't persist them, so history is lost on reload. |
| Encryption failure | **Falls back to plaintext silently.** `catch { return userMsg; }` in `controllers/ChatBotIntraction.js:160,169`, and the same in `ai/weeklyReporter.js:121`. | n/a |
| Derived clinical data | **Plaintext:** profile free text and "significant moments" (`models/LongitudinalProfile.js`), observation themes and breakthrough notes (`models/Observation.js`), crisis-flag notes (`models/CrisisFlag.js`), and the weekly-report `contextSummary`. | **The same plaintext data is created.** The observer and profile synthesis still run for Mode B. |
| Master key | A hex string in `.env`, with no key versioning. | n/a |
| Ciphertext binding | Not bound to its owner, so a ciphertext could be copied into another of the same user's records unnoticed. | n/a |
| Switching A → B | `PUT /auth/profile` discards the per-user key (`controllers/Auth.js:275`). **All earlier history becomes permanently unreadable.** | n/a |

The original spec also promised Mode B features that were never built: ECDH key exchange, client-side encryption, IndexedDB history and encrypted backup export (`plans/pyscho.txt`, Phase 6).

### 1.2 The constraint that shapes every option

Dr. Aria writes each reply by sending the conversation to OpenAI. So **the server (and OpenAI) must see the plaintext of the current turn in memory**, whatever we encrypt. OpenAI keeps API inputs for up to 30 days for abuse monitoring. Zero Data Retention removes that, but it needs OpenAI's approval [1].

**Therefore:**
- "Zero-knowledge" in the strict sense is not achievable while a hosted LLM writes the replies. Claiming it is misleading.
- The guarantee we *can* make honestly is about **storage**: *nothing readable is stored on our servers, and only you hold the key to your history.*
- Removing the in-memory exposure as well would require running the model ourselves inside a confidential-computing environment. That is a separate, much larger project; you mentioned it as a future plan with gpt-oss.

### 1.3 Options for Mode B

| Option | What the user gets | Cost and risk |
|---|---|---|
| **B1. Device-only** | History lives only in this browser, encrypted in IndexedDB. The server stores nothing. | Smallest change. No multi-device use, and history is lost if site data is cleared. Long-term memory has to be rebuilt from what the device sends. |
| **B2. Client-encrypted vault (recommended)** | History is synced, but stored only as ciphertext the server can't read. Works on any device after login, with a recovery code. | Medium effort. Needs a change to the Mode B login protocol, and a recovery-code step at signup. |
| B3. Full end-to-end, including the model | The server never sees plaintext at all. | Requires self-hosting the model in a confidential VM. Out of scope now. |

### 1.4 Recommended design: B2, the client-encrypted vault

This follows the pattern used by password managers: a random data key, wrapped by keys that only the user can derive.

**Keys (all in the browser, using WebCrypto):**
- **DEK (data key):** random 256-bit AES-GCM. It encrypts every message, Aria's replies, the safety plan and long-term memory.
- **KEK (key from the password):** derived with PBKDF2-HMAC-SHA256 at **600,000 iterations** (OWASP's current guidance [2]) and a random per-user salt. We use PBKDF2 because WebCrypto supports it natively; Argon2id would need a WebAssembly library. The KEK wraps the DEK.
- **Recovery key:** random, shown once at signup as a code to save. It wraps a second copy of the DEK. Without it, a forgotten password means the history is gone, and the user is told this plainly at signup.

**The server stores only:** the salt, the KDF parameters, `wrappedDekPassword` and `wrappedDekRecovery`. It never stores the DEK or anything that can derive it.

**Login change (Mode B accounts only).** Today the browser sends the raw password to the server (`/auth/login`), so a compromised server could derive the KEK. Instead, the browser derives two independent values from the password:
- an **auth key**, which is sent to the server and bcrypt-hashed there as the password is today;
- the **KEK**, which never leaves the device.

Without this split, the protection only covers database theft and insiders, not a compromised server. That is still a real improvement, but we must not over-claim it.

**Chat flow:**
- The browser encrypts the user message and uploads the ciphertext.
- The browser sends the last N decrypted messages as context (as it does now).
- The server streams the reply.
- The browser encrypts the reply and uploads that ciphertext too (`POST /chat/aria-message`).
- The server never persists the context it received.

**History:** `GET /chat/history` returns ciphertext. The browser decrypts it with the DEK, which is held as a **non-extractable** WebCrypto key so it can't be exported as raw bytes.

**Long-term memory for Mode B:**
- The server writes a chapter summary in memory from the context the browser sends, and returns it.
- The browser encrypts it and stores it.
- The Mode B profile holds no free text. **Decision D2** covers what derived data is allowed.

**Password change:** re-wrap the DEK in the browser. **Forgotten password:** an email reset plus the recovery code recovers everything; without the code, the user chooses "reset and lose history".

**Switching A → B:**
- The browser fetches the decrypted Mode A history from the server.
- It encrypts the history with a new DEK and uploads it.
- The server then deletes the Mode A copies and the old per-user key.
- B → A is not offered.

**Emergency contact in Mode B:** stored client-encrypted. The "Let them know" button sends the contact's email address *in that one request*, so the server never stores it.

### 1.4a Chosen design: B1, device-only private mode

**Promise to the user (exact wording for the signup screen):**
> "Private mode: your conversations are encrypted and stored only on this device. Our servers keep nothing you write. Dr. Aria still reads each message while replying, so a reply can be written. If you clear this browser's data or switch devices, your history is gone unless you export a backup."

**Browser:**
- **Data key:** on first use, generate a random 256-bit AES-GCM **non-extractable** key with WebCrypto and keep it in IndexedDB. Script can use the key but cannot read its raw bytes.
- **Stored on the device, encrypted with that key:** messages (both sides), the emergency contact, the safety plan and memory summaries. Each record has a fresh 96-bit IV.
- **Encrypted backup export and import:** the user picks a backup password. The backup is a file encrypted with PBKDF2-HMAC-SHA256 at 600,000 iterations [2] plus AES-GCM. This is the only way to move history to another device.
- **What it protects against:** a server or database breach, and anyone reading server logs. **What it doesn't:** someone using the unlocked device or browser profile. The UI says so.

**Server:**
- **Stores no message content for Mode B.** No ciphertext either: the `encryptedMessage` field and the Mode B `Message.create` are removed. `GET /chat/history` returns an empty list for Mode B.
- **Context:** the browser sends the last N decrypted messages with each request, as it does today. The server uses them in memory only.
- **Long-term memory:** when the device holds more than 40 messages, the browser asks the server to summarise the oldest 20. The server returns a summary computed in memory and stores nothing. The browser encrypts and keeps it, and sends recent summaries back as context.
- **Derived data (D2):** crisis flags with **level, signal type and time only**. No note, no message reference (Mode B has no stored message, so `messageId` becomes optional), no observations and no profile text. The observer and profile synthesis don't run for Mode B. Episode logic, risk decay and the post-crisis check-in keep working because they only need levels and times.
- **Emergency contact:** stored only on the device. "Let them know" sends the contact's name and email in that one request, under the same consent and 24 h dedup rules. The server stores neither.
- **Switching A → B:** the browser downloads the decrypted Mode A history, encrypts it locally, and confirms. The server then deletes the Mode A messages, chapters, observations, profile text and the per-user key. B → A is not offered.

### 1.5 Mode A hardening (needed whatever we choose for B)

1. **Fail closed.** Remove every plaintext fallback. If encryption fails, the request fails and the error is logged.
2. **Encrypt derived clinical text** with the per-user key: profile free text and episodic memories, observation themes and notes, crisis-flag notes, and the weekly `contextSummary`. Numbers, enums and timestamps stay plaintext so queries keep working (risk level, emotional score, dates).
3. **Version keys and bind ciphertexts to their owner.** Use the format `v1:iv:tag:data`, with the userId as additional authenticated data (AAD), so ciphertexts can't be swapped between users.
4. **Move the master key to a key-management service** (Azure Key Vault, since the backend targets Azure). This keeps it out of `.env` and gives an audit trail. The existing rotation script stays.
5. **OpenAI data handling.** Apply for Zero Data Retention, or at least disclose the 30-day abuse-monitoring retention in the privacy notice [1].
6. **Migration script** for existing data: re-encrypt into the v1 format, and encrypt the derived fields that are currently plaintext.

### 1.6 Phases (none of this needs the OpenAI key)

| Phase | Work | Effort |
|---|---|---|
| E1 | Mode A hardening, steps 1–3 and 6 | ~1–2 days |
| E2 | Mode B device-only: browser key, encrypted IndexedDB store for both sides, server stores nothing, Mode B crisis flags with level and time only | ~2 days |
| E3 | Mode B memory summaries, device-only emergency contact, encrypted backup export and import, A → B migration | ~2 days |
| E4 | Key Vault and OpenAI ZDR (needs account setup on your side) | Ops |

---

## Part 2: Crisis handling, what is left

### 2.1 What exists (as of 2026-11-21)

- A check before every reply: keyword screen → classifier → C-SSRS/988 levels → per-turn protocol.
- A referral chip from Level 2, a banner at Level 4, and "Get help now" on every page.
- An "ask first" trusted contact, with consent recorded.
- Verified helplines.
- A crisis eval with 22 cases and 5 probes.

Details: `docs/research/crisis-response.md` and `system_design.md` §4.

### 2.2 Failure-mode analysis

| Failure | Effect on the user | Current mitigation | Gap → fix |
|---|---|---|---|
| Disclosure the screen misses | No per-turn protocol | Always-on SAFETY prompt with the 24/7 lines; observer catch-up | **Unmeasured.** Run `eval:crisis`; extend the Hinglish list with native speakers. |
| Classifier slow or down | — | 3 s timeout → FAILSAFE (gentle safety question) | **No visibility** → count FAILSAFE outcomes per hour and alert above 5%. |
| False Level 4 | Banner shown; contact offered | Email only on the user's tap | Acceptable by design. |
| Model ignores the protocol | Unsafe or evasive reply | Instruction placed last; prompt tests | **Unmeasured** → eval gates plus clinician review of transcripts before each release. |
| Means request disguised as a fact | Harm | SAFETY rule, screen patterns, probe | Verify with `eval:crisis` probes. |
| Session lasting hours | Drift; NY law requires reminders | — | **3-hour "you're talking to an AI" reminder** (R1). |
| Minor using the app | Legal exposure (DPDP §9, NY Art. 48) | None; the schema even allows age 13 | **18+ gate** (below). |
| User thinks Aria is human or a doctor | Misplaced trust | CORE prompt says it is an AI if asked | **The opener never says AI and the name says "Dr."** (below). |

### 2.3 Methods to close the gaps

**Compliance (no API needed):**
1. **AI disclosure.**
   - The first message says: *"I'm Aria, an AI companion, not a doctor or therapist."*
   - A persistent "AI" label sits next to the name in the chat header.
   - A gentle reminder appears after 3 hours of continuous use.
   - Rename "Dr. Aria" → "Aria" in the UI and prompt (**decision D3**).
2. **18+ gate.** A date-of-birth check at signup, with a server-side minimum of 18. Under-18s get a kind refusal that still lists Tele-MANAS. The schema minimum for age changes from 13 to 18.
3. **Consent at signup** (DPDP §6). Two separate, unticked boxes, with a recorded text version:
   - processing of mental-health data;
   - the privacy notice, including OpenAI processing.

   Trusted-contact consent already exists.

   *Implemented:* the version is `CONSENT_VERSION`; a change asks every user again before chat resumes (`middlewares/consent.js`). DPDP rights are served by `GET /privacy/export` (access), the profile (correction), `DELETE /privacy/account` (erasure) and a grievance contact (`PRIVACY_CONTACT_EMAIL`, `GET /privacy/contact`).
4. **Public "How Aria handles crisis" page** (`/safety`). A plain-language description of the protocol, as required by CA SB 243 and NY §1701.
5. **Aggregate referral counter.** A `SafetyMetric` collection with fields `{ month, level, display, count }` and **no userId**, incremented whenever a chip or banner is shown. It supports CA's annual report.
6. **Crisis-flag retention.** A TTL index, for example 12 months, documented in the privacy notice.
7. **Illinois** (**decision D4**). Either geo-block it, or exclude it in the terms and position the product as non-therapeutic self-help.

**Safety features:**

8. **Safety-plan mini-flow** (Stanley–Brown). At Level 3/4, Aria offers to save the plan they built together. It has 5 short fields in the user's own words, is encrypted per user (or client-side in Mode B), and can be viewed in Profile. The banner gets a "My plan" link.
9. **Caring contact (opt-in).** At the end of a Level 3/4 episode, Aria asks "Would it be okay if I checked in tomorrow?" A "yes" schedules one check-in to the **user**, never to the contact: email in Mode A, in-app in Mode B. At most 2–3 check-ins, with no clinical content.
10. **Operations.** Log the FAILSAFE rate and Level 4 counts (no content), and alert on spikes. Re-verify the helplines every quarter (there's a checklist in `helplines.js`).

**Validation (needs the API key back):**

11. Run `npm run eval` and `npm run eval:crisis`. Tune only the prompt and instruction wording until the gates pass.
12. Calibrate the LLM judge against 20–30 replies you label by hand.
13. **A licensed clinician signs off** on `ai/safety/instructions.js` and the classifier prompt, and reviews the eval transcripts each release.

### 2.4 Suggested order

1. **Now, without the API:** AI disclosure, 18+ gate, signup consent, `/safety` page, referral counter, flag retention, FAILSAFE metrics (items 1–6, 10). Then the encryption work E1, then E2.
2. **When the key works:** run the evals (11–12), then clinician review (13).
3. **After that:** the safety-plan flow (8) and caring contact (9), each measured with the evals.

---

## 3. Decisions (made 2026-12-05)

| # | Decision | Chosen |
|---|---|---|
| D1 | Mode B approach | **B1: device-only** (§1.4a). The vault (B2) can be built later if multi-device sync is needed. |
| D2 | Derived data for Mode B users | **Crisis flags with level, signal type and time only.** No notes, observations or profile text. Disclosed in the privacy notice. |
| D3 | Name | **Keep "Dr. Aria".** This makes the AI disclosure mandatory and prominent: the opener says *"I'm Dr. Aria, an AI companion, not a doctor or licensed therapist."* The chat header has a persistent "AI" label, and the 3-hour reminder applies. Legal review is deferred while this is a prototype; it is recommended before a public launch. |
| D4 | Illinois | **Exclude it in the terms, plus non-therapy positioning** ("self-help companion", no therapy claims). |

## References

[1] OpenAI, "Your data," OpenAI API documentation. [Online]. Available: https://developers.openai.com/api/docs/guides/your-data (retention: abuse-monitoring logs up to 30 days; Zero Data Retention eligibility; `store` handling).
[2] OWASP Foundation, "Password Storage Cheat Sheet." [Online]. Available: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html (PBKDF2-HMAC-SHA256 with ≥ 600,000 iterations).
Crisis and regulatory sources: `docs/research/crisis-response.md` (CA SB 243, NY GBL Art. 47–48, India DPDP Act 2023, Stanley–Brown safety plan, Caring Contacts).
