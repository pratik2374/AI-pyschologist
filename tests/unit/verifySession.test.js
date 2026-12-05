const test   = require('node:test');
const assert = require('node:assert/strict');
const jwt    = require('jsonwebtoken');

process.env.SECRET_KEY = 'unit-test-secret';

const User = require('../../models/User');
const { verifySession } = require('../../middlewares/auth');

const stubUser = (doc) => {
    User.findById = () => ({ select: () => ({ lean: async () => doc }) });
};

const tokenIssuedAt = (iatSec) =>
    jwt.sign({ userid: 'u1', role: 'Visitor', iat: iatSec }, process.env.SECRET_KEY, { expiresIn: '7d' });

const nowSec = Math.floor(Date.now() / 1000);

test('accepts a valid token when the password was never changed', async () => {
    stubUser({ passwordChangedAt: null });
    assert.equal((await verifySession(tokenIssuedAt(nowSec))).userid, 'u1');
});

test('rejects a token issued before the password change', async () => {
    stubUser({ passwordChangedAt: new Date((nowSec - 60) * 1000) });
    assert.equal(await verifySession(tokenIssuedAt(nowSec - 120)), null);
});

test('accepts a token issued in the same second as the change (login right after reset)', async () => {
    stubUser({ passwordChangedAt: new Date(nowSec * 1000 + 900) });
    assert.ok(await verifySession(tokenIssuedAt(nowSec)));
});

test('rejects a token for a deleted account', async () => {
    stubUser(null);
    assert.equal(await verifySession(tokenIssuedAt(nowSec)), null);
});

test('rejects a tampered or missing token without a DB lookup', async () => {
    User.findById = () => { throw new Error('should not query'); };
    assert.equal(await verifySession('not-a-jwt'), null);
    assert.equal(await verifySession(undefined), null);
});
