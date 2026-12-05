// Weekly reflection for one opted-in Mode A user and one scheduled week
// (ai/reportSchedule.js):
//
//   1. Claim the (user, week) slot — the unique index lets concurrent jobs write once
//   2. Read that week's messages, recent chapters and profile (opened with the vault)
//   3. Write the letter in Dr. Aria's voice, plus a 2–3 sentence summary for next session
//   4. Seal both with the user's key and mark the reflection ready
//   5. Email a notice with a link to read it in the app — never the letter itself
//
// A week without conversation is recorded as "empty": nothing written, nothing sent.
// If generation fails the claim is released, so the next hourly run retries.

const User                = require('../models/User');
const Message             = require('../models/Message');
const ChapterSummary      = require('../models/ChapterSummary');
const LongitudinalProfile = require('../models/LongitudinalProfile');
const WeeklyReport        = require('../models/WeeklyReport');

const { runCompression }        = require('./groq');
const { reportWindow }          = require('./reportSchedule');
const { sendmail }              = require('../utils/mailsender');
const { buildReportNoticeEmail } = require('../utils/reportEmailTemplate');
const { vaultFor, openProfile } = require('../utils/vault');
const { appUrl }                = require('../config/env');
const { selectHelplines, formatHelpline, emergencyNumber } = require('./safety/helplines');

const DUPLICATE_KEY = 11000;
const MIN_LETTER_CHARS = 100;

const summaryPrompt = (letter) =>
    `In 2-3 sentences, summarise the most important themes of this person's week, based on this letter. Be concise. Do not include personally identifying details. Only produce the 2-3 sentences.

Letter:
${letter}`;


/**
 * @param {string|ObjectId} userId
 * @param {{ weekOf: Date, from: Date, to: Date }} [window] — defaults to the latest scheduled week
 * @returns {Promise<'ready'|'empty'|'exists'|'ineligible'>} throws if generation fails
 */
const generateWeeklyReport = async (userId, window = reportWindow()) => {
    const user = await User.findById(userId)
        .select('name preferredName email reportOptIn encryptionMode encryptionKeyEncrypted')
        .lean();
    if (!user?.reportOptIn || user.encryptionMode !== 'A') return 'ineligible';

    let claim;
    try {
        claim = await WeeklyReport.create({ userId, weekOf: window.weekOf });
    } catch (err) {
        if (err?.code === DUPLICATE_KEY) return 'exists';
        throw err;
    }

    try {
        const vault = vaultFor(user);
        const [messages, chapters, profile] = await Promise.all([
            Message.find({ userId, createdAt: { $gte: window.from, $lt: window.to } }).sort({ createdAt: 1 }).lean(),
            ChapterSummary.find({ userId }).sort({ chapterNumber: -1 }).limit(2).lean(),
            LongitudinalProfile.findOne({ userId }).lean()
        ]);

        if (messages.length === 0) {
            await WeeklyReport.updateOne({ _id: claim._id }, { status: 'empty' });
            return 'empty';
        }

        const letter = await runCompression(buildReportPrompt(
            user,
            messages.map(msg => ({ ...msg, content: vault.open(msg.content) })),
            chapters.map(ch => ({ ...ch, summary: vault.open(ch.summary) })),
            openProfile(vault, profile),
            window.weekOf
        ));
        if (!letter || letter.length < MIN_LETTER_CHARS) throw new Error('the letter came back empty or too short');

        const contextSummary = await runCompression(summaryPrompt(letter));

        await WeeklyReport.updateOne({ _id: claim._id }, {
            status:         'ready',
            reportContent:  vault.seal(letter.trim()),
            contextSummary: vault.seal(contextSummary?.trim() || null)
        });
    } catch (err) {
        await WeeklyReport.deleteOne({ _id: claim._id }).catch(() => {});
        throw err;
    }

    await sendNotice(user, claim);
    return 'ready';
};


// The notice carries no reflection content: mental-health text stays out of inboxes.
const sendNotice = async (user, report) => {
    if (!user.email) return;
    try {
        const { subject, html } = buildReportNoticeEmail({
            name:   user.preferredName || user.name,
            weekOf: report.weekOf,
            link:            `${appUrl()}/dashboard`,
            supportLine:     formatHelpline(selectHelplines({ only24x7: true })[0]),
            emergencyNumber: emergencyNumber()
        });
        const sent = await sendmail(user.email, subject, html);
        await WeeklyReport.updateOne({ _id: report._id }, { emailSent: true, emailedAt: new Date(), resendMessageId: sent?.id || null });
    } catch (err) {
        console.error(`[WeeklyReporter] Notice email failed for user ${user._id}:`, err.message);
    }
};


// ── Report prompt builder ──────────────────────────────────────────────────────

const buildReportPrompt = (user, messages, chapters, profile, weekOf) => {
    const userName    = user.preferredName || user.name || 'the person';
    const weekLabel   = formatWeekLabel(weekOf);

    const transcript = messages
        .map(m => `[${m.role === 'aria' ? 'Dr. Aria' : 'You'}]: ${m.content}`)
        .join('\n\n');

    const profileSection = profile ? `
Known about this person:
- Recurring themes: ${profile.recurringThemes?.join(', ') || 'not yet established'}
- What works: ${profile.whatWorks || 'not yet established'}
- Communication style: ${profile.communicationStyle || 'not yet established'}
- Progress markers: ${profile.progressMarkers?.join(' | ') || 'none yet'}
- Current risk level: ${profile.currentRiskLevel || 'none'}` : '';

    const chapterSection = chapters.length > 0
        ? `\nPrevious context:\n${chapters.map(c => c.summary).join('\n\n')}`
        : '';

    return `You are Dr. Aria, writing a weekly reflection for ${userName} about their past week (${weekLabel}).

Write in Dr. Aria's voice — warm, thoughtful, and personal. This is a letter to ${userName}, not a clinical report about them.

Structure your letter in 4 parts:
1. A warm opening (1-2 sentences acknowledging the week and the person's presence in it)
2. What you noticed this week — the themes, the feelings, the shifts (3-4 sentences, specific, personal)
3. Something that stood out — a moment of courage, insight, or honest difficulty worth naming (2-3 sentences)
4. A gentle closing — what you're carrying forward into next week with them (1-2 sentences)

Tone: Warm. Honest. Human. Like a letter from someone who genuinely knows them.
Length: 200-300 words total.
Format: Flowing prose only. No headers. No bullet points. No clinical jargon.

Do NOT start with "Dear" — begin with their name or a direct opening line.
${profileSection}
${chapterSection}

THIS WEEK'S CONVERSATIONS:
${transcript}

Write the weekly reflection letter now:`;
};


// ── Helpers ────────────────────────────────────────────────────────────────────

const formatWeekLabel = (weekStart) => {
    return weekStart.toLocaleDateString('en-IN', {
        day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
    });
};


module.exports = { generateWeeklyReport };
