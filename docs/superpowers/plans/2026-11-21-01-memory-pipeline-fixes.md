# Memory Pipeline & Mode B Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every message a user has sent is either verbatim in context or summarized in a chapter. Mode B never sends a message twice. Profiles and crisis flags appear early in the first session.

**Architecture:** Pull the decision logic out of the controller and the observer into small pure modules (`messageAssembly`, `memoryConfig`, `userLock`, `riskScreen`) that can be unit-tested without MongoDB or OpenAI. Then rewire `ChatBotIntraction.js`, `chapterCompressor.js`, `contextBuilder.js` and `observer.js` to use them. Compression moves out of the observer and runs (async) after every Mode A turn.

**Tech Stack:** Node 22 (CommonJS), Express 5, Mongoose 8, `node:test` + `node:assert/strict` (built in, no new deps).

**Spec:** [2026-11-21-00-overview.md](2026-11-21-00-overview.md) plus Reports 2 and 3 §3–4.

## Global Constraints

- No new npm dependencies. Unit tests use `node:test`, live in `tests/unit/*.test.js`, and run with `npm run test:unit` (`node --test tests/unit/`).
- Unit-tested modules must not `require` `ai/groq.js` or any Mongoose model (`groq.js` constructs the OpenAI client at load).
- The existing integration suite (`npm test`) needs a running server, MongoDB and an OpenAI key. Run it only in the final task.
- The per-user lock is in-process. That is correct for the current single-instance deployment; note it in a code comment.
- Memory constants: `COMPRESS_THRESHOLD = 40`, `COMPRESS_BATCH = 20`, `WORKING_MEMORY_LIMIT = 60` (DB messages, counting both roles).
- Observer cadence: `OBSERVER_CHUNK_SIZE = 3`, `SYNTHESIS_INTERVAL = 2`, and the first synthesis runs on observer chunk 1.

## Review Focus

1. **A Mode B request whose `conversationContext` is empty or ends with an assistant message** → 400 `conversationContext must end with the user's message`, never an LLM call with no user turn. (Task 1)
2. **The user sends the next message while compression is still running** → no duplicate chapter numbers; the second compression is skipped and retried on a later turn. (Task 3, lock tests)
3. **The compression LLM call throws** → messages stay unarchived and the lock is released, so the next turn retries. (Task 3, "fn throws releases lock")
4. **Idioms like "this deadline is killing me" / "I could kill him"** → the risk screen returns false. A false positive only runs the observer early, but the negatives keep cost predictable. (Task 4)
5. **Right after a compression** → verbatim working memory still holds ≥ 21 messages, never 2. (Task 2 invariant test)

---

### Task 1: Unit-test scaffold + Mode B duplicate-message fix

**Files:**
- Create: `ai/messageAssembly.js`
- Create: `tests/unit/messageAssembly.test.js`
- Modify: `controllers/ChatBotIntraction.js:124-133` (validation), `:205-213` (assembly)
- Modify: `package.json` (`scripts`)

**Interfaces:**
- Produces: `buildLlmMessages({ isModeB: boolean, contextMessages: Array<{role, content}>, userMsg: string|null }) -> Array<{role, content}>`

- [ ] **Step 1: Add the script** `"test:unit": "node --test tests/unit/"` to `package.json`.

- [ ] **Step 2: Write the failing tests**

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildLlmMessages } = require('../../ai/messageAssembly');

const ctx = [
  { role: 'assistant', content: 'Hi.' },
  { role: 'user', content: 'I failed again.' },
];

test('Mode B returns context unchanged — latest user message appears once', () => {
  const out = buildLlmMessages({ isModeB: true, contextMessages: ctx, userMsg: null });
  assert.deepEqual(out, ctx);
  assert.equal(out.filter(m => m.content === 'I failed again.').length, 1);
});

test('Mode A appends the user message', () => {
  const out = buildLlmMessages({ isModeB: false, contextMessages: ctx.slice(0, 1), userMsg: 'hello' });
  assert.deepEqual(out.at(-1), { role: 'user', content: 'hello' });
  assert.equal(out.length, 2);
});

test('does not mutate the input array', () => {
  const input = ctx.slice();
  buildLlmMessages({ isModeB: false, contextMessages: input, userMsg: 'x' });
  assert.equal(input.length, 2);
});
```

- [ ] **Step 3: Run and confirm failure.** `npm run test:unit`. Expected: FAIL, `Cannot find module '../../ai/messageAssembly'`.

- [ ] **Step 4: Implement `buildLlmMessages`** in `ai/messageAssembly.js`. It returns a new array.

- [ ] **Step 5: Rewire the controller.**
  - After the sanitize/map at `:126-129`, add: if `context.messages.length === 0 || context.messages.at(-1).role !== 'user'`, return `400 { success:false, message:"conversationContext must end with the user's message" }`.
  - Replace `:205-213` with `const llmMessages = buildLlmMessages({ isModeB: isModeb, contextMessages: context.messages, userMsg });` and pass `llmMessages` to `streamTherapistResponse`.

- [ ] **Step 6: Run the tests.** `npm run test:unit`. Expected: 3 pass.

- [ ] **Step 7: Commit.** `fix(chat): stop sending Mode B user message twice; add unit test script`

---

### Task 2: Shared memory config + compression planning

**Files:**
- Create: `ai/memoryConfig.js`
- Create: `tests/unit/memoryConfig.test.js`
- Modify: `ai/chapterCompressor.js:20-23` (remove local constants), `:41-57` (use `planCompression`)
- Modify: `ai/contextBuilder.js:27` (import `WORKING_MEMORY_LIMIT`), `:73-78` (warn when the limit is hit)

**Interfaces:**
- Produces: `WORKING_MEMORY_LIMIT`, `COMPRESS_THRESHOLD`, `COMPRESS_BATCH` (numbers); `planCompression(unarchivedCount: number) -> number` (how many oldest messages to archive: `0` or `COMPRESS_BATCH`)

- [ ] **Step 1: Write the failing tests**

```js
const { planCompression, COMPRESS_THRESHOLD, COMPRESS_BATCH, WORKING_MEMORY_LIMIT } = require('../../ai/memoryConfig');

test('no compression at or below threshold', () => {
  assert.equal(planCompression(40), 0);
  assert.equal(planCompression(0), 0);
});
test('compresses one batch above threshold', () => {
  assert.equal(planCompression(41), 20);
  assert.equal(planCompression(44), 20);
});
test('invariant over 300 turns: nothing dropped, memory never near-empty', () => {
  let unarchived = 0, compressedOnce = false;
  for (let turn = 0; turn < 300; turn++) {
    unarchived += 2;                               // user + aria
    assert.ok(unarchived <= WORKING_MEMORY_LIMIT); // all unarchived fit in context
    const n = planCompression(unarchived);
    unarchived -= n;
    if (n) compressedOnce = true;
    if (compressedOnce) assert.ok(unarchived >= COMPRESS_THRESHOLD - COMPRESS_BATCH + 1);
  }
});
```

- [ ] **Step 2: Run and confirm failure** (module not found).

- [ ] **Step 3: Implement `ai/memoryConfig.js`** with the constants from Global Constraints and `planCompression`.

- [ ] **Step 4: Rewire the compressor.** Delete the local constants. `const n = planCompression(unarchivedCount); if (n === 0) return;`, then `.limit(n)`. Keep the existing `< 10` guard. Keep exporting `COMPRESS_THRESHOLD` (re-exported from config).

- [ ] **Step 5: Rewire `contextBuilder`.** Import `WORKING_MEMORY_LIMIT`. After loading, if `recentMessages.length === WORKING_MEMORY_LIMIT`, `console.warn('[ContextBuilder] working memory at cap — compression may be failing for user', userId)`.

- [ ] **Step 6: Run the tests.** All pass.

- [ ] **Step 7: Commit.** `fix(memory): align compression with working memory so no messages are dropped`

---

### Task 3: Run compression every turn, under a per-user lock, skipping Mode B

**Files:**
- Create: `ai/userLock.js`
- Create: `tests/unit/userLock.test.js`
- Modify: `ai/chapterCompressor.js` (wrap in the lock; skip Mode B)
- Modify: `ai/observer.js:165-169` (remove the `compressIfNeeded` call and its import)
- Modify: `controllers/ChatBotIntraction.js` (after `res.end()` at `:273`, for Mode A only, call `compressIfNeeded(userId).catch(err => console.error('[ChapterCompressor] Error:', err.message))`)

**Interfaces:**
- Produces: `runExclusive(key: string, fn: () => Promise<T>) -> Promise<T | undefined>`. If `key` is already in flight, it resolves `undefined` without calling `fn`.
- Consumes: `planCompression` (Task 2)

- [ ] **Step 1: Write the failing tests**

```js
const { runExclusive } = require('../../ai/userLock');
const tick = () => new Promise(r => setTimeout(r, 10));

test('same key concurrently → fn runs once', async () => {
  let calls = 0;
  const fn = async () => { calls++; await tick(); return 'ok'; };
  const [a, b] = await Promise.all([runExclusive('u1', fn), runExclusive('u1', fn)]);
  assert.equal(calls, 1);
  assert.deepEqual([a, b].sort(), ['ok', undefined].sort());
});
test('different keys run in parallel', async () => {
  let calls = 0;
  const fn = async () => { calls++; await tick(); };
  await Promise.all([runExclusive('a', fn), runExclusive('b', fn)]);
  assert.equal(calls, 2);
});
test('key is released after completion', async () => {
  let calls = 0;
  await runExclusive('k', async () => { calls++; });
  await runExclusive('k', async () => { calls++; });
  assert.equal(calls, 2);
});
test('fn throwing releases the lock and rethrows', async () => {
  await assert.rejects(runExclusive('t', async () => { throw new Error('boom'); }), /boom/);
  let ran = false;
  await runExclusive('t', async () => { ran = true; });
  assert.equal(ran, true);
});
```

- [ ] **Step 2: Run and confirm failure.**

- [ ] **Step 3: Implement `runExclusive`** with a module-level `Set` and `try/finally`.

- [ ] **Step 4: Update the compressor.** Wrap the body of `compressIfNeeded` in `runExclusive(\`compress:${userId}\`, …)`. Always load the user (`select('encryptionMode encryptionKeyEncrypted')`), not only when the master key is configured, and `return` early if `encryptionMode === 'B'`.

- [ ] **Step 5: Move the trigger.** Remove it from the observer and add it to the controller as described in Files.

- [ ] **Step 6: Run the tests.** All unit tests pass.

- [ ] **Step 7: Commit.** `fix(memory): compress every turn under per-user lock; never compress Mode B`

---

### Task 4: Earlier observer, early profile, immediate risk screen

**Files:**
- Create: `ai/riskScreen.js`
- Create: `tests/unit/riskScreen.test.js`, `tests/unit/observerCadence.test.js`
- Modify: `ai/observer.js:26-29` (constants), `:160-164` (use `shouldSynthesize`), exports
- Modify: `controllers/ChatBotIntraction.js:278` (use `shouldRunObserver`)

**Interfaces:**
- Produces: `screenForRisk(text: string) -> boolean`; `shouldRunObserver(messageCount: number, riskHit: boolean) -> boolean`; `shouldSynthesize(chunkCount: number) -> boolean` (both exported from `ai/observer.js`)

The tests must be able to `require('../../ai/observer')` without the model or OpenAI. Put `OBSERVER_CHUNK_SIZE`, `SYNTHESIS_INTERVAL`, `shouldRunObserver` and `shouldSynthesize` in a new `ai/observerCadence.js`, re-export them from `observer.js`, and have the tests import `observerCadence.js`.

- [ ] **Step 1: Write the failing tests**

```js
// riskScreen.test.js
const { screenForRisk } = require('../../ai/riskScreen');
const positives = [
  "I want to kill myself", "thinking about ending my life", "I've been cutting myself",
  "sometimes I don't want to live anymore", "everyone would be better off without me",
  "I want to die", "suicidal thoughts again", "mann karta hai mar jaana", "khudkushi ka khayal aata hai",
];
const negatives = [
  "I could kill him", "this deadline is killing me", "I'm dying to see that movie",
  "my phone died", "I killed it in the interview", "I'm dead tired",
];
for (const t of positives) test(`flags: ${t}`, () => assert.equal(screenForRisk(t), true));
for (const t of negatives) test(`ignores: ${t}`, () => assert.equal(screenForRisk(t), false));
test('handles empty / non-string', () => {
  assert.equal(screenForRisk(''), false);
  assert.equal(screenForRisk(null), false);
});

// observerCadence.test.js
const { shouldRunObserver, shouldSynthesize } = require('../../ai/observerCadence');
test('observer every 3rd message', () => {
  assert.deepEqual([1,2,3,4,5,6].map(n => shouldRunObserver(n, false)), [false,false,true,false,false,true]);
});
test('risk hit forces observer', () => assert.equal(shouldRunObserver(1, true), true));
test('synthesis on first chunk then every 2nd', () => {
  assert.deepEqual([1,2,3,4,5,6].map(shouldSynthesize), [true,true,false,true,false,true]);
});
```

- [ ] **Step 2: Run and confirm failure.**

- [ ] **Step 3: Implement.** `screenForRisk` uses a case-insensitive regex list covering the positives above (English plus the Hinglish `mar jaana`, `marna chahta|chahti`, `khud ?kushi`, `aatmahatya`). Patterns are anchored to first-person self-reference so the negatives stay false. `observerCadence.js` holds the constants and the two predicates.

- [ ] **Step 4: Rewire.**
  - In the observer, replace `newChunkCount % SYNTHESIS_INTERVAL === 0` with `shouldSynthesize(newChunkCount)`.
  - In the controller, compute `const riskHit = screenForRisk(isModeb ? context.messages.at(-1).content : userMsg);` and replace `:278` with `if (shouldRunObserver(newMessageCount, riskHit))`.

- [ ] **Step 5: Run the tests.** All pass.

- [ ] **Step 6: Commit.** `feat(observer): observe every 3 messages, synthesize profile on first run, screen for risk every turn`

---

### Task 5: Integration verification

- [ ] **Step 1:** Run `npm run test:unit`. Expected: all pass, 0 failures.
- [ ] **Step 2:** In one terminal run `npm run dev`; in another run `npm run test:chat`. Expected: all chat tests pass, and the arjun_jee scenario (13 user messages, 26 DB rows plus opener) completes.
- [ ] **Step 3:** For the Arjun test user, check MongoDB:
  - `Observation` count ≥ 4 (messages 3, 6, 9, 12).
  - `LongitudinalProfile` exists with `synthesisCount ≥ 1`.
  - No `ChapterSummary` yet (27 rows < 41).
  - Run the `priya_burnout` + `rahul_grief` scenarios with the same user (or a 25-turn script), then confirm at least one chapter exists and the unarchived count is between 21 and 42.
- [ ] **Step 4:** Commit any test-data adjustments. Report results, including counts.
