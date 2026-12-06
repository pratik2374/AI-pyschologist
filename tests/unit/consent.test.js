const test   = require('node:test');
const assert = require('node:assert/strict');

const User = require('../../models/User');
const { requireCurrentConsent } = require('../../middlewares/consent');
const { CONSENT_VERSION } = require('../../utils/eligibility');

const stubConsent = (consentVersion) => {
    User.findById = () => ({ select: () => ({ lean: async () => (consentVersion === undefined ? null : { consentVersion }) }) });
};

const run = async () => {
    const outcome = { nextCalled: false, status: null, body: null };
    const res = {
        status(code) { outcome.status = code; return this; },
        json(body) { outcome.body = body; return this; }
    };
    await requireCurrentConsent({ decoded: { userid: 'u1' } }, res, () => { outcome.nextCalled = true; });
    return outcome;
};

test('current consent lets the request through', async () => {
    stubConsent(CONSENT_VERSION);
    assert.equal((await run()).nextCalled, true);
});

test('an older consent version, or none at all, asks again', async () => {
    for (const version of ['2026-12-05', null]) {
        stubConsent(version);
        const outcome = await run();
        assert.equal(outcome.nextCalled, false);
        assert.equal(outcome.status, 403);
        assert.equal(outcome.body.code, 'CONSENT_REQUIRED');
    }
});
