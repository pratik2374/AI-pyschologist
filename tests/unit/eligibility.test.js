const test   = require('node:test');
const assert = require('node:assert/strict');
const { ageOn, hasRequiredConsents, MIN_AGE } = require('../../utils/eligibility');

const on = new Date(Date.UTC(2026, 11, 5)); // 2026-12-05

test('age turns over exactly on the birthday', () => {
    assert.equal(ageOn('2008-12-05', on), 18);
    assert.equal(ageOn('2008-12-06', on), 17);
    assert.equal(ageOn('2008-12-04', on), 18);
    assert.equal(ageOn('1990-01-01', on), 36);
});

test('leap-day birthdays are handled', () => {
    assert.equal(ageOn('2008-02-29', new Date(Date.UTC(2026, 1, 28))), 17);
    assert.equal(ageOn('2008-02-29', new Date(Date.UTC(2026, 2, 1))), 18);
});

test('malformed, impossible and future dates are rejected', () => {
    for (const bad of ['', null, undefined, 1990, '1990-13-01', '1990-02-30', '05/12/1990', '2030-01-01']) {
        assert.equal(ageOn(bad, on), null, String(bad));
    }
});

test('the minimum age is 18', () => assert.equal(MIN_AGE, 18));

test('both consents must be explicitly true', () => {
    assert.equal(hasRequiredConsents({ healthData: true, terms: true }), true);
    assert.equal(hasRequiredConsents({ healthData: true, terms: 'yes' }), false);
    assert.equal(hasRequiredConsents({ healthData: true }), false);
    assert.equal(hasRequiredConsents(undefined), false);
});
