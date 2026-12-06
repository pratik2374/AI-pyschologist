// Per-turn risk assessment, run before Dr. Aria replies.
//
//   screen (regex, every turn) ──hit──▶ classify (fast model, 3 s cap, fail-safe)
//   active episode ─────────────────────▶ classify every turn
//                                          ▼
//          policy.assess ▶ level + mode ▶ per-turn instruction + UI display

const { screenForRisk }   = require('./screen');
const { classifyRisk, FAILSAFE } = require('./classifier');
const { countSafetyEvent } = require('./metrics');
const { turnInstruction } = require('./instructions');
const { assess, displayFor, signalType } = require('./policy');
const { loadEpisode, recordFlag } = require('./flags');

const NO_RISK = Object.freeze({ level: 0, mode: null, display: null, classification: null, instruction: null });

/**
 * DB-free core, shared by the chat turn and the offline evals.
 * @param {{ userMsg: string, messages: Array, episode: {maxLevel: number}|null, hasTrustedContact: boolean, classify?: Function }} input
 */
const assessWith = async ({ userMsg, messages, episode, hasTrustedContact, classify = classifyRisk }) => {
    if (!episode && !screenForRisk(userMsg)) return NO_RISK;

    const classification = await classify(messages);
    const { level, mode } = assess(classification, episode);

    return {
        level,
        mode,
        classification,
        display:     displayFor({ level, mode }),
        instruction: turnInstruction({ level, mode }, {
            inEpisode:  Boolean(episode),
            retraction: classification.signals.retraction,
            hasTrustedContact
        })
    };
};

/** A trusted contact is offered only in Mode A, with a saved contact and recorded consent. */
const hasTrustedContact = (user) =>
    user?.encryptionMode === 'A' && Boolean(user?.emergencyContactEncrypted) && Boolean(user?.emergencyContactConsentAt);

/**
 * @param {{ user: Object, userMsg: string, messages: Array, deviceTrustedContact?: boolean }} input
 *   messages end with the user's latest message; deviceTrustedContact — Mode B: the device
 *   holds a trusted contact the user agreed to be offered
 */
const assessTurn = async ({ user, userMsg, messages, deviceTrustedContact = false }) => {
    const assessment = await assessWith({
        userMsg,
        messages,
        episode: await loadEpisode(user._id),
        hasTrustedContact: user.encryptionMode === 'B' ? deviceTrustedContact : hasTrustedContact(user)
    });

    // Anonymous counters: fallbacks reveal a classifier outage; referrals feed reporting.
    if (assessment.classification === FAILSAFE) countSafetyEvent('classifier_failsafe', assessment.level);
    if (assessment.display) countSafetyEvent(`referral_${assessment.display}`, assessment.level);

    return assessment;
};

/** Persists the turn's risk (no-op below the flag threshold or for helper mode). */
const recordTurnRisk = ({ userId, messageId, assessment }) => {
    const { level, mode, classification } = assessment;
    if (mode !== 'self') return Promise.resolve(null);

    return recordFlag({
        userId,
        messageId,
        level,
        context:    classification.note || `Level ${level} risk signal.`,
        signalType: signalType(classification, level),
        source:     'turn'
    });
};

module.exports = { assessWith, assessTurn, recordTurnRisk, hasTrustedContact };
