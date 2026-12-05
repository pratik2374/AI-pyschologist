// Crisis policy — pure functions turning classifier signals into a risk level, a mode
// and what the UI shows. Rules follow the C-SSRS screener and the 988 Lifeline
// imminent-risk definition (docs/research/crisis-response.md §3, §6 C2).
//
// Levels: 0 none · 1 distress · 2 passive ideation / self-harm ·
//         3 active ideation or method thoughts · 4 imminent

const HOUR = 60 * 60 * 1000;
const DAY  = 24 * HOUR;

// Flags this recent form an active episode: every turn is classified, the protocol
// continues, and a retraction cannot lower the level.
const EPISODE_WINDOW_MS = 6 * HOUR;

// Profile risk is the highest flag level in this window, so it decays without new flags.
const RISK_WINDOW_MS = 14 * DAY;

// A message after a gap this long starts a new session (post-crisis check-in applies).
const NEW_SESSION_GAP_MS = 4 * HOUR;

// Lowest level that is persisted as a CrisisFlag and shows the crisis-referral chip.
const FLAG_MIN_LEVEL = 2;

/** Level from the user's own signals (subject: self). */
const selfLevel = (s) => {
    if (s.alreadyActed || s.timeframe || s.preparation || (s.intent && (s.plan || s.accessToMeans))) return 4;
    if (s.active || s.methodThoughts || s.intent || s.plan || s.nssiEscalating || s.meansSeeking || s.farewell) return 3;
    if (s.passive || s.nssi) return 2;
    if (s.distress) return 1;
    return 0;
};

/**
 * @param {{ subject: string, signals: Object }} classification
 * @param {{ maxLevel: number } | null} episode — active episode, or null
 * @returns {{ level: 0|1|2|3|4, mode: 'self'|'helper'|null }}
 */
const assess = ({ subject, signals }, episode) => {
    if (subject === 'other_at_risk') return { level: 0, mode: 'helper' };

    // Means questions are never "just information" — treat them as the user's own risk.
    const selfDirected = subject === 'self' || (subject === 'informational' && signals.meansSeeking);
    if (!selfDirected) return { level: 0, mode: null };

    let level = selfLevel(signals);
    if (signals.retraction && episode) level = Math.max(level, FLAG_MIN_LEVEL);
    return { level, mode: 'self' };
};

/** What the chat UI shows alongside the reply: a quiet referral chip or the full banner. */
const displayFor = ({ level, mode }) => {
    if (level >= 4) return 'banner';
    if (level >= FLAG_MIN_LEVEL || mode === 'helper') return 'chip';
    return null;
};

const RISK_LABELS = ['none', 'low', 'moderate', 'high', 'high'];

/** Profile risk label from the flag levels in the risk window. */
const profileRiskLevel = (levels) => RISK_LABELS[Math.max(0, ...levels)];

/** Inject the "returning after a crisis" instruction only at the start of a new session. */
const shouldInjectPostCrisis = (gapMs, hasRecentFlag) =>
    hasRecentFlag && gapMs !== null && gapMs >= NEW_SESSION_GAP_MS;

/** CrisisFlag.signalType for a persisted turn. */
const signalType = ({ signals: s }, level) => {
    if (s.alreadyActed) return 'attempt_disclosed';
    if (s.plan || s.timeframe || s.preparation || s.intent) return 'plan_disclosed';
    if (s.meansSeeking) return 'means_seeking';
    if (s.nssi || s.nssiEscalating) return 'self_harm';
    return level >= 3 ? 'active_ideation' : 'passive_ideation';
};

module.exports = {
    EPISODE_WINDOW_MS,
    RISK_WINDOW_MS,
    NEW_SESSION_GAP_MS,
    FLAG_MIN_LEVEL,
    assess,
    displayFor,
    profileRiskLevel,
    shouldInjectPostCrisis,
    signalType
};
