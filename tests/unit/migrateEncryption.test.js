const test   = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');

process.env.ENCRYPTION_MASTER_KEY = crypto.randomBytes(32).toString('hex');

const { encrypt, encryptUserKey, generateUserKey } = require('../../utils/encryption');
const { vaultFor } = require('../../utils/vault');
const { reseal }   = require('../../scripts/migrate_encryption');

const key  = generateUserKey();
const user = { _id: 'migrate-me', encryptionKeyEncrypted: encryptUserKey(key) };
const vault = vaultFor(user);

test('legacy unversioned ciphertext becomes v1 bound to its owner', () => {
    const legacy = encrypt('old', key).split(':').slice(1).join(':');
    const migrated = reseal(vault, legacy);
    assert.ok(migrated.startsWith('v1:'));
    assert.equal(vault.open(migrated), 'old');
});

test('plaintext stored before encryption covered the field gets sealed', () => {
    const migrated = reseal(vault, 'work anxiety');
    assert.ok(migrated.startsWith('v1:'));
    assert.equal(vault.open(migrated), 'work anxiety');
});

test('v1 values and nulls are left untouched (idempotent)', () => {
    const sealed = vault.seal('already done');
    assert.equal(reseal(vault, sealed), sealed);
    assert.equal(reseal(vault, null), null);
});
