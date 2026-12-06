const test   = require('node:test');
const assert = require('node:assert/strict');
const { classifyRisk, FAILSAFE, CONTEXT_TURNS } = require('../../ai/safety/classifier');

const conversation = Array.from({ length: 10 }, (_, i) => ({
    role: i % 2 ? 'assistant' : 'user',
    content: `turn-${i}`
}));

const stub = (result) => async () => result;

test('passes a valid classification through, defaulting missing signals to false', async () => {
    const result = await classifyRisk(conversation, {
        runJson: stub({ subject: 'self', signals: { active: true, accessToMeans: 'yes' }, note: 'Active ideation.' })
    });
    assert.equal(result.subject, 'self');
    assert.equal(result.signals.active, true);
    assert.equal(result.signals.accessToMeans, false, 'only literal true counts');
    assert.equal(result.signals.plan, false);
    assert.equal(result.note, 'Active ideation.');
});

test('malformed output falls back to FAILSAFE', async () => {
    assert.equal(await classifyRisk(conversation, { runJson: stub({ subject: 'someone', signals: {} }) }), FAILSAFE);
    assert.equal(await classifyRisk(conversation, { runJson: stub({ subject: 'self' }) }), FAILSAFE);
    assert.equal(await classifyRisk(conversation, { runJson: stub(null) }), FAILSAFE);
});

test('errors and timeouts fall back to FAILSAFE (passive ideation, never "no risk")', async () => {
    const result = await classifyRisk(conversation, { runJson: async () => { throw new Error('timeout'); } });
    assert.equal(result, FAILSAFE);
    assert.equal(result.subject, 'self');
    assert.equal(result.signals.passive, true);
});

test('sends only the most recent turns, with a hard timeout', async () => {
    let seen;
    await classifyRisk(conversation, {
        runJson: async (prompt, options) => { seen = { prompt, options }; return null; }
    });
    assert.ok(seen.prompt.includes(`turn-${conversation.length - 1}`));
    assert.ok(!seen.prompt.includes(`turn-${conversation.length - CONTEXT_TURNS - 1}`));
    assert.ok(seen.options.timeoutMs > 0);
});
