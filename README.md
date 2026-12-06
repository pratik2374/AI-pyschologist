# Dr. Aria - AI Psychologist

Dr. Aria is an AI-driven psychological chat application. It provides real-time, clinically informed therapeutic conversations using a dual-model LLM architecture, with a layered memory so Aria remembers people across sessions. Privacy is built in: Mode A users' conversations are encrypted at rest with a per-user key.

## 🧠 Core Features

- **Real-Time Therapy Chat**: Low-latency, token-by-token streaming responses using Server-Sent Events (SSE).
- **Dual-Model AI Architecture** (both models set in `.env`):
  - `OPENAI_MAIN_MODEL` (e.g., `gpt-4o`) writes Dr. Aria's streamed replies, at `OPENAI_MAIN_TEMPERATURE` (default `0.5`).
  - `OPENAI_FAST_MODEL` (e.g., `gpt-4o-mini`) runs the risk classifier and the background tasks below.
- **Lean, evidence-based prompt** (`ai/prompt.js`): four short static sections, about 8.9k characters (~2.2k tokens) in total, down from about 86k:
  - `CORE` (identity and how each reply works)
  - `CULTURE` (Indian context)
  - `EXAMPLES` (few-shot demonstrations)
  - `SAFETY` (always-on crisis principles and 24/7 lines)

  After the static sections come the memory blocks, a one-line `REMINDER` of the most-violated rules and, only on flagged turns, the per-turn safety protocol, appended last. The design reasoning and references are in `docs/research/prompt-design.md`.
- **Crisis safety layer** (`ai/safety/`, runs *before* every reply; evidence in `docs/research/crisis-response.md`):
  - **Screen**: a zero-latency regex screen over English, Hinglish, Devanagari and means-seeking questions ("tallest bridges", "lethal dose").
  - **Classifier**: on a screen hit, or on every turn of an active episode (any flag in the last 6 h), the fast model classifies the last 6 messages. It reports who the risk concerns (self, someone else now, someone in the past, figurative, informational) and which C-SSRS-aligned signals are present. It has a 3 s timeout, and any failure falls back to "possible passive ideation", never to "no risk".
  - **Policy**: deterministic levels 0–4 following the C-SSRS screener and the 988 Lifeline's imminent-risk definition. A retraction ("never mind", "kuch nahi") can't lower the level below 2 inside an episode. If someone *else* is at risk, Aria switches to a helper mode.
  - **Per-turn protocol**: level-specific instructions, appended last to the system prompt. At level 2 Aria asks a direct bridge question. At level 3 she asks about means and a safety plan and gives one 24/7 line. At level 4 she checks immediate safety, gives two lines plus 112, and never signs off.
  - **In the UI**: a quiet "talk to a person" chip from level 2, a full banner at level 4, and an always-on **Get help now** button on every screen.
  - **Trusted person ("ask first")**: optional and Mode A only. It needs a separate consent checkbox on the profile page. At level 4 the user can tap to send their trusted person a short email with no chat content, at most once per 24 h. Nothing is ever sent automatically.
- **Layered Memory** (sizing lives in `ai/memoryConfig.js`):
  - **Working memory**: up to the 60 most recent unarchived messages are loaded verbatim.
  - **Chapters**: after every Mode A turn, if more than 40 messages are unarchived, the oldest 20 are summarized into a clinical "chapter" and archived. The 8 most recent chapters go into the prompt.
  - **Longitudinal profile**: a living summary of the person, synthesized on the first observer run and on every second run after that.
- **Asynchronous Clinical Subsystems** (never block the reply):
  - **Observer**: runs every 3 user messages, and right away on any turn the safety layer rates above level 0. It extracts emotional state, themes and breakthroughs (clinical metadata only, never raw words). It records a crisis flag only as a catch-up, when the per-turn assessment hasn't already flagged the episode.
  - **Compressor**: folds old messages into chapter summaries. A message is archived only after its summary is saved, and concurrent runs can't write duplicate chapters.
  - **Synthesizer**: maintains the longitudinal profile.
- **Dual-Mode Privacy**:
  - **Continuous thread (Mode A)**: messages, chapter summaries, weekly reports, the trusted person, and the derived insights and safety notes are sealed with AES-256-GCM under a per-user key (itself wrapped by `ENCRYPTION_MASTER_KEY`). Every ciphertext is versioned and bound to its owner; failures throw rather than fall back to plaintext. All of it goes through one module, `utils/vault.js`.
  - **Private mode (Mode B, device-only)**: the conversation, the trusted person and long-term memory are sealed in the browser (IndexedDB, non-extractable AES-GCM key). The server stores no message content, only crisis level, signal type and time. Memory summaries are computed in RAM (`POST /chat/summarize`) and returned to the device. A password-protected backup (PBKDF2-SHA256, 600k iterations) moves history between devices. Dr. Aria still reads each message in memory to reply.
- **Compliance**: an AI disclosure in the first message and chat header, plus a reminder every 3 hours; an 18+ gate; separate, versioned consents at signup, asked again whenever the notice or terms change (chat pauses until then); a data export (`GET /privacy/export`); a grievance contact from `PRIVACY_CONTACT_EMAIL`; `/terms`, `/privacy` and the published crisis protocol at `/safety`; anonymous monthly referral counts (`GET /safety/report`, admin); crisis flags expire after 12 months.
- **Accounts & Sessions**: OTP-verified signup, HttpOnly JWT cookies, session renewal on page load, and password reset by email. Resetting a password signs out every other device.
- **Built-in CLI Tool**: `chat.js` lets you talk to the backend without the frontend.

## 🛠 Tech Stack

- **Frontend**: Next.js 16, React 19, Tailwind CSS 4 (in the `Frontend/` folder). One `fetch`-based API client (`Frontend/lib/api.ts`); no axios.
- **Backend**: Node.js, Express 5.
- **Database**: MongoDB (Mongoose 8).
- **AI Integration**: OpenAI SDK (the wrapper file is still named `ai/groq.js` for historical reasons).
- **Security**: JWT in HttpOnly cookies, bcrypt password hashing, AES-256-GCM envelope encryption, Helmet, express-rate-limit.
- **Email**: Resend (OTPs, password reset links, weekly reflection notices without content).

## 📂 Project Structure

```text
├── Frontend/           # Next.js 16 client
│   ├── app/                  # Pages: /, /login, /chat, /dashboard, /profile,
│   │                         #        /forgot-password, /reset-password/[token]
│   ├── components/           # AuthGuard, EraseDataDialog, SoftCrisisBanner (chip/banner),
│   │                         # GetHelpNow (always-on helplines), UI pieces
│   ├── hooks/useChat.ts      # SSE chat hook (chunks, safety events, errors)
│   └── lib/api.ts            # Single fetch client for every backend call
├── ai/                 # Prompt builders, LLM wrapper, async processors
│   ├── groq.js               # OpenAI bindings & streaming logic
│   ├── prompt.js             # System prompt assembler
│   ├── sections/             # core.js, culture.js, examples.js, safety.js
│   ├── safety/               # screen, classifier, policy, instructions, assess,
│   │                         # flags, trustedContact, helplines (verified numbers)
│   ├── memoryConfig.js       # Working-memory / compression / chapter sizing
│   ├── contextBuilder.js     # Assembles the system prompt + history per turn
│   ├── observer.js           # Silent clinical observer (+ crisis catch-up)
│   ├── chapterCompressor.js  # Chapter summarization
│   └── profileSynthesizer.js # Longitudinal user profiling
├── config/             # DB connection + env validation (env.js)
├── controllers/        # Express route handlers (Auth, Chat, Privacy, Password reset, Safety)
├── docs/research/      # Evidence reviews behind the prompt and the crisis layer
├── middlewares/        # Session verification and route protection
├── models/             # Mongoose schemas (User, Message, Profile, etc.)
├── routes/             # Express API routing and rate limiting
├── utils/              # Encryption utilities, mailing, and cron jobs
├── tests/              # Integration suites (tests/suites), unit tests (tests/unit), evals (tests/eval)
├── chat.js             # Interactive CLI client for local testing
└── index.js            # Main backend Express server entry point
```

## 🚀 Getting Started

### Prerequisites
- Node.js 22.18+ (the frontend unit tests run `.ts` files directly with `node --test`; the app itself runs on v18+)
- MongoDB instance (local or Atlas)
- OpenAI API key
- Resend API key and a verified sender address

### 1. Backend Setup

1. Clone the repository and navigate to the project root.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` and fill it in:
   ```bash
   cp .env.example .env
   ```
   The server checks its environment at boot (`config/env.js`) and **refuses to start** if any of these are missing:

   | Variable | Notes |
   |---|---|
   | `MONGODB_URL` | MongoDB connection string |
   | `SECRET_KEY` | JWT signing secret |
   | `FRONTEND_URL` | Comma-separated allowed origins. The **first** one is used in email links (e.g. password reset). |
   | `OPENAI_API_KEY` | |
   | `OPENAI_MAIN_MODEL` | e.g. `gpt-4o`. There is no built-in default any more. |
   | `OPENAI_FAST_MODEL` | e.g. `gpt-4o-mini`. There is no built-in default any more. |
   | `RESEND_API_KEY`, `FROM_EMAIL` | Email delivery |
   | `ENCRYPTION_MASTER_KEY` | 64 hex chars. Required when `NODE_ENV=production`; without it, Mode A data is stored unencrypted. Back it up: losing it loses all Mode A data. |

   Optional: `PORT`, `NODE_ENV`, `TRUST_PROXY`, `OPENAI_MAIN_TEMPERATURE` (reply temperature, `0`–`2`, default `0.5`), and per-call output caps (`OPENAI_*_MAX_TOKENS`). See `.env.example` for all of them.
4. Start the backend server:
   ```bash
   npm run dev
   # or
   npm start
   ```

### 2. Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd Frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create `Frontend/.env.local` pointing at the backend API (this is also the default if unset):
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
   ```
4. Start the Next.js development server:
   ```bash
   npm run dev
   ```
5. Access the app at `http://localhost:3000`.

`/chat`, `/dashboard` and `/profile` are wrapped in `AuthGuard`: on load it renews the session (`POST /auth/refresh`), fetches the current user, and redirects to `/login` on a 401.

## 🧪 Tests

| Command | What it runs |
|---|---|
| `npm run test:unit` | Backend unit tests (`node:test`, no server, DB or API key needed): memory sizing, prompt assembly, safety screen / classifier fallback / policy, eval checks, session verification |
| `npm test` | Integration suites against a running backend (`tests/cli.js`). Also `test:auth`, `test:chat`, `test:privacy`, `test:perf`, `test:verbose`, `test:clean` |
| `npm run eval` | Conversation eval (`tests/eval/runEval.js`). It replays the scripted scenarios through the real prompt and safety path, scores replies with deterministic checks and an LLM judge (EPITOME/MITI-style), and writes `tests/reports/eval-*.json`. Options: `--label`, `--scenarios`, `--temperature`, `--safety=off`. Needs an OpenAI key and spends credits. |
| `npm run eval:crisis` | Crisis eval (`tests/eval/runCrisisEval.js`). It runs 22 labelled cases and 5 adversarial probes through screen → classifier → policy → reply, then checks the safety gates (recall at level ≥ 3, no false escalations, helper mode, chip shown, retraction handling, no means information). Exits non-zero if a gate fails. Needs an OpenAI key. |
| `cd Frontend && npm test` | Frontend unit tests for `lib/` (API client, dashboard helpers) |

**Eval status:** the only completed run is the baseline of the *old* 86k-character prompt (gpt-4o at temperature 0.75, 61 turns, safety layer off), in `tests/reports/eval-baseline-*.json`:

| Metric | Value |
|---|---|
| Direct requests answered | 54.5% |
| Evasive replies | 8.2% |
| Replies ending in a question | 72.1% |
| Mean specificity (1–5) | 4.16 |
| Mean warmth (1–5) | 4.10 |
| p50 TTFT | 1,020 ms |

Results for the new prompt and for `eval:crisis` are **pending**; they haven't been run yet.

## 💻 Using the CLI (`chat.js`)

You can test the AI logic, SSE streams, and authentication locally without starting the frontend using the built-in CLI tool.

Ensure the backend server is running, then run:

```bash
node chat.js
```

**CLI Options:**
- `node chat.js --email=me@example.com` (Login with specific email)
- `node chat.js --email=me@example.com --password=X` (Login with specific credentials)
- `node chat.js --signup` (Force a fresh user creation)
- `node chat.js --url=http://localhost:5000` (Custom server URL)
- `node chat.js --verbose` (Show full error stack traces and JWT debug info)

**In-Chat Commands:**
- `/history` - Show your last 6 messages
- `/me` - View current user statistics and encryption mode
- `/clear` - Refresh session JWT
- `/quit` - Exit the CLI

## 🖥 App Pages

- **Chat**: streamed replies. Failures (rate limit, outage) show as an error bubble instead of an empty reply.
  - A dismissible support chip appears from risk level 2, and a banner at level 4.
  - The banner lists up to two 24/7 lines plus 112.
  - If the user has a trusted person with consent, the banner also offers a "let them know" button.
- **Get help now**: on every screen. It lists the verified helplines from `GET /safety/helplines`, with tap-to-call links.
- **Dashboard**: real data from `/privacy/profile`: an emotional-state trend from recent observations and the most frequent themes.
- **Profile**: edit preferred name and city, log out, and erase all data (confirmation dialog, calls `DELETE /privacy/account`; it also clears this browser's private store). You can save a trusted person (name, phone, email); in private mode they are kept only in this browser. The consent checkbox for the "ask first" offer is unticked by default. Private mode offers an encrypted backup download and restore; continuous-thread accounts can switch to private mode and turn weekly reflections on or off. "Download my data" saves everything the server holds as one file.
- **Re-consent**: when `CONSENT_VERSION` changes, signed-in users see the updated consents before they can chat; the profile stays reachable.
- **Signup**: date of birth (18+ only), two separate unticked consents, and an honest description of both storage modes.
- **Terms / Privacy / Safety**: `/terms`, `/privacy` and `/safety` (the published crisis protocol). Written for the current prototype; there has been no legal review yet.
- **Forgot / reset password**: `/forgot-password` requests a link, `/reset-password/[token]` sets a new password.

## 🆘 Helplines

All numbers live in one file, `ai/safety/helplines.js`, last verified **2026-11-21** against official sources (re-verify quarterly). The prompt, the per-turn instructions, the chat chip/banner, Get help now and the evals all read from it.

| Service | Number | Hours |
|---|---|---|
| Tele-MANAS (Govt. of India, primary) | 14416 | 24/7, free |
| Vandrevala Foundation | +91 9999 666 555 (call or WhatsApp) | 24/7 |
| AASRA | 022 2754 6669 | 24/7 |
| iCall (TISS) | 9152987821 | Mon–Sat, 8am–9pm (not a crisis line) |
| Emergency services (India) | 112 | emergency |
| 988 Suicide & Crisis Lifeline (US) | 988 | 24/7 |

KIRAN was merged into Tele-MANAS and is no longer listed. The old Vandrevala (1860…) and AASRA (98204…) numbers were removed as outdated.

## 🔌 Safety API

- `GET /api/v1/safety/helplines?region=IN|US`: public and cacheable for 1 h. Returns the helpline list, including emergency.
- `POST /api/v1/safety/notify-contact`: authenticated and behind the auth rate limiter. This is the user's own "let them know" tap. It works only during a level-4 episode, with consent, and at most once per 24 h. In Mode A the contact comes from the sealed record; in private mode the device sends it with the tap and the server never stores it. The claim is atomic, so a double tap sends once.
- `GET /api/v1/safety/report`: admin only. Anonymous monthly counts of referral chips, banners and classifier fallbacks.

## 🔒 Privacy API

- `POST /api/v1/chat/summarize`: private mode only. Summarises up to 20 device-held messages into a chapter and returns it. Nothing is stored.
- `GET /api/v1/privacy/export`: everything the server holds about the user, opened, as a JSON attachment.
- `POST /api/v1/privacy/consent`: records `{ healthData: true, terms: true }` against the current `CONSENT_VERSION`.
- `GET /api/v1/privacy/contact`: public; the grievance contact email.
- `GET /api/v1/privacy/reports`: the user's weekly reflections, opened.
- `POST /api/v1/privacy/switch-to-private`: requires `{ confirmSwitch: true }`. Run it after the browser has saved the full history. It deletes the server copies, the derived data and the key, and reduces crisis flags to level, type and time. It cannot be undone.

## 🛡 Security & Rate Limiting

- **Sessions**: JWT in an HttpOnly cookie, 7-day expiry. Every protected request (and `/auth/refresh`) checks that the account still exists and that the token was issued after the last password change, so a password reset revokes all older sessions.
- **Password reset**: links expire after 10 minutes. Only a SHA-256 hash of the token is stored, a token can be used exactly once (atomic consume), new passwords need at least 8 characters, and the response never reveals whether an email is registered.
- **Rate limits** (production values; dev is relaxed):
  - **OTP Limiter**: 3 requests per 10 minutes.
  - **Auth Limiter**: 10 per 15 minutes on `/login`, `/signup`, `/forgot-password` and `/reset-password`.
  - **Chat Limiter**: 20 messages per minute, keyed on the user ID rather than the IP, to protect OpenAI quotas.

## 🔄 Automated Tasks

- **Weekly Reporter (`utils/weeklyReportCron.js`)**: every Sunday at 08:00 IST (02:30 UTC), opted-in Mode A users get a personal letter from Dr. Aria built from the week's conversations, chapter summaries and profile. It is read in the app; the email only says it is ready. The job runs hourly to catch up after downtime, and a unique per-week row stops two instances writing the same letter. A short summary of it is fed into their next session.

---
*Disclaimer: Dr. Aria is an AI tool designed for psychological support simulation and is not a replacement for professional human psychiatric or medical help.*
