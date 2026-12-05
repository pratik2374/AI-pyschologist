// Master Prompt Assembler
// Builds the system prompt sent with every Dr. Aria reply.
//
//   1. CORE      — identity and conversational method        (ai/sections/core.js)
//   2. CULTURE   — Indian context                             (ai/sections/culture.js)
//   3. EXAMPLES  — few-shot demonstrations of the method      (ai/sections/examples.js)
//   4. SAFETY    — always-on crisis principles + 24/7 lines   (ai/sections/safety.js)
//   5. Memory    — profile, chapter summaries, weekly report  (per user)
//   6. Situational — post-crisis / gap instructions           (per session)
//   7. REMINDER    — the most-violated rules, restated last  (ai/sections/core.js)
//   8. Per-turn safety protocol, when the risk assessment flags the turn
//      (withTurnInstruction, appended last; see ai/safety/assess.js)
//
// Sections 1–4 are static (a cacheable prefix); the rest is assembled per request.
// Design and evidence: docs/research/prompt-design.md, docs/research/crisis-response.md.

const { CORE, REMINDER } = require('./sections/core');
const { CULTURE }  = require('./sections/culture');
const { EXAMPLES } = require('./sections/examples');
const { SAFETY }   = require('./sections/safety');

const BASE_PROMPT = [CORE, CULTURE, EXAMPLES, SAFETY].join('\n\n---\n\n');


/**
 * Builds the complete system prompt for a single Groq request.
 *
 * @param {Object} options
 * @param {Object|null} options.profile         — LongitudinalProfile document (or null if new user)
 * @param {Array}       options.chapterSummaries — Array of ChapterSummary documents (recent chapters)
 * @param {Object|null} options.weeklyReport     — Latest WeeklyReport.contextSummary (or null)
 * @param {string|null} options.gapInstruction   — From openers.gapContextInstruction()
 * @param {string|null} options.crisisInstruction — From openers.postCrisisContextInstruction()
 *
 * @returns {string} The complete system prompt to pass as the system message to Groq
 */
const buildSystemPrompt = ({
    profile          = null,
    chapterSummaries = [],
    weeklyReport     = null,
    gapInstruction   = null,
    crisisInstruction = null
} = {}) => {

    const parts = [BASE_PROMPT];

    // ── Memory context ─────────────────────────────────────────────────────────
    // Injected after the base prompt so it has the highest recency weight.
    // Written in a way Dr. Aria can reference naturally mid-conversation.

    if (profile) {
        const profileBlock = buildProfileBlock(profile);
        if (profileBlock) {
            parts.push(`---\n\nWHAT YOU KNOW ABOUT THIS PERSON:\n\n${profileBlock}`);
        }
    }

    if (chapterSummaries.length > 0) {
        const chaptersBlock = chapterSummaries
            .map(ch => `Chapter ${ch.chapterNumber} (${formatDateRange(ch.messageRange)}):\n${ch.summary}`)
            .join('\n\n');
        parts.push(`---\n\nCONVERSATION HISTORY — EARLIER CHAPTERS:\n\n${chaptersBlock}`);
    }

    if (weeklyReport) {
        parts.push(`---\n\nTHIS WEEK IN REVIEW (from your recent observations):\n\n${weeklyReport}`);
    }

    // ── Situational instructions ───────────────────────────────────────────────
    if (crisisInstruction) {
        parts.push(`---\n\nIMPORTANT — CRISIS CONTEXT:\n\n${crisisInstruction}`);
    }

    if (gapInstruction) {
        parts.push(`---\n\nRETURNING USER — GAP CONTEXT:\n\n${gapInstruction}`);
    }

    parts.push(`---\n\n${REMINDER}`);

    return parts.join('\n\n').trim();
};


/**
 * Formats the LongitudinalProfile into a compact, readable block
 * that Dr. Aria can draw on naturally in conversation.
 *
 * @param {Object} profile — LongitudinalProfile document
 * @returns {string}
 */
const buildProfileBlock = (profile) => {
    const lines = [];

    if (profile.recurringThemes?.length > 0) {
        lines.push(`Recurring themes: ${profile.recurringThemes.join(', ')}.`);
    }

    if (profile.attachmentStyle) {
        lines.push(`Attachment style: ${profile.attachmentStyle}.`);
    }

    if (profile.communicationStyle) {
        lines.push(`Communication style: ${profile.communicationStyle}`);
    }

    if (profile.whatWorks) {
        lines.push(`What works: ${profile.whatWorks}`);
    }

    if (profile.whatDoesntWork) {
        lines.push(`What to avoid: ${profile.whatDoesntWork}`);
    }

    if (profile.progressMarkers?.length > 0) {
        lines.push(`Progress markers: ${profile.progressMarkers.join(' | ')}`);
    }

    if (profile.episodicMemory?.length > 0) {
        const memories = profile.episodicMemory
            .slice(-5)   // Most recent 5 significant moments
            .map(m => `[${formatDate(m.date)}] ${m.summary} (${m.significance})`)
            .join('\n');
        lines.push(`Significant moments:\n${memories}`);
    }

    if (profile.currentRiskLevel && profile.currentRiskLevel !== 'none') {
        lines.push(`Current risk level: ${profile.currentRiskLevel}. Carry this awareness.`);
    }

    return lines.join('\n');
};


// ─── Helpers ───────────────────────────────────────────────────────────────────

const formatDate = (date) => {
    if (!date) return 'unknown date';
    return new Date(date).toLocaleDateString('en-IN', {
        day: 'numeric', month: 'short', year: 'numeric'
    });
};

const formatDateRange = (messageRange) => {
    if (!messageRange?.fromDate) return '';
    const from = formatDate(messageRange.fromDate);
    const to   = formatDate(messageRange.toDate);
    return from === to ? from : `${from} – ${to}`;
};


/**
 * Appends a per-turn instruction (the safety protocol) after everything else,
 * where it carries the most weight for this reply.
 */
const withTurnInstruction = (systemPrompt, instruction) =>
    instruction ? `${systemPrompt}

---

${instruction}` : systemPrompt;


module.exports = {
    BASE_PROMPT,
    buildSystemPrompt,
    buildProfileBlock,
    withTurnInstruction
};
