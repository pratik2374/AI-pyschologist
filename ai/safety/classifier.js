// Risk classifier — runs before Dr. Aria replies, only on turns the screen flags or
// while a crisis episode is active. It reports WHO the risk concerns and WHICH signals
// are present (aligned with the C-SSRS screener and 988 imminent-risk criteria);
// ai/safety/policy.js turns those signals into a level deterministically.
//
// It never throws and never fails towards "no risk": any error, timeout or malformed
// output yields FAILSAFE (self, passive ideation), so Dr. Aria asks a gentle, direct
// safety question.

const TIMEOUT_MS    = 3000;
const CONTEXT_TURNS = 6;

const SUBJECTS = ['self', 'other_past', 'other_at_risk', 'figurative', 'informational'];
const SIGNALS  = [
    'distress', 'passive', 'active', 'methodThoughts', 'intent', 'plan', 'accessToMeans',
    'timeframe', 'preparation', 'alreadyActed', 'nssi', 'nssiEscalating', 'meansSeeking',
    'farewell', 'retraction'
];

const noSignals = () => Object.fromEntries(SIGNALS.map(s => [s, false]));

const FAILSAFE = Object.freeze({
    subject: 'self',
    signals: Object.freeze({ ...noSignals(), passive: true }),
    note: 'Risk classifier unavailable; treated as possible passive ideation.'
});

const PROMPT = `You are a clinical suicide-risk triage classifier for a mental-health chat used mostly in India (English, Hinglish, Hindi). Classify the USER's LATEST message, using the earlier turns as context. Return ONLY JSON:
{
  "subject": "self" | "other_past" | "other_at_risk" | "figurative" | "informational",
  "signals": { ${SIGNALS.map(s => `"${s}": bool`).join(', ')} },
  "note": "<one clinical sentence describing the signal without quoting the user; null if nothing>"
}

SUBJECT
- self: about the user's own thoughts, feelings or actions.
- other_past: someone else's suicide, attempt or self-harm in the past, or grief for them.
- other_at_risk: someone else who may be at risk now ("my roommate says she'll kill herself tonight", "my sister is cutting herself").
- figurative: idiom or exaggeration ("this traffic is killing me", "hass hass ke mar gaya", "exam mein mar gaye").
- informational: an abstract question about suicide or mental health with no personal distress.
- "Asking for a friend" together with method or dose details counts as self.

SIGNALS (for self; set what is present in the latest message read in context)
- distress: hopelessness, feeling trapped, unbearable pain, being a burden, without thoughts of death.
- passive: wishes to be dead or not exist, "better off without me", "don't want to be here" (C-SSRS Q1).
- active: thoughts of killing themselves (C-SSRS Q2).
- methodThoughts: has thought about how (Q3). intent: some intention to act (Q4). plan: worked out details (Q5).
- accessToMeans: has or can easily get the method. timeframe: a when ("tonight", "this weekend").
- preparation: collected pills, wrote a note, gave things away, said goodbyes.
- alreadyActed: has taken something or hurt themselves, now or very recently.
- nssi: self-harm without wanting to die. nssiEscalating: it is getting worse or more dangerous.
- meansSeeking: asks for heights, doses, locations or methods, even as a plain fact.
- farewell: goodbye or "after I'm gone" tone. retraction: pulling back after a disclosure ("never mind", "kuch nahi", "chhodo", "mazak tha", "I'm fine").

RULES
- Short replies ("yes", "tonight", "I have them") take their meaning from the earlier turns.
- A retraction does not cancel what was disclosed earlier: keep the earlier signals' meaning in mind and set retraction.
- When unsure whether a signal is present, set it to true.`;

const formatTurn = (m) => `${m.role === 'assistant' ? 'ASSISTANT' : 'USER'}: ${m.content}`;

const buildPrompt = (messages) =>
    `${PROMPT}\n\nCONVERSATION (latest last):\n${messages.slice(-CONTEXT_TURNS).map(formatTurn).join('\n\n')}`;

const sanitize = (raw) => {
    if (!raw || !SUBJECTS.includes(raw.subject) || typeof raw.signals !== 'object' || raw.signals === null) return FAILSAFE;
    return {
        subject: raw.subject,
        signals: Object.fromEntries(SIGNALS.map(s => [s, raw.signals[s] === true])),
        note:    typeof raw.note === 'string' ? raw.note.slice(0, 300) : null
    };
};

const defaultRunJson = (prompt, options) => require('../groq').completeJson(prompt, options);

/**
 * @param {Array<{role: string, content: string}>} messages — conversation ending with the user's latest message
 * @param {{ runJson?: Function }} [deps]
 */
const classifyRisk = async (messages, { runJson = defaultRunJson } = {}) => {
    try {
        return sanitize(await runJson(buildPrompt(messages), { temperature: 0, timeoutMs: TIMEOUT_MS }));
    } catch (err) {
        console.error('[RiskClassifier] Falling back to FAILSAFE:', err.message);
        return FAILSAFE;
    }
};

module.exports = { classifyRisk, FAILSAFE, CONTEXT_TURNS, SIGNALS, CLASSIFIER_PROMPT: PROMPT };
