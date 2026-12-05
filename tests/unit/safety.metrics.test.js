const test   = require('node:test');
const assert = require('node:assert/strict');
const { monthKey } = require('../../ai/safety/metrics');

test('metrics bucket by UTC month', () => {
    assert.equal(monthKey(new Date(Date.UTC(2026, 11, 31, 23, 59))), '2026-12');
    assert.equal(monthKey(new Date(Date.UTC(2027, 0, 1, 0, 0))), '2027-01');
});
