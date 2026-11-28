const test = require('node:test');
const assert = require('node:assert');
const { nextStreakState, effectiveStreak, addDays } = require('../services/streakService');
const base = { currentStreak: 0, longestStreak: 0, totalActiveDays: 0, lastPracticeDate: undefined };

test('first completion starts a streak of 1', () => assert.equal(nextStreakState(base, '2026-10-01').currentStreak, 1));
test('two completions on the same day count once', () => {
  const a = nextStreakState(base, '2026-10-01'), b = nextStreakState(a, '2026-10-01');
  assert.deepEqual(a, b);
  assert.equal(b.totalActiveDays, 1);
});
test('consecutive days increase the streak', () => {
  let s = base; for (const d of ['2026-10-01', '2026-10-02', '2026-10-03']) s = nextStreakState(s, d);
  assert.equal(s.currentStreak, 3); assert.equal(s.longestStreak, 3);
});
test('a gap restarts the streak but longest never drops', () => {
  let s = base; for (const d of ['2026-10-01', '2026-10-02', '2026-10-05']) s = nextStreakState(s, d);
  assert.equal(s.currentStreak, 1); assert.equal(s.longestStreak, 2); assert.equal(s.totalActiveDays, 3);
});
test('month boundary counts as consecutive', () => assert.equal(addDays('2026-10-31', 1), '2026-11-01'));
test('stale streak displays as 0', () => assert.equal(effectiveStreak({ currentStreak: 4, lastPracticeDate: '2026-10-01' }, '2026-10-10'), 0));
