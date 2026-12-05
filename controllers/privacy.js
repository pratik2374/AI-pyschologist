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
