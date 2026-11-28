const UserProgress = require('../models/UserProgress');
const { getDatabase } = require('../config/db');
const TZ = process.env.TZ || 'Asia/Kolkata';

// Calendar date ('YYYY-MM-DD') as seen in the app timezone - never use UTC dates for streaks.
const dateKey = (d = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const addDays = (key, n) => {
  const d = new Date(key + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/**
 * Pure streak rule (easy to unit test).
 * - same day as last practice  -> nothing changes (no double counting)
 * - the day after last practice -> streak + 1
 * - any gap / first time        -> streak restarts at 1
 * longestStreak never decreases.
 */
function nextStreakState(state, day) {
  const s = { ...state };
  if (s.lastPracticeDate === day) return s;
  s.currentStreak = s.lastPracticeDate && addDays(s.lastPracticeDate, 1) === day ? s.currentStreak + 1 : 1;
  s.longestStreak = Math.max(s.longestStreak, s.currentStreak);
  s.totalActiveDays += 1;
  s.lastPracticeDate = day;
  return s;
}

// If the last practice day is older than yesterday, the streak is already broken.
function effectiveStreak(p, today = dateKey()) {
  if (!p || !p.lastPracticeDate) return 0;
  return p.lastPracticeDate === today || p.lastPracticeDate === addDays(today, -1) ? p.currentStreak : 0;
}

async function getProgress(userId) {
  return UserProgress.findOrCreate(userId);
}

// Called once per challenge, right after it is atomically marked completed.
async function recordCompletion(userId, challenge, completedAt = new Date()) {
  const transaction = getDatabase().transaction(() => {
    const p = UserProgress.findOrCreate(userId);
    const next = nextStreakState(
      { currentStreak: p.currentStreak, longestStreak: p.longestStreak, totalActiveDays: p.totalActiveDays, lastPracticeDate: p.lastPracticeDate },
      dateKey(completedAt)
    );
    Object.assign(p, next);
    p.totalCompletedChallenges += 1;
    p.topicStatistics[challenge.topic] = (p.topicStatistics[challenge.topic] || 0) + 1;
    p.difficultyStatistics[challenge.difficulty] = (p.difficultyStatistics[challenge.difficulty] || 0) + 1;
    return UserProgress.save(p);
  });
  return transaction();
}

module.exports = { dateKey, addDays, nextStreakState, effectiveStreak, getProgress, recordCompletion };
