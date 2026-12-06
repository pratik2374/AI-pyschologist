// Per-user protection for sensitive content at rest (Mode A).
//
// Everything that stores or reads a user's sensitive text goes through a vault, so the
// rules live in one place:
//   - values are sealed with the user's own key (AES-256-GCM) and bound to their owner
//     (AAD = user id): a ciphertext copied to another user's record will not open;
//   - failures throw — nothing silently falls back to plaintext;
//   - values written before a field was covered (legacy plaintext) are still readable;
//     scripts/migrate_encryption.js seals them.
//
// Local development without ENCRYPTION_MASTER_KEY gets a pass-through vault; production
// refuses to start without the key (config/env.js) and a keyless user is an error.

const { encrypt, decrypt, decryptUserKey, isCiphertext, isMasterKeyConfigured } = require('./encryption');

const PASS_THROUGH = Object.freeze({ seal: (v) => v, open: (v) => v, encrypted: false });

/**
 * @param {{ _id: *, encryptionKeyEncrypted?: string|null }} user — the owner's User document
 * @returns {{ seal: (v: *) => *, open: (v: *) => *, encrypted: boolean }}
 */
const vaultFor = (user) => {
    if (!user?._id) throw new Error('vault: the owner document (with _id) is required');

    if (!user.encryptionKeyEncrypted || !isMasterKeyConfigured()) {
        if (process.env.NODE_ENV === 'production') throw new Error(`vault: no encryption key for user ${user._id}`);
        return PASS_THROUGH;
    }

    const key = decryptUserKey(user.encryptionKeyEncrypted);
    const aad = `user:${user._id}`;

    return Object.freeze({
        encrypted: true,
        seal: (value) => (value == null ? value : encrypt(String(value), key, aad)),
        open: (value) => (isCiphertext(value) ? decrypt(value, key, aad) : value)
    });
};

// ── Field maps for documents with sensitive text ──────────────────────────────
// Levels, scores, enums and timestamps stay in plaintext so they can be queried.

const mapList = (list, fn) => (Array.isArray(list) ? list.map(fn) : list);

// Only fields present on the input are touched, so partial updates stay partial.
const transformer = ({ text = [], lists = [], nested = {} }) => (doc, fn) => {
    if (!doc) return doc;
    const out = { ...doc };
    for (const field of text)  if (field in out) out[field] = fn(out[field]);
    for (const field of lists) if (field in out) out[field] = mapList(out[field], fn);
    for (const [field, key] of Object.entries(nested)) {
        if (field in out) out[field] = mapList(out[field], item => ({ ...item, [key]: fn(item[key]) }));
    }
    return out;
};

const transformProfile = transformer({
    text:   ['whatWorks', 'whatDoesntWork', 'attachmentStyle', 'communicationStyle'],
    lists:  ['recurringThemes', 'progressMarkers'],
    nested: { episodicMemory: 'summary', riskHistory: 'context' }
});

const transformObservation = transformer({
    text:  ['breakthroughNote'],
    lists: ['themes', 'ideationFlags']
});

/** Opens every sensitive field of a LongitudinalProfile (lean) document. */
const openProfile = (vault, profile) => transformProfile(profile, vault.open);

/** Opens every sensitive field of an Observation (lean) document. */
const openObservation = (vault, observation) => transformObservation(observation, vault.open);

/** Seals the sensitive fields of a profile update or an Observation before writing. */
const sealProfile     = (vault, profile)     => transformProfile(profile, vault.seal);
const sealObservation = (vault, observation) => transformObservation(observation, vault.seal);

module.exports = { vaultFor, openProfile, openObservation, sealProfile, sealObservation };
