import { test } from 'node:test';
import assert from 'node:assert/strict';
import { themeFrequency, timesPhrase, toEmotionSeries, toThemeLabel } from './dashboard.ts';

const observation = (emotionalState: number, themes: string[] = []) => ({
  emotionalState,
  themes,
  createdAt: '2026-11-01T00:00:00.000Z',
});

test('toEmotionSeries is empty for a user with no observations', () => {
  assert.deepEqual(toEmotionSeries([]), []);
});

test('toEmotionSeries turns newest-first observations into a chronological 0-100 series', () => {
  assert.deepEqual(toEmotionSeries([observation(8), observation(2)]), [20, 80]);
});

test('toEmotionSeries keeps only the latest 12 points', () => {
  const newestFirst = Array.from({ length: 15 }, (_, i) => observation(10 - (i % 10)));
  const series = toEmotionSeries(newestFirst);

  assert.equal(series.length, 12);
  assert.equal(series.at(-1), 100);
});

test('toThemeLabel turns snake_case into a sentence-case label', () => {
  assert.equal(toThemeLabel('paternal_relationship'), 'Paternal relationship');
  assert.equal(toThemeLabel('work_anxiety'), 'Work anxiety');
  assert.equal(toThemeLabel('fear of failure'), 'Fear of failure');
});

test('themeFrequency counts across observations, sorted by count, top 5', () => {
  const observations = [
    observation(5, ['work_stress', 'sleep']),
    observation(5, ['work_stress', 'self_worth']),
    observation(5, ['work_stress', 'sleep', 'a', 'b', 'c']),
  ];

  const result = themeFrequency(observations);

  assert.equal(result.length, 5);
  assert.deepEqual(result.slice(0, 2), [
    { label: 'Work stress', count: 3 },
    { label: 'Sleep', count: 2 },
  ]);
});

test('timesPhrase reads naturally', () => {
  assert.equal(timesPhrase(1), 'came up once');
  assert.equal(timesPhrase(4), 'came up 4 times');
});
