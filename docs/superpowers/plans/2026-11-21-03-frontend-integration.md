# Frontend Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire every backend endpoint that has a UI (profile, emergency contact, account deletion, dashboard, password reset, session check) so that no screen shows fake data or dead buttons, and chat failures are visible to the user.

**Architecture:** One typed fetch client (`Frontend/lib/api.ts`) that handles credentials, JSON and errors, plus a sliding session renewal on app load. An `AuthGuard` client component, with a `useCurrentUser()` context, protects `/chat`, `/dashboard` and `/profile`. Pages call the client; pure data-shaping helpers live in `Frontend/lib/` and are unit-tested with `node --test` (Node 22 strips TS types natively).

**Tech Stack:** Next.js 16.2.3 App Router, React 19.2, TypeScript, Tailwind 4, `fetch` (no axios in new code).

**Spec:** Report 1 (endpoint breakdown) and [2026-11-21-00-overview.md](2026-11-21-00-overview.md).

## Global Constraints

- **Read the relevant guide in `Frontend/node_modules/next/dist/docs/` before writing routing or page code** (per `Frontend/AGENTS.md`). In particular, check how dynamic route params are read in a client component (`useParams`) before Task 5.
- No new dependencies. Pure helpers live in `Frontend/lib/*.ts` with tests in `Frontend/lib/*.test.ts`, run by `node --test Frontend/lib/`. Add `"**/*.test.ts"` to `exclude` in `Frontend/tsconfig.json` so `next build` ignores them. Helpers use only erasable TS syntax (no enums or namespaces).
- API base: `process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1'`, defined once in `api.ts`.
- Keep the existing visual language (serif headings, `#3A423C` / `#8A9386` palette, rounded glass cards). No redesign.
- Mode B users: the server rejects emergency-contact writes (400). Hide that section for Mode B and show one line explaining that contacts are stored on their device only; do not build client storage here.
- Every task's verification includes `npm run lint` and `npm run build` in `Frontend/`, both clean.

## Review Focus

1. **The session expires mid-use** (7-day JWT) → any 401 redirects to `/login` with no retry loop. Active users never hit expiry, because `AuthGuard` renews on every app load. (Task 1 test: 401 → one call, throws)
2. **"Erase My Data" is double-clicked or the request fails** → exactly one DELETE in flight; on failure the dialog stays open with the server's message and nothing is cleared locally. (Task 4)
3. **A brand-new user with no observations opens the dashboard** → empty state, not a blank chart or a crash on `profile: null`. (Task 3 helper test)
4. **The chat API returns 429** → the server's "Slow down a little…" message appears in the chat and the empty Aria bubble is removed. (Task 6)
5. **The reset-password link has an expired or bad token** → the form shows the server's error and links back to "Forgot password". (Task 5)

---

### Task 1: API client + auth guard

**Files:**
- Create: `Frontend/lib/api.ts`, `Frontend/lib/api.test.ts`
- Create: `Frontend/components/AuthGuard.tsx`
- Modify: `Frontend/components/ClientLayout.tsx` (wrap `children` in `AuthGuard` when `pathname` starts with `/chat`, `/dashboard` or `/profile`)
- Modify: `Frontend/tsconfig.json` (`exclude`), `Frontend/package.json` (`"test": "node --test lib/"`)

**Interfaces:**
- Produces:
  - `class ApiError extends Error { status: number }`
  - `apiFetch<T>(path: string, init?: RequestInit, fetchImpl?: typeof fetch): Promise<T>`: `credentials: 'include'`, JSON body/headers; non-2xx → `ApiError(status, body.message ?? 'Request failed')`. No retry logic: `/auth/refresh` (`controllers/Auth.js:310`) only renews a token that is still valid and within 24h of expiry, so a 401 means the session is over.
  - `renewSession(): Promise<void>`: `POST /auth/refresh`; swallows errors, since it is best-effort sliding renewal.
  - `type CurrentUser = { _id: string; name: string; preferredName?: string; city?: string; encryptionMode: 'A'|'B'; reportOptIn?: boolean }`
  - Endpoint functions: `getMe(): Promise<{ user: CurrentUser }>`; `updateProfile(p: { preferredName?: string; city?: string; reportOptIn?: boolean })`; `getEmergencyContact()`; `updateEmergencyContact(c: { name?: string; phone?: string; email?: string })`; `deleteAccount()` (body `{ confirmDelete: true }`); `getPrivacyProfile()`; `forgotPassword(email: string)`; `resetPassword(token: string, newPassword: string, confirmPassword: string)`
  - `AuthGuard` (default export) and `useCurrentUser(): { user: CurrentUser; refreshUser(): Promise<void> }`

- [ ] **Step 1: Failing tests** (inject a fake `fetchImpl` that records calls):
  - 200 → returns the parsed JSON
  - 400 with `{message:'x'}` → rejects with `ApiError` status 400, message `'x'`
  - 401 → rejects with status 401 after exactly 1 call (no retry loop)
  - non-JSON 500 body → rejects with `ApiError` 500, message `'Request failed'`
- [ ] **Step 2: Run** `cd Frontend && npm test` (fail). **Step 3: Implement** `api.ts`. **Step 4: Run** (pass).
- [ ] **Step 5: Implement `AuthGuard`.** On mount, `await renewSession()` and then `getMe()`. While pending, render nothing (keep `AmbientBackground` visible). On an `ApiError` 401, `router.replace('/login')`. On success, provide context and render children.
- [ ] **Step 6: Verify.** `npm run lint && npm run build`. In the browser with the backend running: logged out, `/dashboard` redirects to `/login`; logged in, it renders.
- [ ] **Step 7: Commit.** `feat(frontend): typed API client with refresh and auth guard for private routes`

---

### Task 2: Profile page wiring

**Files:** Modify `Frontend/app/profile/page.tsx`

**Interfaces:** Consumes `useCurrentUser`, `updateProfile`, `getEmergencyContact`, `updateEmergencyContact` (Task 1).

- [ ] **Step 1:** Replace the hardcoded `"Elena"` and `"A quiet room in Seattle"` with controlled inputs seeded from `user.preferredName ?? user.name` and `user.city ?? ''`. Add a "Save" text button in the existing style that calls `updateProfile` and then `refreshUser()`, showing "Saved" or the `ApiError.message` inline.
- [ ] **Step 2:** For Mode A, load the contact with `getEmergencyContact()` on mount into controlled Name/Number inputs and add a "Save contact" button that calls `updateEmergencyContact({ name, phone })`. For Mode B, hide the inputs and show: "In private mode your safety contact stays on this device."
- [ ] **Step 3: Verify.** Lint and build. In the browser: change your name, save, reload, and the new value persists. Save a contact, reload, and it shows.
- [ ] **Step 4: Commit.** `feat(profile): persist name, city and emergency contact`

---

### Task 3: Dashboard hydration

**Files:**
- Create: `Frontend/lib/dashboard.ts`, `Frontend/lib/dashboard.test.ts`
- Modify: `Frontend/app/dashboard/page.tsx`

**Interfaces:**
- Produces: `toEmotionSeries(observations: { emotionalState: number; createdAt: string }[]): number[]` (chronological, mapped 0–10 → 0–100, at most 12 points, keeping the latest); `toThemeLabel(snake: string): string` (`'work_anxiety'` → `'Work anxiety'`); `themeFrequency(observations: { themes: string[] }[]): { label: string; count: number }[]` (desc by count, top 5)
- Consumes: `getPrivacyProfile()` (Task 1). The response shape is `{ profile, recentObservations, stats, user }` (`controllers/privacy.js:48`).

- [ ] **Step 1: Failing tests.**
  - `toEmotionSeries([])` → `[]`
  - Two observations given newest-first with states 8 then 2 → `[20, 80]`
  - 15 observations → length 12
  - `toThemeLabel('paternal_relationship')` → `'Paternal relationship'`
  - `themeFrequency` counts across observations and sorts desc
- [ ] **Step 2: Run** (fail). **Step 3: Implement.** **Step 4: Run** (pass).
- [ ] **Step 5:** In the page, fetch on mount. Bars come from `toEmotionSeries(recentObservations)`. "Current Threads" comes from `profile.recurringThemes` when present, else `themeFrequency(recentObservations)`. Replace the "Visited often / Emerging" labels with the counts phrased softly ("came up 4 times"). With zero observations, show "Your reflections will appear here after a few conversations." Remove the static SVG path, or draw it from the series.
- [ ] **Step 6: Verify.** Lint and build. In the browser: a fresh account shows the empty state; the test user from Plan 1's integration run shows real bars.
- [ ] **Step 7: Commit.** `feat(dashboard): show real emotional trend and themes`

---

### Task 4: Account deletion dialog

**Files:** Create `Frontend/components/EraseDataDialog.tsx`; modify `Frontend/app/profile/page.tsx`

- [ ] **Step 1:** Build the dialog. It opens from "Erase My Data", explains that the deletion is permanent and cannot be undone, and requires typing `erase` to enable the confirm button. Confirm calls `deleteAccount()` with the button disabled while the request is pending. On success: `localStorage.clear()`, `sessionStorage.clear()`, then `router.replace('/')`. On error: show the message and keep the dialog open. The dialog is reachable by keyboard: focus trap, Esc closes, `role="dialog"`, `aria-modal`.
- [ ] **Step 2: Verify.** Lint and build. In the browser, using a throwaway account: erase, which redirects to `/`; then logging in with that account fails.
- [ ] **Step 3: Commit.** `feat(profile): working erase-my-data flow with typed confirmation`

---

### Task 5: Forgot and reset password

**Files:**
- Create: `Frontend/app/forgot-password/page.tsx`, `Frontend/app/reset-password/[token]/page.tsx`
- Modify: `Frontend/app/login/page.tsx` (add a "Forgot password?" link)

The backend email link is `${FRONTEND_URL}/reset-password/${token}` (`controllers/resetpassword.js:37`), so the route must be exactly `/reset-password/[token]`. The body is `{ newPassword, confirmPassword }` (`resetpassword.js:70`).

- [ ] **Step 1:** Forgot page: an email form that calls `forgotPassword(email)`. On submission, always show "If that email has an account, a reset link is on its way." whatever the result (no account enumeration). Show a 429 message if rate-limited.
- [ ] **Step 2:** Reset page: read `token` with `useParams()` (confirm against the Next 16 docs). Two password fields with client-side match validation call `resetPassword`. On success, show "Password updated" with a link to `/login`. On error, show the server message and a link to `/forgot-password`.
- [ ] **Step 3: Verify.** Lint and build. End to end with `FRONTEND_URL=http://localhost:3000`: request a reset, open the emailed link, set a new password, and log in with it. Reusing the link shows an error.
- [ ] **Step 4: Commit.** `feat(auth): forgot and reset password pages`

---

### Task 6: Chat error handling

**Files:** Modify `Frontend/hooks/useChat.ts`, `Frontend/components/ui/MessageBubble.tsx` (if a `variant: 'error'` style is needed)

- [ ] **Step 1:** Change line 1 to `"use client";`.
- [ ] **Step 2:** If the response is not OK:
  - 401: `router.replace('/login')`
  - otherwise: replace the empty Aria bubble with an error bubble whose text is the JSON `message` when present, else "Dr. Aria is unavailable right now. Please try again in a moment."
- [ ] **Step 3:** On an SSE `{type:'error'}`, do the same with `data.message`. On abort with an empty bubble, remove the bubble.
- [ ] **Step 4:** Mode B payload: keep sending `conversationContext: messages.concat(userMsg)`. Plan 1's server fix depends on the last element being the user message. Add a comment pointing to the Mode B decision in the overview.
- [ ] **Step 5: Verify.** Lint and build. In the browser: stop the backend and send a message, and an error bubble appears. Send 21 messages in under a minute, and the rate-limit message appears.
- [ ] **Step 6: Commit.** `fix(chat): surface API errors and rate limits instead of empty bubbles`
