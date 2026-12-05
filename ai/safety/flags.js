// Crisis flag persistence and the risk state derived from it. The only module that
// reads or writes CrisisFlag; profile risk is always recomputed from flags, never
// edited ad hoc, so it decays naturally once flags age out of the risk window.

const CrisisFlag          = require('../../models/CrisisFlag');
const LongitudinalProfile = require('../../models/LongitudinalProfile');
const Message             = require('../../models/Message');
const User                = require('../../models/User');
const { vaultFor }        = require('../../utils/vault');
const {
    EPISODE_WINDOW_MS,
    RISK_WINDOW_MS,
    FLAG_MIN_LEVEL,
    profileRiskLevel
} = require('./policy');

const RISK_HISTORY_CAP = 50;

// Matches the TTL index on CrisisFlag.createdAt.
const FLAG_RETENTION_MS = 365 * 24 * 60 * 60 * 1000;

const flagsSince = (userId, windowMs, now) =>
    CrisisFlag
        .find({ userId, level: { $gte: FLAG_MIN_LEVEL }, createdAt: { $gte: new Date(now - windowMs) } })
        .sort({ createdAt: -1 })
        .select('level createdAt')
        .lean();

/** Active crisis episode, or null when there are no recent flags. */
const loadEpisode = async (userId, now = Date.now()) => {
    const flags = await flagsSince(userId, EPISODE_WINDOW_MS, now);
    return flags.length ? { maxLevel: Math.max(...flags.map(f => f.level)) } : null;
};

/** Highest recent flag level and when the latest flag was raised, or null. */
const recentRisk = async (userId, now = Date.now()) => {
    const flags = await flagsSince(userId, RISK_WINDOW_MS, now);
    if (!flags.length) return null;
    return { maxLevel: Math.max(...flags.map(f => f.level)), latestAt: flags[0].createdAt };
};

const refreshProfileRisk = async (userId, newFlag, now = Date.now()) => {
    const flags = await flagsSince(userId, RISK_WINDOW_MS, now);
    const update = { $set: { currentRiskLevel: profileRiskLevel(flags.map(f => f.level)) } };

    if (newFlag) {
        update.$push = {
            riskHistory: {
                $each:  [{ level: newFlag.level, date: newFlag.createdAt, context: newFlag.context, resolved: false }],
                $slice: -RISK_HISTORY_CAP
            }
        };
    }

    await LongitudinalProfile.updateOne({ userId }, update, { upsert: true });

    // Profile copies of old risk events expire with the flags themselves (12 months).
    await LongitudinalProfile.updateOne(
        { userId },
        { $pull: { riskHistory: { date: { $lt: new Date(now - FLAG_RETENTION_MS) } } } }
    );
};

/**
 * Persists a flag (level ≥ FLAG_MIN_LEVEL), marks the message and refreshes profile risk.
 * @returns {Promise<Object|null>} the flag, or null when below the flag threshold
 */
const recordFlag = async ({ userId, messageId, level, context, signalType, source }) => {
    if (level < FLAG_MIN_LEVEL) return null;

    // The clinical note is sealed with the user's key; Mode B users have no server key,
    // so their flags keep only level, signal type and time (no note).
    const user = await User.findById(userId).select('encryptionMode encryptionKeyEncrypted').lean();
    const note = user?.encryptionMode === 'A' ? vaultFor(user).seal(context) : null;

    const flag = await CrisisFlag.create({ userId, messageId, level, context: note, signalType, source });
    await Promise.all([
        messageId && Message.updateOne({ _id: messageId }, { crisisDetected: true }),
        refreshProfileRisk(userId, flag)
    ]);
    return flag;
};

module.exports = { loadEpisode, recentRisk, recordFlag, refreshProfileRisk };
