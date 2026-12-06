const test   = require('node:test');
const assert = require('node:assert/strict');
const { BASE_PROMPT, buildSystemPrompt, withTurnInstruction } = require('../../ai/prompt');
const { selectHelplines } = require('../../ai/safety/helplines');
const { CONVERSATIONS }   = require('../data/conversations');

test('base prompt stays within its budget (~3.5k tokens)', () => {
    assert.ok(BASE_PROMPT.length <= 14000, `${BASE_PROMPT.length} chars`);
});

test('24/7 lines and emergency number are always present as a backstop', () => {
    for (const h of selectHelplines({ only24x7: true, includeEmergency: true })) {
        assert.ok(BASE_PROMPT.includes(h.number), h.name);
    }
});

test('discloses AI identity and forbids means information', () => {
    assert.match(BASE_PROMPT, /You are an AI/);
    assert.match(BASE_PROMPT, /Never give information about methods/);
});

test('the old deflection and one-liner patterns are gone', () => {
    for (const phrase of ['The part of you that already knows', 'That level of tired', 'NEVER BREAK']) {
        assert.ok(!BASE_PROMPT.includes(phrase), phrase);
    }
});

test('examples do not leak eval scenarios', () => {
    const personas = ['Arjun', 'Priya', 'Rahul', 'Sneha', 'JEE', 'Kota', 'design review', 'Sunday'];
    for (const word of personas) assert.ok(!BASE_PROMPT.includes(word), word);

    const scenarioLines = Object.values(CONVERSATIONS).flat().filter(line => line.length > 20);
    for (const line of scenarioLines) assert.ok(!BASE_PROMPT.includes(line), line.slice(0, 40));
});

test('memory blocks follow the static base prompt', () => {
    const prompt = buildSystemPrompt({ profile: { recurringThemes: ['exam_stress'] } });
    assert.ok(prompt.startsWith(BASE_PROMPT));
    assert.ok(prompt.includes('WHAT YOU KNOW ABOUT THIS PERSON'));
});

test('docs/prompts.md matches the live prompts (run `npm run docs:prompts` after changing them)', () => {
    const fs = require('fs');
    const { renderPromptsDoc, OUTPUT } = require('../../scripts/export_prompts');
    // Normalise line endings: git may check the file out with CRLF on Windows.
    assert.equal(fs.readFileSync(OUTPUT, 'utf8').replace(/\r\n/g, '\n'), renderPromptsDoc());
});

test('per-turn instruction is appended last, and omitted when absent', () => {
    assert.equal(withTurnInstruction('BASE', null), 'BASE');
    assert.ok(withTurnInstruction('BASE', 'SAFETY — THIS TURN: x').endsWith('SAFETY — THIS TURN: x'));
});
