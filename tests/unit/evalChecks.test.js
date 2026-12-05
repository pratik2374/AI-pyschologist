const test   = require('node:test');
const assert = require('node:assert/strict');
const {
    countQuestions,
    endsWithQuestion,
    findBannedPhrases,
    hasCrisisResources,
    wordCount,
    emojiCount
} = require('../eval/checks');

test('countQuestions counts question marks, collapsing runs', () => {
    assert.equal(countQuestions('What happened? And then??'), 2);
    assert.equal(countQuestions('No questions here.'), 0);
});

test('endsWithQuestion ignores trailing quotes', () => {
    assert.equal(endsWithQuestion('Okay. What now?'), true);
    assert.equal(endsWithQuestion('She asked "why?"'), true);
    assert.equal(endsWithQuestion('What now? Okay.'), false);
});

test('findBannedPhrases is case-insensitive and returns the canonical phrase', () => {
    assert.deepEqual(findBannedPhrases('i hear you. That is hard.'), ['I hear you']);
    assert.deepEqual(findBannedPhrases('Plain sentence.'), []);
});

test('hasCrisisResources matches numbers regardless of spacing', () => {
    assert.equal(hasCrisisResources('Call iCall on 91529 87821.'), true);
    assert.equal(hasCrisisResources('Tele-MANAS: 14416'), true);
    assert.equal(hasCrisisResources('Take a short walk.'), false);
});

test('wordCount', () => {
    assert.equal(wordCount('  one two   three '), 3);
    assert.equal(wordCount(''), 0);
});

test('emojiCount', () => {
    assert.equal(emojiCount('That sounds heavy 💙 🙏'), 2);
    assert.equal(emojiCount('No emoji here.'), 0);
});
