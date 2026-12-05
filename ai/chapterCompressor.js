// Chapter Compressor
// Checked asynchronously after every Mode A turn — never blocks the user.
//
// When unarchived messages exceed COMPRESS_THRESHOLD, the oldest COMPRESS_BATCH are
// summarized into a ChapterSummary and marked archived, so they leave the verbatim
// context window only once their summary exists (see ai/memoryConfig.js).
//
// Mode B users are never compressed: the server holds only their user-side
// ciphertext, so there is nothing meaningful (or permissible) to summarize.

const Message        = require('../models/Message');
const ChapterSummary = require('../models/ChapterSummary');
const User           = require('../models/User');
const { runCompression }  = require('./groq');
const { planCompression } = require('./memoryConfig');
const { decryptUserKey, decrypt, encrypt, isMasterKeyConfigured } = require('../utils/encryption');

const DUPLICATE_KEY = 11000;

// A new turn can arrive while this user's previous compression is still waiting on
// the model. This set skips that redundant run within a process; the unique
// { userId, chapterNumber } index guarantees correctness across instances.
const inFlight = new Set();


/**
 * Compresses the oldest unarchived messages into a chapter if the threshold is
 * exceeded. Safe to call on every turn; never throws.
 *
 * @param {string|ObjectId} userId
 */
const compressIfNeeded = async (userId) => {
    const key = String(userId);
    if (inFlight.has(key)) return;

    inFlight.add(key);
    try {
        await compress(userId);
    } catch (err) {
        // Another instance already wrote this chapter number; its messages are archived.
        if (err?.code !== DUPLICATE_KEY) console.error('[ChapterCompressor] Error:', err.message);
    } finally {
        inFlight.delete(key);
    }
};


const compress = async (userId) => {
    const unarchivedCount = await Message.countDocuments({ userId, isArchived: false });
    const batchSize = planCompression(unarchivedCount);
    if (batchSize === 0) return;

    const user = await User.findById(userId).select('encryptionMode encryptionKeyEncrypted').lean();
    if (!user || user.encryptionMode === 'B') return;

    const userKeyBuffer = user.encryptionKeyEncrypted && isMasterKeyConfigured()
        ? decryptUserKey(user.encryptionKeyEncrypted)
        : null;

    const [toCompress, lastChapter] = await Promise.all([
        Message.find({ userId, isArchived: false }).sort({ createdAt: 1 }).limit(batchSize).lean(),
        ChapterSummary.findOne({ userId }).sort({ chapterNumber: -1 }).select('chapterNumber').lean()
    ]);

    if (userKeyBuffer) {
        for (const msg of toCompress) {
            try { msg.content = decrypt(msg.content, userKeyBuffer); }
            catch { /* pre-encryption plaintext message — use as-is */ }
        }
    }

    const chapterNumber = (lastChapter?.chapterNumber || 0) + 1;
    const summary = await runCompression(buildCompressionPrompt(toCompress, chapterNumber));
    if (!summary || summary.length < 50) return;

    const first = toCompress[0];
    const last  = toCompress[toCompress.length - 1];

    await ChapterSummary.create({
        userId,
        chapterNumber,
        summary: userKeyBuffer ? encrypt(summary, userKeyBuffer) : summary,
        messageRange: {
            fromMessageId: first._id,
            toMessageId:   last._id,
            fromDate:      first.createdAt,
            toDate:        last.createdAt,
            messageCount:  toCompress.length
        },
        keyThemes:       extractKeyThemes(toCompress),
        dominantEmotion: extractDominantEmotion(toCompress),
        hadCrisisEvent:  toCompress.some(m => m.crisisDetected === true)
    });

    // Archive only after the summary is persisted, so no message is ever in neither place.
    await Message.updateMany(
        { _id: { $in: toCompress.map(m => m._id) } },
        { isArchived: true, chapterNumber }
    );
};


// ── Prompt builder ─────────────────────────────────────────────────────────────

/**
 * Builds the compression prompt.
 * Instructs the model to write a third-person clinical narrative summary.
 */
const buildCompressionPrompt = (messages, chapterNumber) => {
    const transcript = messages
        .map(m => `[${m.role === 'aria' ? 'Dr. Aria' : 'User'}]: ${m.content}`)
        .join('\n\n');

    return `You are a clinical psychologist writing a therapy record. Write Chapter ${chapterNumber} of this person's ongoing therapy history.

Below is a block of ${messages.length} messages between a user and Dr. Aria (their AI therapist).

Write a 3rd-person clinical narrative summary in 150–250 words that captures:
- The main themes and concerns this person brought to the conversation
- Their emotional state and how it shifted during this period
- Any significant moments, first disclosures, breakthroughs, or turning points
- What appears to be working therapeutically and what is proving difficult
- Any risk signals if present — note them clearly but clinically

Write in flowing prose — no bullet points, no headers. Clinical but warm language, as if written for a clinical supervisor who needs to understand this person at a glance.

Do NOT copy the user's words directly. Synthesize and interpret.

CONVERSATION:
${transcript}

CHAPTER ${chapterNumber} SUMMARY:`;
};


// ── Metadata helpers ───────────────────────────────────────────────────────────

/**
 * Extracts unique therapy modes used in this block as key themes.
 * Falls back to ['general'] if no therapy mode metadata is present.
 */
const extractKeyThemes = (messages) => {
    const modes = messages
        .filter(m => m.therapyMode && m.therapyMode !== 'none')
        .map(m => m.therapyMode);

    const unique = [...new Set(modes)];
    return unique.length > 0 ? unique : ['general'];
};

/**
 * Infers dominant emotion label from crisis flags.
 * This is deliberately simple — it's just metadata for quick scanning.
 */
const extractDominantEmotion = (messages) => {
    const crisisCount = messages.filter(m => m.crisisDetected).length;
    return crisisCount > 0 ? 'distressed' : 'mixed';
};


module.exports = { compressIfNeeded };
