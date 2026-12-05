const test   = require('node:test');
const assert = require('node:assert/strict');
const { reportWindow } = require('../../ai/reportSchedule');

const utc = (...args) => new Date(Date.UTC(...args));
const iso = (d) => d.toISOString();

test('just before Sunday 02:30 UTC still belongs to the previous week', () => {
    const w = reportWindow(utc(2026, 11, 6, 2, 29));          // Sun 6 Dec 2026, 02:29
    assert.equal(iso(w.weekOf), '2026-11-29T00:00:00.000Z');
    assert.equal(iso(w.to), '2026-11-29T02:30:00.000Z');
});

test('from Sunday 02:30 UTC (08:00 IST) the new week is due', () => {
    const w = reportWindow(utc(2026, 11, 6, 2, 30));
    assert.equal(iso(w.weekOf), '2026-12-06T00:00:00.000Z');
    assert.equal(iso(w.from), '2026-11-29T02:30:00.000Z');
    assert.equal(iso(w.to), '2026-12-06T02:30:00.000Z');
});

test('a catch-up run mid-week covers the same fixed window', () => {
    assert.deepEqual(reportWindow(utc(2026, 11, 9, 15, 0)), reportWindow(utc(2026, 11, 6, 2, 30)));
});

test('windows span exactly seven days', () => {
    const w = reportWindow(utc(2027, 2, 31, 12, 0));
    assert.equal(w.to - w.from, 7 * 24 * 60 * 60 * 1000);
});
