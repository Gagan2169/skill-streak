const { getDatabase } = require('../config/db');

function fromRow(row) {
  if (!row) return null;
  return {
    userId: row.user_id,
    currentStreak: row.current_streak,
    longestStreak: row.longest_streak,
    totalCompletedChallenges: row.total_completed_challenges,
    totalActiveDays: row.total_active_days,
    lastPracticeDate: row.last_practice_date || undefined,
    topicStatistics: JSON.parse(row.topic_statistics_json),
    difficultyStatistics: JSON.parse(row.difficulty_statistics_json),
    updatedAt: new Date(row.updated_at)
  };
}

function findOrCreate(userId) {
  const db = getDatabase();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO user_progress (user_id, updated_at) VALUES (?, ?)
    ON CONFLICT(user_id) DO NOTHING
  `).run(String(userId), now);
  return fromRow(db.prepare('SELECT * FROM user_progress WHERE user_id = ?').get(String(userId)));
}

function save(progress) {
  const now = new Date().toISOString();
  getDatabase().prepare(`
    UPDATE user_progress SET current_streak = ?, longest_streak = ?,
      total_completed_challenges = ?, total_active_days = ?, last_practice_date = ?,
      topic_statistics_json = ?, difficulty_statistics_json = ?, updated_at = ?
    WHERE user_id = ?
  `).run(
    progress.currentStreak, progress.longestStreak, progress.totalCompletedChallenges,
    progress.totalActiveDays, progress.lastPracticeDate || null,
    JSON.stringify(progress.topicStatistics || {}), JSON.stringify(progress.difficultyStatistics || {}),
    now, String(progress.userId)
  );
  progress.updatedAt = new Date(now);
  return progress;
}

module.exports = { findOrCreate, save, fromRow };
