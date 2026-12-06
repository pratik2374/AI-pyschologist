const { vaultFor } = require('./vault');

/**
 * Reads a user's saved emergency contact (sealed with their key, utils/vault.js).
 * Expects `_id`, `encryptionKeyEncrypted` and `emergencyContactEncrypted` on the user document.
 *
 * @returns {{ name: string|null, phone: string|null, email: string|null } | null}
 */
const readEmergencyContact = (user) => {
    const stored = user?.emergencyContactEncrypted;
    if (!stored) return null;

    try {
        return JSON.parse(vaultFor(user).open(stored));
    } catch (err) {
        console.error('[EmergencyContact] Could not open the stored contact:', err.message);
        return null;
    }
};

module.exports = { readEmergencyContact };
