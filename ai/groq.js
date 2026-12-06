// LLM Client — OpenAI
//
//   streamTherapistResponse — Dr. Aria's reply (streaming)
//   completeJson            — JSON-mode call (classifier, eval judge); runObserver and
//                             runProfileSynthesis are presets of it
//   runCompression          — chapter compression (prose)
//
// Models are configured in the environment (validated at boot by config/env.js):
//   OPENAI_MAIN_MODEL → Dr. Aria's streamed responses
//   OPENAI_FAST_MODEL → observer, compression, profile synthesis (background)

const OpenAI = require('openai');
const { optionalNumber } = require('../config/env');

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const MAIN_MODEL = process.env.OPENAI_MAIN_MODEL;
const FAST_MODEL = process.env.OPENAI_FAST_MODEL;

const tokenCap = (name) => optionalNumber(name, { min: 1, integer: true });

const MAIN_MAX_TOKENS        = tokenCap('OPENAI_MAIN_MAX_TOKENS');
const OBSERVER_MAX_TOKENS    = tokenCap('OPENAI_OBSERVER_MAX_TOKENS');
const COMPRESSION_MAX_TOKENS = tokenCap('OPENAI_COMPRESSION_MAX_TOKENS');
const SYNTHESIS_MAX_TOKENS   = tokenCap('OPENAI_SYNTHESIS_MAX_TOKENS');

// Sampling temperature for Dr. Aria's replies. The default is the value selected by
// the conversation eval (tests/eval); override per environment if needed.
const MAIN_TEMPERATURE = optionalNumber('OPENAI_MAIN_TEMPERATURE', { min: 0, max: 2 }) ?? 0.5;

// Parses a JSON object from a model reply; tolerates prose around it. Null if none.
const parseJsonObject = (raw = '') => {
    try { return JSON.parse(raw); } catch { /* fall through */ }
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try { return JSON.parse(match[0]); } catch { return null; }
};


// ─── Retry helper ─────────────────────────────────────────────────────────────

/**
 * Parse retry-after from an OpenAI rate-limit error.
 * OpenAI returns a `retry-after` header (seconds) on 429s.
 * Returns ms to wait, or null if not determinable / wait too long.
 */
const parseRetryWait = (err) => {
    // OpenAI SDK wraps headers in err.headers
    const headerSec = parseInt(err?.headers?.['retry-after'] || '0', 10);
    if (headerSec > 0 && headerSec <= 65) return headerSec * 1000;

    // Some OpenAI errors embed "Please try again in Xs" in the message
    const msg   = err?.message || err?.error?.message || '';
    const match = msg.match(/try again in\s+(?:(\d+)h)?(?:(\d+)m)?(?:([\d.]+)s)?/i);
    if (match) {
        const totalMs = (
            parseFloat(match[1] || 0) * 3600 +
            parseFloat(match[2] || 0) * 60  +
            parseFloat(match[3] || 0)
        ) * 1000;
        if (totalMs > 120_000) return null;  // >2 min = quota issue, don't retry
        return totalMs;
    }

    return null;
};


// ─── 1. Streaming therapist response ─────────────────────────────────────────

/**
 * Streams Dr. Aria's response token by token.
 * Calls onChunk(text) for each delta, onDone(fullText) when stream ends.
 */
const streamTherapistResponse = async (systemPrompt, messages, onChunk, onDone, _attempt = 0) => {
    const MAX_RETRIES    = 2;
    const RETRY_FALLBACK = [10000, 20000];  // 10s, 20s — OpenAI 429s refill faster than Groq

    try {
        const request = {
            model:       MAIN_MODEL,
            temperature: MAIN_TEMPERATURE,
            stream:      true,
            messages: [
                { role: 'system', content: systemPrompt },
                ...messages
            ]
        };

        if (MAIN_MAX_TOKENS) request.max_tokens = MAIN_MAX_TOKENS;

        const stream = await openai.chat.completions.create(request);

        let fullText = '';

        for await (const chunk of stream) {
            const text = chunk.choices[0]?.delta?.content || '';
            if (text) {
                fullText += text;
                onChunk(text);
            }
        }

        onDone(fullText);

    } catch (err) {
        // An exhausted quota also returns 429, but waiting will not fix it — fail fast.
        const isQuotaExhausted = err?.code === 'insufficient_quota' || err?.type === 'insufficient_quota';
        const isRetryable = !isQuotaExhausted && [429, 500, 503].includes(err?.status);

        if (isRetryable && _attempt < MAX_RETRIES) {
            const waitMs = parseRetryWait(err) ?? RETRY_FALLBACK[_attempt];

            if (waitMs === null) {
                console.error(`[OpenAI] Quota exhausted. Check platform.openai.com/usage for details.`);
                throw err;
            }

            console.warn(`[OpenAI] ${err?.status} on attempt ${_attempt + 1} — retrying in ${Math.round(waitMs / 1000)}s`);
            await new Promise(r => setTimeout(r, waitMs));
            return streamTherapistResponse(systemPrompt, messages, onChunk, onDone, _attempt + 1);
        }

        throw err;
    }
};


// ─── JSON completions (observer, synthesis, classifier, eval judge) ───────────

/**
 * Single-prompt JSON-mode completion. Returns the parsed object, or null if the
 * reply is not valid JSON. Network/API errors propagate to the caller.
 * With `timeoutMs`, the call is not retried and aborts after that long.
 */
const completeJson = async (prompt, { model = FAST_MODEL, temperature = 0, maxTokens = null, timeoutMs = null } = {}) => {
    const request = {
        model,
        temperature,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: prompt }]
    };
    if (maxTokens) request.max_tokens = maxTokens;

    const options = timeoutMs ? { timeout: timeoutMs, maxRetries: 0 } : undefined;
    const response = await openai.chat.completions.create(request, options);
    return parseJsonObject(response.choices[0]?.message?.content);
};

// Silent clinical observer — structured analysis of the recent conversation.
const runObserver = (observerPrompt) =>
    completeJson(observerPrompt, { temperature: 0.1, maxTokens: OBSERVER_MAX_TOKENS });

// Longitudinal profile update from recent observations (background).
const runProfileSynthesis = (synthesisPrompt) =>
    completeJson(synthesisPrompt, { temperature: 0.2, maxTokens: SYNTHESIS_MAX_TOKENS });


// ─── Chapter compression ──────────────────────────────────────────────────────

/** Compresses a transcript block into a clinical narrative summary (prose). */
const runCompression = async (compressionPrompt) => {
    const request = {
        model:       FAST_MODEL,
        temperature: 0.2,
        messages: [{ role: 'user', content: compressionPrompt }]
    };
    if (COMPRESSION_MAX_TOKENS) request.max_tokens = COMPRESSION_MAX_TOKENS;

    const response = await openai.chat.completions.create(request);
    return response.choices[0]?.message?.content?.trim() || '';
};


module.exports = {
    MAIN_MODEL,
    MAIN_TEMPERATURE,
    streamTherapistResponse,
    completeJson,
    runObserver,
    runCompression,
    runProfileSynthesis
};
