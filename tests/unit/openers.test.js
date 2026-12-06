const test   = require('node:test');
const assert = require('node:assert/strict');
const { firstSessionOpener, AI_DISCLOSURE } = require('../../ai/openers');

test('the first message always discloses that Dr. Aria is an AI, not a doctor or therapist', () => {
    for (const opener of [firstSessionOpener('Meera'), firstSessionOpener(null)]) {
        assert.ok(opener.includes(AI_DISCLOSURE));
        assert.match(opener, /an AI companion, not a doctor or a licensed therapist/);
    }
});

test('the opener greets the user by preferred name when known', () => {
    assert.ok(firstSessionOpener('Meera').startsWith('Hey Meera.'));
    assert.ok(firstSessionOpener(null).startsWith('Hey.'));
});
