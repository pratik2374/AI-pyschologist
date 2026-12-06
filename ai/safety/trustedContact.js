// "Let them know" — notifies a user's trusted contact, only on the user's own tap
// during an active imminent-risk (level 4) episode, only if they consented when saving
// the contact, and at most once per 24 h. Never automatic: Dr. Aria has no human
// reviewer to make that call (docs/research/crisis-response.md §3.9).
//
// Mode A: the contact and consent are stored (sealed) on the server.
// Mode B: they live on the device; the tap sends the contact for this one email and the
// server never stores it.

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

/** Mode B: the contact the device sends with the tap, sanitised; null if unusable. */
const fromDevice = (deviceContact) => {
    const email = typeof deviceContact?.email === 'string' ? deviceContact.email.trim() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
    const name = typeof deviceContact.name === 'string' ? deviceContact.name.trim().slice(0, 80) : '';
    return { email, name: name || null };
};

/**
 * @param {string} userId
 * @param {{ deviceContact?: {name?: string, email: string}, deviceConsent?: boolean, now?: number }} [options]
 *   deviceContact / deviceConsent — Mode B only, sent with the user's tap
 * @returns {Promise<'sent'|'already_notified'|'no_active_crisis'|'no_consent'|'no_email'>}
 */
const notifyTrustedContact = async (userId, { deviceContact, deviceConsent = false, now = Date.now() } = {}) => {
    const [flag, notifiedRecently, user] = await Promise.all([
        CrisisFlag.findOne({ userId, level: 4, createdAt: { $gte: new Date(now - EPISODE_WINDOW_MS) } })
            .sort({ createdAt: -1 }).select('_id').lean(),
        CrisisFlag.exists({ userId, emergencyContactNotifiedAt: { $gte: new Date(now - DAY_MS) } }),
        User.findById(userId)
            .select('name preferredName encryptionMode encryptionKeyEncrypted emergencyContactEncrypted emergencyContactConsentAt').lean()
    ]);

    if (!flag) return 'no_active_crisis';
    if (notifiedRecently) return 'already_notified';

    const isPrivate = user?.encryptionMode === 'B';
    if (!(isPrivate ? deviceConsent === true : Boolean(user?.emergencyContactConsentAt))) return 'no_consent';

    const contact = isPrivate ? fromDevice(deviceContact) : readEmergencyContact(user);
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
