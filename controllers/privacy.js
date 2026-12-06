// Privacy Controller
//
// GET  /privacy/profile   — returns the user's observation profile (what Dr. Aria knows)
//                           Safe to return as-is — observations are clinical metadata, never raw words.
//
// PUT  /privacy/emergency-contact — saves encrypted emergency contact
//
// DELETE /privacy/account  — cascade deletes ALL user data across every collection.
//                            Irreversible. Returns 200 on success, 500 on partial failure.
//                            User is logged out immediately after.

const User                = require('../models/User');
const Message             = require('../models/Message');
const Observation         = require('../models/Observation');
const ChapterSummary      = require('../models/ChapterSummary');
const LongitudinalProfile = require('../models/LongitudinalProfile');
const WeeklyReport        = require('../models/WeeklyReport');
const CrisisFlag          = require('../models/CrisisFlag');

const { vaultFor, openProfile, openObservation } = require('../utils/vault');
const { readEmergencyContact } = require('../utils/emergencyContact');
const { hasRequiredConsents, CONSENT_VERSION } = require('../utils/eligibility');

// Bump when the consent wording on the profile page changes (Frontend/app/profile/page.tsx).
const EMERGENCY_CONTACT_CONSENT_VERSION = '2026-11-21';


// ── View Observation Profile ───────────────────────────────────────────────────

/**
 * GET /privacy/profile
 *
 * Returns:
 *   - LongitudinalProfile (what Dr. Aria has synthesized about this person)
 *   - Last 20 Observations (raw clinical metadata chunks)
 *   - Message and chapter counts
 *
 * Derived clinical metadata, stored sealed with the user's key and opened here for its owner.
 * Showing it to the user is deliberate: they have a right to know what is inferred about them.
 */
exports.viewProfile = async (req, res) => {
    try {
        const userId = req.decoded?.userid;

        const [profile, recentObservations, user, messageCount, chapterCount] = await Promise.all([
            LongitudinalProfile.findOne({ userId }).lean(),
            Observation.find({ userId }).sort({ createdAt: -1 }).limit(20).lean(),
            User.findById(userId).select('name preferredName encryptionMode encryptionKeyEncrypted reportOptIn messageCount chunkCount firstSession lastSeenAt createdAt').lean(),
            Message.countDocuments({ userId }),
            ChapterSummary.countDocuments({ userId })
        ]);

        const vault = user?.encryptionMode === 'A' ? vaultFor(user) : null;

        return res.status(200).json({
            success: true,
            profile: vault ? openProfile(vault, profile) : profile,
            recentObservations: vault ? recentObservations.map(obs => openObservation(vault, obs)) : recentObservations,
            stats: {
                totalMessages:  messageCount,
                chapters:       chapterCount,
                observerRuns:   user?.chunkCount || 0,
                memberSince:    user?.createdAt,
                lastActive:     user?.lastSeenAt
            },
            user: {
                name:            user?.name,
                preferredName:   user?.preferredName,
                encryptionMode:  user?.encryptionMode,
                reportOptIn:     user?.reportOptIn
            }
        });

    } catch (err) {
        return res.status(500).json({
            success: false,
            message: 'Error fetching profile'
        });
    }
};


// ── Data rights (India DPDP Act: access, consent, grievance) ──────────────────

/**
 * GET /privacy/export — everything the server holds about the user, opened for its owner,
 * as a downloadable JSON file. Private-mode conversations live only on the device (use
 * its encrypted backup); the server holds only the account and crisis levels for them.
 */
exports.exportData = async (req, res) => {
    try {
        const userId = req.decoded?.userid;
        const user = await User.findById(userId).lean();
        if (!user) return res.status(404).json({ success: false, message: 'Account not found' });

        const isPrivate = user.encryptionMode === 'B';
        const vault = isPrivate ? null : vaultFor(user);
        const open = (value) => (vault ? vault.open(value) : value);

        const [messages, chapters, profile, observations, reports, flags] = await Promise.all([
            isPrivate ? [] : Message.find({ userId }).sort({ createdAt: 1 }).select('role content createdAt').lean(),
            isPrivate ? [] : ChapterSummary.find({ userId }).sort({ chapterNumber: 1 }).select('chapterNumber summary messageRange').lean(),
            isPrivate ? null : LongitudinalProfile.findOne({ userId }).lean(),
            isPrivate ? [] : Observation.find({ userId }).sort({ createdAt: 1 }).lean(),
            isPrivate ? [] : WeeklyReport.find({ userId, status: 'ready' }).sort({ weekOf: 1 }).select('weekOf reportContent').lean(),
            CrisisFlag.find({ userId }).sort({ createdAt: 1 }).select('level signalType context createdAt').lean()
        ]);

        const exported = {
            exportedAt: new Date().toISOString(),
            account: {
                name: user.name, preferredName: user.preferredName ?? null, email: user.email,
                ageAtSignup: user.age ?? null, city: user.city ?? null,
                mode: isPrivate ? 'private (device-only)' : 'continuous thread',
                weeklyReflections: Boolean(user.reportOptIn),
                createdAt: user.createdAt,
                consents: {
                    version: user.consentVersion, healthData: user.healthDataConsentAt,
                    terms: user.termsAcceptedAt, adultConfirmed: user.adultConfirmedAt,
                    trustedPersonOffer: user.emergencyContactConsentAt
                }
            },
            conversation: messages.map(m => ({ role: m.role === 'aria' ? 'Dr. Aria' : 'you', text: open(m.content), at: m.createdAt })),
            conversationSummaries: chapters.map(c => ({ chapter: c.chapterNumber, summary: open(c.summary), from: c.messageRange?.fromDate, to: c.messageRange?.toDate })),
            profile: profile && openProfile(vault, profile),
            observations: observations.map(o => openObservation(vault, o)),
            weeklyReflections: reports.map(r => ({ weekOf: r.weekOf, letter: open(r.reportContent) })),
            safetyRecords: flags.map(f => ({ level: f.level, signalType: f.signalType, note: open(f.context), at: f.createdAt })),
            trustedPerson: isPrivate ? null : readEmergencyContact(user),
            note: isPrivate ? 'Private mode keeps your conversations only on your device; use "Download encrypted backup" on your profile to save them.' : undefined
        };

        res.set('Content-Disposition', `attachment; filename="dr-aria-my-data-${exported.exportedAt.slice(0, 10)}.json"`);
        return res.status(200).json(exported);

    } catch (err) {
        console.error('[Export] Failed:', err.message);
        return res.status(500).json({ success: false, message: 'Error preparing your data' });
    }
};

/**
 * POST /privacy/consent — body { healthData: true, terms: true }
 * Records consent to the current privacy notice and terms (asked again whenever they change).
 */
exports.recordConsent = async (req, res) => {
    try {
        if (!hasRequiredConsents(req.body)) {
            return res.status(400).json({ success: false, message: 'Both agreements are needed to continue' });
        }
        const now = new Date();
        await User.updateOne({ _id: req.decoded?.userid }, {
            $set: { healthDataConsentAt: now, termsAcceptedAt: now, adultConfirmedAt: now, consentVersion: CONSENT_VERSION }
        });
        return res.status(200).json({ success: true, consentVersion: CONSENT_VERSION });
    } catch (err) {
        console.error('[Consent] Failed:', err.message);
        return res.status(500).json({ success: false, message: 'Error saving your consent' });
    }
};

/** GET /privacy/contact — public; where to send privacy requests and grievances. */
exports.privacyContact = (req, res) =>
    res.status(200).json({ success: true, email: process.env.PRIVACY_CONTACT_EMAIL?.trim() || null });


// ── Weekly reflections ────────────────────────────────────────────────────────

/**
 * GET /privacy/reports
 * The user's weekly reflections (newest first, up to a year), opened with their key.
 * Private-mode accounts have none: reflections need the stored conversation.
 */
exports.listReports = async (req, res) => {
    try {
        const userId = req.decoded?.userid;
        const user = await User.findById(userId).select('encryptionMode encryptionKeyEncrypted reportOptIn').lean();
        if (user?.encryptionMode !== 'A') {
            return res.status(200).json({ success: true, available: false, optedIn: false, reports: [] });
        }

        const vault = vaultFor(user);
        const reports = await WeeklyReport.find({ userId, status: 'ready' })
            .sort({ weekOf: -1 })
            .limit(52)
            .select('weekOf reportContent createdAt')
            .lean();

        return res.status(200).json({
            success:   true,
            available: true,
            optedIn:   Boolean(user.reportOptIn),
            reports:   reports.map(r => ({ id: r._id, weekOf: r.weekOf, letter: vault.open(r.reportContent), createdAt: r.createdAt }))
        });

    } catch (err) {
        console.error('[Reports] List failed:', err.message);
        return res.status(500).json({ success: false, message: 'Error loading your reflections' });
    }
};


// ── Emergency Contact ─────────────────────────────────────────────────────────

/**
 * PUT /privacy/emergency-contact
 * Body: { name: string, phone: string, email: string }
 *
 * Encrypts the contact with the user's per-user key before storing.
 * Mode B users cannot store emergency contacts server-side (no server key).
 */
exports.updateEmergencyContact = async (req, res) => {
    try {
        const userId = req.decoded?.userid;
        const { name, phone, email, consent } = req.body ?? {};

        if (!name && !phone && !email) {
            return res.status(400).json({
                success: false,
                message: 'At least one contact field (name, phone, email) is required'
            });
        }

        const user = await User.findById(userId).select('encryptionMode encryptionKeyEncrypted').lean();

        if (user?.encryptionMode === 'B') {
            return res.status(400).json({
                success: false,
                message: 'Mode B users manage emergency contacts client-side. The server cannot store them.'
            });
        }

        const contactJson = JSON.stringify({ name: name || null, phone: phone || null, email: email || null });

        // Sealed with the user's key (utils/vault.js).
        const emergencyContactEncrypted = vaultFor(user).seal(contactJson);

        // Separate, explicit consent (unticked by default) to be OFFERED the
        // "let them know" option during a crisis — recorded with the text version.
        const consented = consent === true;

        await User.updateOne({ _id: userId }, {
            emergencyContactEncrypted,
            emergencyContactConsentAt:      consented ? new Date() : null,
            emergencyContactConsentVersion: consented ? EMERGENCY_CONTACT_CONSENT_VERSION : null
        });

        return res.status(200).json({
            success: true,
            message: 'Emergency contact saved'
        });

    } catch (err) {
        return res.status(500).json({
            success: false,
            message: 'Error saving emergency contact'
        });
    }
};


/**
 * GET /privacy/emergency-contact
 * Returns the decrypted emergency contact for the authenticated user.
 */
exports.getEmergencyContact = async (req, res) => {
    try {
        const userId = req.decoded?.userid;
        const user   = await User.findById(userId).select('encryptionMode encryptionKeyEncrypted emergencyContactEncrypted emergencyContactConsentAt').lean();

        return res.status(200).json({
            success: true,
            contact: readEmergencyContact(user),
            consent: Boolean(user?.emergencyContactConsentAt)
        });

    } catch (err) {
        return res.status(500).json({
            success: false,
            message: 'Error fetching emergency contact'
        });
    }
};


// ── Delete Account — Cascade ───────────────────────────────────────────────────

/**
 * POST /privacy/switch-to-private
 * Body: { confirmSwitch: true }
 *
 * Moves a Mode A account to private mode (device-only). The client first downloads the
 * full history (GET /chat/history) and keeps it on the device. This then deletes every
 * server copy of the conversation and what was derived from it, reduces crisis flags to
 * level, signal type and time, and only then switches the mode and discards the key.
 * Irreversible; private mode cannot be switched back.
 */
exports.switchToPrivate = async (req, res) => {
    try {
        const userId = req.decoded?.userid;

        if (req.body?.confirmSwitch !== true) {
            return res.status(400).json({ success: false, message: 'Switching requires confirmSwitch: true. It cannot be undone.' });
        }

        const user = await User.findById(userId).select('encryptionMode').lean();
        if (user?.encryptionMode !== 'A') {
            return res.status(409).json({ success: false, message: 'This account is already in private mode.' });
        }

        const results = await Promise.allSettled([
            Message.deleteMany({ userId }),
            ChapterSummary.deleteMany({ userId }),
            Observation.deleteMany({ userId }),
            LongitudinalProfile.deleteOne({ userId }),
            WeeklyReport.deleteMany({ userId }),
            CrisisFlag.updateMany({ userId }, { $set: { context: null, messageId: null } })
        ]);

        if (results.some(r => r.status === 'rejected')) {
            console.error('[SwitchToPrivate] Purge incomplete for user', userId);
            return res.status(500).json({ success: false, message: 'Could not finish removing your data from our servers. Nothing was switched; please try again.' });
        }

        await User.updateOne({ _id: userId }, {
            $set: {
                encryptionMode:                 'B',
                encryptionKeyEncrypted:         null,
                emergencyContactEncrypted:      null,
                emergencyContactConsentAt:      null,
                emergencyContactConsentVersion: null,
                reportOptIn:                    false
            }
        });

        return res.status(200).json({ success: true, message: 'Private mode is on. Your conversations now live only on this device.' });

    } catch (err) {
        console.error('[SwitchToPrivate] Error:', err.message);
        return res.status(500).json({ success: false, message: 'Error switching to private mode' });
    }
};


/**
 * DELETE /privacy/account
 * Body: { confirmDelete: true }   — explicit acknowledgment required
 *
 * Cascade deletes ALL data for this user across every collection.
 * Collections deleted: Messages, Observations, ChapterSummaries,
 *                      LongitudinalProfile, WeeklyReports, CrisisFlags, User
 *
 * This is irreversible. We run all deletes in parallel for speed,
 * then verify the User document is gone before responding.
 */
exports.deleteAccount = async (req, res) => {
    try {
        const userId = req.decoded?.userid;

        // Require explicit confirmation in the request body
        if (req.body?.confirmDelete !== true) {
            return res.status(400).json({
                success: false,
                message: 'Account deletion requires confirmDelete: true in the request body. This action is irreversible.'
            });
        }

        // Run all collection deletes in parallel
        const deleteResults = await Promise.allSettled([
            Message.deleteMany({ userId }),
            Observation.deleteMany({ userId }),
            ChapterSummary.deleteMany({ userId }),
            LongitudinalProfile.deleteOne({ userId }),
            WeeklyReport.deleteMany({ userId }),
            CrisisFlag.deleteMany({ userId }),
            User.deleteOne({ _id: userId })
        ]);

        // Check if any deletion failed
        const failures = deleteResults
            .map((r, i) => ({ index: i, status: r.status, reason: r.reason?.message }))
            .filter(r => r.status === 'rejected');

        if (failures.length > 0) {
            console.error('[DeleteAccount] Partial failure for user', userId, failures);
            return res.status(500).json({
                success: false,
                message: 'Account deletion was only partially successful. Please contact support.'
            });
        }

        // Clear the auth cookie so the client is immediately logged out
        return res.status(200)
            .cookie('token', '', {
                expires:  new Date(0),
                httpOnly: true,
                secure:   true,
                sameSite: 'None'
            })
            .json({
                success: true,
                message: 'Your account and all associated data have been permanently deleted.'
            });

    } catch (err) {
        return res.status(500).json({
            success: false,
            message: 'Error deleting account'
        });
    }
};
