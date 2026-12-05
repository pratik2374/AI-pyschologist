// AES-256-GCM Encryption Utility
//
// Two-layer design:
//   Layer 1 — Master key (in .env): encrypts each user's personal key
//   Layer 2 — Per-user key (in DB, encrypted): encrypts all user content
//
// This means:
//   - Rotating the master key only requires re-encrypting the per-user keys
//   - A DB breach exposes only encrypted blobs — no master key in DB
//   - Each user's data is isolated — one key per user
//
// Ciphertext format: "v1:hex_iv:hex_authTag:hex_ciphertext". Optional additional
// authenticated data (AAD) binds a ciphertext to its context (utils/vault.js uses the
// owner's id), so it cannot be moved to another record unnoticed.
// Legacy "hex_iv:hex_authTag:hex_ciphertext" values (no version, no AAD) still decrypt.
//
// Usage:
//   const { encrypt, decrypt, generateUserKey, encryptUserKey, decryptUserKey } = require('./encryption');
//
//   const key   = generateUserKey();              // Buffer(32)
//   const stored = encryptUserKey(key);           // store this in User.encryptionKeyEncrypted
//   const back  = decryptUserKey(stored);         // recover Buffer(32)
//   const cipher = encrypt('hello world', key);   // "iv:tag:data"
//   const plain  = decrypt(cipher, key);          // 'hello world'

const crypto = require('crypto');

const ALGORITHM       = 'aes-256-gcm';
const IV_BYTES        = 12;   // 96-bit IV — GCM standard
const AUTH_TAG_BYTES  = 16;   // 128-bit auth tag — maximum security
const KEY_BYTES       = 32;   // 256-bit key
const VERSION         = 'v1';

const CIPHERTEXT_PATTERN = /^(v1:)?[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]*$/;

/** True if the value has the shape of a ciphertext produced by encrypt(). */
const isCiphertext = (value) => typeof value === 'string' && CIPHERTEXT_PATTERN.test(value);


// ── Core encrypt / decrypt ─────────────────────────────────────────────────────

/**
 * Encrypts a plaintext string with a 32-byte key buffer.
 *
 * @param {string} plaintext
 * @param {Buffer} keyBuffer — 32 bytes
 * @param {string} [aad]     — context the ciphertext is bound to; decrypt needs the same value
 * @returns {string} "v1:hex_iv:hex_authTag:hex_ciphertext"
 */
const encrypt = (plaintext, keyBuffer, aad) => {
    const iv     = crypto.randomBytes(IV_BYTES);
    const cipher = crypto.createCipheriv(ALGORITHM, keyBuffer, iv, {
        authTagLength: AUTH_TAG_BYTES
    });
    if (aad) cipher.setAAD(Buffer.from(aad, 'utf8'));

    const encrypted = Buffer.concat([
        cipher.update(plaintext, 'utf8'),
        cipher.final()
    ]);

    return [
        VERSION,
        iv.toString('hex'),
        cipher.getAuthTag().toString('hex'),
        encrypted.toString('hex')
    ].join(':');
};


/**
 * Decrypts a string produced by encrypt() (or the legacy unversioned format).
 *
 * @param {string} ciphertext
 * @param {Buffer} keyBuffer — 32 bytes
 * @param {string} [aad]     — must match the value used to encrypt (ignored for legacy values)
 * @returns {string} original plaintext
 * @throws if the format is wrong, or the auth tag fails (tampered, wrong key or wrong AAD)
 */
const decrypt = (ciphertext, keyBuffer, aad) => {
    const parts = ciphertext.split(':');
    const versioned = parts.length === 4 && parts[0] === VERSION;
    if (!versioned && parts.length !== 3) {
        throw new Error('Invalid ciphertext format — expected v1:iv:authTag:data');
    }

    const [iv, authTag, data] = (versioned ? parts.slice(1) : parts).map(p => Buffer.from(p, 'hex'));

    const decipher = crypto.createDecipheriv(ALGORITHM, keyBuffer, iv, {
        authTagLength: AUTH_TAG_BYTES
    });
    decipher.setAuthTag(authTag);
    if (versioned && aad) decipher.setAAD(Buffer.from(aad, 'utf8'));

    return Buffer.concat([
        decipher.update(data),
        decipher.final()
    ]).toString('utf8');
};


// ── Key management ─────────────────────────────────────────────────────────────

/**
 * Generates a fresh random 32-byte key for a new user.
 * @returns {Buffer} 32 bytes
 */
const generateUserKey = () => crypto.randomBytes(KEY_BYTES);


/**
 * Returns the master key from ENCRYPTION_MASTER_KEY env var.
 * Throws a clear error on misconfiguration so the server fails fast at startup.
 *
 * @returns {Buffer} 32 bytes
 */
const getMasterKey = () => {
    const hex = process.env.ENCRYPTION_MASTER_KEY;
    if (!hex) {
        throw new Error('ENCRYPTION_MASTER_KEY is not set. Add a 64-character hex string to .env');
    }
    if (hex.length !== 64) {
        throw new Error(`ENCRYPTION_MASTER_KEY must be exactly 64 hex characters (32 bytes). Got ${hex.length} characters.`);
    }
    return Buffer.from(hex, 'hex');
};


/**
 * Encrypts a user's 32-byte key with the master key for storage in MongoDB.
 * The key is stored as its hex representation so it's a clean string.
 *
 * @param {Buffer} userKeyBuffer — 32 bytes
 * @returns {string} encrypted ciphertext string — safe to store in DB
 */
const encryptUserKey = (userKeyBuffer) => {
    return encrypt(userKeyBuffer.toString('hex'), getMasterKey());
};


/**
 * Decrypts a user's stored encrypted key back to a 32-byte Buffer.
 *
 * @param {string} encryptedKeyString — from User.encryptionKeyEncrypted
 * @returns {Buffer} 32 bytes
 */
const decryptUserKey = (encryptedKeyString) => {
    const keyHex = decrypt(encryptedKeyString, getMasterKey());
    return Buffer.from(keyHex, 'hex');
};


/**
 * Checks whether the master key is configured in the environment.
 * Used to gracefully degrade to plaintext in development if key not set.
 *
 * @returns {boolean}
 */
const isMasterKeyConfigured = () => {
    const hex = process.env.ENCRYPTION_MASTER_KEY;
    return !!(hex && hex.length === 64);
};


module.exports = {
    encrypt,
    decrypt,
    isCiphertext,
    generateUserKey,
    encryptUserKey,
    decryptUserKey,
    isMasterKeyConfigured
};
