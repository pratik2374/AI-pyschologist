const test   = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');

process.env.ENCRYPTION_MASTER_KEY = crypto.randomBytes(32).toString('hex');

const { encrypt, decrypt, encryptUserKey, generateUserKey, isCiphertext } = require('../../utils/encryption');
const { vaultFor, sealProfile, openProfile, sealObservation, openObservation } = require('../../utils/vault');

const newUser = (id) => ({ _id: id, encryptionKeyEncrypted: encryptUserKey(generateUserKey()) });

test('seal/open round-trips and produces versioned ciphertext', () => {
    const vault = vaultFor(newUser('u1'));
    const sealed = vault.seal('I feel stuck at work');
    assert.ok(sealed.startsWith('v1:') && isCiphertext(sealed));
    assert.equal(vault.open(sealed), 'I feel stuck at work');
});

test('a ciphertext cannot be opened as another user, even with the same key', () => {
    const owner = newUser('owner');
    const sealed = vaultFor(owner).seal('secret');
    const impostor = { ...owner, _id: 'someone-else' };
    assert.throws(() => vaultFor(impostor).open(sealed));
});

test('tampered ciphertext fails loudly instead of returning garbage', () => {
    const vault = vaultFor(newUser('u2'));
    const sealed = vault.seal('hello');
    const tampered = sealed.slice(0, -2) + (sealed.endsWith('00') ? '11' : '00');
    assert.throws(() => vault.open(tampered));
});

test('legacy values still open: unversioned ciphertext and pre-encryption plaintext', () => {
    const key = generateUserKey();
    const user = { _id: 'u3', encryptionKeyEncrypted: encryptUserKey(key) };
    const legacy = encrypt('old message', key).split(':').slice(1).join(':'); // strip "v1:", no AAD
    assert.equal(vaultFor(user).open(legacy), 'old message');
    assert.equal(vaultFor(user).open('plain old note'), 'plain old note');
    assert.equal(vaultFor(user).open(null), null);
});

test('encrypt/decrypt with AAD requires the same AAD', () => {
    const key = generateUserKey();
    const sealed = encrypt('x', key, 'ctx-a');
    assert.equal(decrypt(sealed, key, 'ctx-a'), 'x');
    assert.throws(() => decrypt(sealed, key, 'ctx-b'));
});

test('profile sealing covers every sensitive field and leaves the rest', () => {
    const vault = vaultFor(newUser('u4'));
    const profile = {
        recurringThemes: ['exam pressure'], progressMarkers: ['named the fear'],
        whatWorks: 'gentle questions', whatDoesntWork: 'advice too early',
        attachmentStyle: 'anxious-preoccupied', communicationStyle: 'uses humour',
        episodicMemory: [{ summary: 'first disclosure', significance: 'breakthrough' }],
        riskHistory: [{ level: 3, context: 'active ideation' }],
        currentRiskLevel: 'high', synthesisCount: 2
    };
    const sealed = sealProfile(vault, profile);
    for (const value of [sealed.recurringThemes[0], sealed.progressMarkers[0], sealed.whatWorks, sealed.whatDoesntWork,
                         sealed.attachmentStyle, sealed.communicationStyle, sealed.episodicMemory[0].summary,
                         sealed.riskHistory[0].context]) {
        assert.ok(isCiphertext(value), value);
    }
    assert.equal(sealed.currentRiskLevel, 'high');
    assert.equal(sealed.episodicMemory[0].significance, 'breakthrough');
    assert.equal(sealed.riskHistory[0].level, 3);
    assert.deepEqual(openProfile(vault, sealed), profile);
});

test('partial updates stay partial (no undefined fields are introduced)', () => {
    const vault = vaultFor(newUser('u5'));
    const update = sealProfile(vault, { whatWorks: 'x', synthesisCount: 3 });
    assert.deepEqual(Object.keys(update).sort(), ['synthesisCount', 'whatWorks']);
});

test('observation sealing covers themes, ideation flags and notes', () => {
    const vault = vaultFor(newUser('u6'));
    const observation = { themes: ['grief'], ideationFlags: ['passive'], breakthroughNote: 'cried', emotionalState: 3 };
    const sealed = sealObservation(vault, observation);
    assert.ok(isCiphertext(sealed.themes[0]) && isCiphertext(sealed.ideationFlags[0]) && isCiphertext(sealed.breakthroughNote));
    assert.equal(sealed.emotionalState, 3);
    assert.deepEqual(openObservation(vault, sealed), observation);
});

test('a user without a key is refused in production', () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
        assert.throws(() => vaultFor({ _id: 'u7', encryptionKeyEncrypted: null }), /no encryption key/);
    } finally {
        process.env.NODE_ENV = previous;
    }
});
