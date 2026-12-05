const { decrypt, decryptUserKey, isMasterKeyConfigured } = require('./encryption');

/**
 * Reads a user's saved emergency contact.
 * Expects `encryptionKeyEncrypted` and `emergencyContactEncrypted` on the user document.
 * Dev environments without a master key store the contact as plaintext JSON.
 *
 * @returns {{ name: string|null, phone: string|null, email: string|null } | null}
 */
const readEmergencyContact = (user) => {
    const stored = user?.emergencyContactEncrypted;
    if (!stored) return null;

    try {
        const json = isMasterKeyConfigured() && user.encryptionKeyEncrypted
            ? decrypt(stored, decryptUserKey(user.encryptionKeyEncrypted))
            : stored;
        return JSON.parse(json);
    } catch {
        return null;
    }
};

module.exports = { readEmergencyContact };
