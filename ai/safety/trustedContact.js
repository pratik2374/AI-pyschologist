// "Let them know" — notifies a user's trusted contact, only on the user's own tap
// during an active imminent-risk (level 4) episode, only if they consented when saving
// the contact, and at most once per 24 h. Never automatic: Dr. Aria has no human
// reviewer to make that call (docs/research/crisis-response.md §3.9).

const CrisisFlag = require('../../models/CrisisFlag');
const User       = require('../../models/User');
const { readEmergencyContact } = require('../../utils/emergencyContact');
const { trustedContactEmail }  = require('../../utils/trustedContactEmail');
const { sendmail }             = require('../../utils/mailsender');
const { selectHelplines, emergencyNumber } = require('./helplines');
const { EPISODE_WINDOW_MS }    = require('./policy');

const DAY_MS = 24 * 60 * 60 * 1000;

/** Contact details safe to show the user in the safety banner, or null. */
const trustedContactSummary = (user) => {
    if (user?.encryptionMode !== 'A' || !user.emergencyContactConsentAt) return null;
    const contact = readEmergencyContact(user);
    if (!contact?.name && !contact?.phone) return null;
    return { name: contact.name, phone: contact.phone, canEmail: Boolean(contact.email) };
};

/**
 * @returns {Promise<'sent'|'already_notified'|'no_active_crisis'|'unavailable'|'no_consent'|'no_email'>}
 */
const notifyTrustedContact = async (userId, now = Date.now()) => {
    const [flag, notifiedRecently, user] = await Promise.all([
        CrisisFlag.findOne({ userId, level: 4, createdAt: { $gte: new Date(now - EPISODE_WINDOW_MS) } })
            .sort({ createdAt: -1 }).select('_id').lean(),
        CrisisFlag.exists({ userId, emergencyContactNotifiedAt: { $gte: new Date(now - DAY_MS) } }),
        User.findById(userId)
            .select('name preferredName encryptionMode encryptionKeyEncrypted emergencyContactEncrypted emergencyContactConsentAt').lean()
    ]);

    if (!flag) return 'no_active_crisis';
    if (notifiedRecently) return 'already_notified';
    if (user?.encryptionMode !== 'A') return 'unavailable';
    if (!user.emergencyContactConsentAt) return 'no_consent';

    const contact = readEmergencyContact(user);
    if (!contact?.email) return 'no_email';

    // Claim atomically so a double tap cannot send twice.
    const claimed = await CrisisFlag.findOneAndUpdate(
        { _id: flag._id, emergencyContactNotified: false },
        { $set: { emergencyContactNotified: true, emergencyContactNotifiedAt: new Date(now) } }
    );
    if (!claimed) return 'already_notified';

    const { subject, html } = trustedContactEmail({
        userName:        user.preferredName || user.name,
        contactName:     contact.name,
        helplines:       selectHelplines({ only24x7: true }),
        emergencyNumber: emergencyNumber()
    });

    try {
        await sendmail(contact.email, subject, html);
    } catch (err) {
        await CrisisFlag.updateOne(
            { _id: flag._id },
            { $set: { emergencyContactNotified: false, emergencyContactNotifiedAt: null } }
        );
        throw err;
    }
    return 'sent';
};

module.exports = { notifyTrustedContact, trustedContactSummary };
