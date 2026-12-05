// Context Builder — assembles everything Dr. Aria needs before each response.
//
// Runs parallel DB queries to fetch:
//   - User document (lastSeenAt, firstSession, preferredName, encryptionMode)
//   - LongitudinalProfile (deep memory of this person)
//   - ChapterSummaries (compressed older history)
//   - Recent unarchived Messages (verbatim working window)
//   - Latest WeeklyReport contextSummary
//   - Recent crisis risk (ai/safety/flags) — profile risk and post-crisis check-in
//
// Calculates gap duration, assembles system prompt, formats message history for Groq.
//
// Does NOT include the current user message — the controller appends it.

const User                = require('../models/User');
const LongitudinalProfile = require('../models/LongitudinalProfile');
const ChapterSummary      = require('../models/ChapterSummary');
const Message             = require('../models/Message');
const WeeklyReport        = require('../models/WeeklyReport');

const { buildSystemPrompt }                                   = require('./prompt');
const { gapContextInstruction, postCrisisContextInstruction } = require('./openers');
const { vaultFor, openProfile }                               = require('../utils/vault');
const { WORKING_MEMORY_LIMIT, CHAPTER_LIMIT }                 = require('./memoryConfig');
const { recentRisk }                                          = require('./safety/flags');
const { profileRiskLevel, shouldInjectPostCrisis }            = require('./safety/policy');


// Mode B long-term memory lives on the device; only the most recent summaries, each
// capped, are accepted for this one reply.
const fromDevice = (summaries) => (Array.isArray(summaries) ? summaries : [])
    .filter(summary => typeof summary === 'string' && summary.trim())
    .slice(-CHAPTER_LIMIT)
    .map((summary, i) => ({ chapterNumber: i + 1, summary: summary.slice(0, 2000) }));


/**
 * Builds the full context for a single reply. All DB fetches run in parallel.
 *
 * @param {string|ObjectId} userId
 * @param {{ deviceChapters?: string[] }} [options] — Mode B: chapter summaries kept on the user's device
 * @returns {Object} {
 *   systemPrompt   — complete assembled system prompt
 *   messages       — recent stored messages (Mode A; does NOT include the current one)
 *   user           — User document (lean)
 *   vault          — Mode A: seals/opens this user's content; null for Mode B
 *   gapMs          — milliseconds since last message, null if first ever
 *   isFirstSession — true if user.firstSession === true (no messages yet)
 * }
 */
const buildContext = async (userId, { deviceChapters = [] } = {}) => {

    // ── Parallel DB fetches ──────────────────────────────────────────────────────
    const [
        user,
        profile,
        chapters,
        recentMessages,
        latestReport,
        risk
    ] = await Promise.all([

        // 1. User — for state flags and gap calculation
        User.findById(userId).lean(),

        // 2. Longitudinal profile — Dr. Aria's deep memory of this person
        LongitudinalProfile.findOne({ userId }).lean(),

        // 3. Chapter summaries — compressed older history, most recent CHAPTER_LIMIT
        ChapterSummary
            .find({ userId })
            .sort({ chapterNumber: -1 })
            .limit(CHAPTER_LIMIT)
            .lean()
            .then(chs => chs.reverse()),   // restore chronological order

        // 4. Recent verbatim messages — working context window
        Message
            .find({ userId, isArchived: false })
            .sort({ createdAt: -1 })
            .limit(WORKING_MEMORY_LIMIT)
            .lean()
            .then(msgs => msgs.reverse()),  // restore chronological order

        // 5. Latest weekly reflection — its sealed context summary only
        WeeklyReport
            .findOne({ userId, status: 'ready' })
            .sort({ weekOf: -1 })
            .select('contextSummary')
            .lean(),

        // 6. Recent crisis risk (flags within the risk window), or null
        recentRisk(userId)
    ]);

    // Compression keeps the unarchived count well under this cap; reaching it means
    // compression is failing and the oldest unsummarized messages are being dropped.
    if (user?.encryptionMode === 'A' && recentMessages.length === WORKING_MEMORY_LIMIT) {
        console.warn(`[ContextBuilder] Working memory at cap (${WORKING_MEMORY_LIMIT}) for user ${userId} — check chapter compression`);
    }

    // ── Encryption ───────────────────────────────────────────────────────────────
    // Mode A content is sealed with the user's own key (utils/vault.js); a value that
    // fails to open throws rather than leaking ciphertext into the prompt. Mode B
    // context comes from the client, so nothing of theirs is read here.
    const vault = user?.encryptionMode === 'A' ? vaultFor(user) : null;

    // ── Gap calculation ──────────────────────────────────────────────────────────
    const now   = Date.now();
    const gapMs = user?.lastSeenAt
        ? Math.max(0, now - new Date(user.lastSeenAt).getTime())
        : null;

    // ── Situational instructions ─────────────────────────────────────────────────
    const gapInstruction = gapMs !== null ? gapContextInstruction(gapMs) : null;

    // Only at the start of a new session — within a session the per-turn safety
    // assessment (ai/safety/assess.js) carries the crisis context.
    const crisisInstruction = shouldInjectPostCrisis(gapMs, Boolean(risk))
        ? postCrisisContextInstruction(risk.maxLevel, Math.floor((now - new Date(risk.latestAt).getTime()) / 86400000))
        : null;

    // Profile risk is derived from recent flags so it never goes stale.
    const openedProfile = vault && profile ? openProfile(vault, profile) : profile;
    const profileWithRisk = openedProfile && {
        ...openedProfile,
        currentRiskLevel: profileRiskLevel(risk ? [risk.maxLevel] : [])
    };

    const openedChapters = vault
        ? chapters.map(ch => ({ ...ch, summary: vault.open(ch.summary) }))
        : chapters;

    // ── System prompt assembly ───────────────────────────────────────────────────
    const systemPrompt = buildSystemPrompt({
        profile:           profileWithRisk,
        chapterSummaries:  user?.encryptionMode === 'B' ? fromDevice(deviceChapters) : openedChapters,
        weeklyReport:      vault && latestReport ? vault.open(latestReport.contextSummary) : null,
        gapInstruction,
        crisisInstruction
    });

    // ── Message history ──────────────────────────────────────────────────────────
    // 'aria' → 'assistant' for the API. Does NOT include the current message — the
    // controller appends it.
    const messages = recentMessages.map(msg => ({
        role:    msg.role === 'aria' ? 'assistant' : 'user',
        content: vault ? vault.open(msg.content) : msg.content
    }));

    return {
        systemPrompt,
        messages,
        user,
        vault,   // Mode A: seals the new messages with the same key; null for Mode B
        gapMs,
        isFirstSession: user?.firstSession === true
    };
};


module.exports = { buildContext };
