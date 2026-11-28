const crypto = require('crypto');
const { getDatabase } = require('../config/db');

function fromRow(row) {
  if (!row) return null;
  return {
    _id: row.id,
    userId: row.user_id,
    challengeId: row.challenge_id,
    assignedDate: row.assigned_date,
    status: row.status,
    completedAt: row.completed_at ? new Date(row.completed_at) : undefined,
    feedback: row.feedback || undefined,
    deliveryStatus: row.delivery_status,
    deliveryAttempts: JSON.parse(row.delivery_attempts_json),
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at)
  };
}

function findForUserAndDate(userId, assignedDate) {
  return fromRow(getDatabase().prepare(
    'SELECT * FROM daily_challenges WHERE user_id = ? AND assigned_date = ?'
  ).get(String(userId), assignedDate));
}

function createAssignment(userId, challengeId, assignedDate) {
  const db = getDatabase();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO daily_challenges (id, user_id, challenge_id, assigned_date, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, assigned_date) DO NOTHING
  `).run(id, String(userId), String(challengeId), assignedDate, now, now);
  return findForUserAndDate(userId, assignedDate);
}

function recentForUser(userId, limit = 8) {
  return getDatabase().prepare(`
    SELECT * FROM daily_challenges WHERE user_id = ?
    ORDER BY assigned_date DESC LIMIT ?
  `).all(String(userId), limit).map(fromRow);
}

function seenChallengeIds(userId) {
  return getDatabase().prepare(
    'SELECT challenge_id FROM daily_challenges WHERE user_id = ?'
  ).all(String(userId)).map((row) => row.challenge_id);
}

function historyForUser(userId, filters = {}) {
  const conditions = ['d.user_id = ?'];
  const params = [String(userId)];
  for (const [key, column] of [['topic', 'c.topic'], ['difficulty', 'c.difficulty'], ['status', 'd.status']]) {
    if (filters[key]) {
      conditions.push(`${column} = ?`);
      params.push(filters[key]);
    }
  }
  const rows = getDatabase().prepare(`
    SELECT d.*, c.id AS c_id, c.title AS c_title, c.description AS c_description,
      c.topic AS c_topic, c.difficulty AS c_difficulty,
      c.supported_languages_json AS c_supported_languages_json,
      c.problem_url AS c_problem_url, c.estimated_minutes AS c_estimated_minutes,
      c.is_active AS c_is_active, c.created_at AS c_created_at, c.updated_at AS c_updated_at
    FROM daily_challenges d
    JOIN challenges c ON c.id = d.challenge_id
    WHERE ${conditions.join(' AND ')}
    ORDER BY d.assigned_date DESC
  `).all(...params);
  return rows.map((row) => ({
    ...fromRow(row),
    challengeId: {
      _id: row.c_id,
      title: row.c_title,
      description: row.c_description,
      topic: row.c_topic,
      difficulty: row.c_difficulty,
      supportedLanguages: JSON.parse(row.c_supported_languages_json),
      problemUrl: row.c_problem_url,
      estimatedMinutes: row.c_estimated_minutes,
      isActive: row.c_is_active === 1,
      createdAt: new Date(row.c_created_at),
      updatedAt: new Date(row.c_updated_at)
    }
  }));
}

function completeForUser(id, userId, feedback, completedAt) {
  const db = getDatabase();
  const now = new Date().toISOString();
  const result = db.prepare(`
    UPDATE daily_challenges
    SET status = 'completed', completed_at = ?, feedback = COALESCE(?, feedback), updated_at = ?
    WHERE id = ? AND user_id = ? AND status = 'assigned'
  `).run(completedAt.toISOString(), feedback || null, now, String(id), String(userId));
  if (!result.changes) return null;
  return fromRow(db.prepare('SELECT * FROM daily_challenges WHERE id = ?').get(String(id)));
}

function existsForUser(id, userId) {
  return !!getDatabase().prepare(
    'SELECT 1 FROM daily_challenges WHERE id = ? AND user_id = ?'
  ).get(String(id), String(userId));
}

function markSkipped(id) {
  return getDatabase().prepare(`
    UPDATE daily_challenges SET delivery_status = 'skipped', updated_at = ?
    WHERE id = ? AND delivery_status = 'pending'
  `).run(new Date().toISOString(), String(id)).changes > 0;
}

function claimDelivery(id) {
  const db = getDatabase();
  const result = db.prepare(`
    UPDATE daily_challenges SET delivery_status = 'sending', updated_at = ?
    WHERE id = ? AND delivery_status IN ('pending', 'failed', 'skipped')
  `).run(new Date().toISOString(), String(id));
  return result.changes ? fromRow(db.prepare('SELECT * FROM daily_challenges WHERE id = ?').get(String(id))) : null;
}

function recordDelivery(id, ok, error) {
  const db = getDatabase();
  const row = db.prepare('SELECT delivery_attempts_json FROM daily_challenges WHERE id = ?').get(String(id));
  if (!row) throw new Error('Daily challenge no longer exists.');
  const attempts = JSON.parse(row.delivery_attempts_json);
  attempts.push({ at: new Date().toISOString(), ok, ...(error ? { error } : {}) });
  db.prepare(`
    UPDATE daily_challenges SET delivery_status = ?, delivery_attempts_json = ?, updated_at = ?
    WHERE id = ?
  `).run(ok ? 'sent' : 'failed', JSON.stringify(attempts), new Date().toISOString(), String(id));
}

module.exports = {
  findForUserAndDate, createAssignment, recentForUser, seenChallengeIds, historyForUser,
  completeForUser, existsForUser, markSkipped, claimDelivery, recordDelivery
};
