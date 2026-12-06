const test   = require('node:test');
const assert = require('node:assert/strict');
const {
    planCompression,
    COMPRESS_THRESHOLD,
    COMPRESS_BATCH,
    WORKING_MEMORY_LIMIT
} = require('../../ai/memoryConfig');

test('does not compress at or below the threshold', () => {
    assert.equal(planCompression(0), 0);
    assert.equal(planCompression(COMPRESS_THRESHOLD), 0);
});

test('compresses one batch above the threshold', () => {
    assert.equal(planCompression(COMPRESS_THRESHOLD + 1), COMPRESS_BATCH);
    assert.equal(planCompression(COMPRESS_THRESHOLD + 4), COMPRESS_BATCH);
});

test('over a long conversation nothing falls out of context and memory never collapses', () => {
    let unarchived = 0;
    let compressed = false;

    for (let turn = 0; turn < 500; turn++) {
        unarchived += 2; // user message + aria reply
        assert.ok(unarchived <= WORKING_MEMORY_LIMIT, `turn ${turn}: ${unarchived} unarchived`);

        const batch = planCompression(unarchived);
        unarchived -= batch;
        compressed ||= batch > 0;

        if (compressed) {
            assert.ok(unarchived > COMPRESS_THRESHOLD - COMPRESS_BATCH, `turn ${turn}: only ${unarchived} left verbatim`);
        }
    }
});

test('a compression delayed by in-flight turns still fits the working window', () => {
    // Worst case: compression is skipped for 5 turns while one is in flight.
    assert.ok(COMPRESS_THRESHOLD + 2 * 6 <= WORKING_MEMORY_LIMIT);
});
