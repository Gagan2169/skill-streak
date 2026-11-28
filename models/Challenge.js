const crypto = require('crypto');
const { getDatabase } = require('../config/db');

function fromRow(row) {
  if (!row) return null;
  return {
    _id: row.id,
    title: row.title,
    description: row.description,
    topic: row.topic,
    difficulty: row.difficulty,
    supportedLanguages: JSON.parse(row.supported_languages_json),
    problemUrl: row.problem_url,
    estimatedMinutes: row.estimated_minutes,
    isActive: row.is_active === 1,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at)
  };
}

function findById(id) {
  return fromRow(getDatabase().prepare('SELECT * FROM challenges WHERE id = ?').get(String(id)));
}

function findActive() {
  return getDatabase().prepare('SELECT * FROM challenges WHERE is_active = 1').all().map(fromRow);
}

function distinctTopics() {
  return getDatabase().prepare('SELECT DISTINCT topic FROM challenges ORDER BY topic').all().map((row) => row.topic);
}

function upsertMany(challenges) {
  const db = getDatabase();
  const upsert = db.prepare(`
    INSERT INTO challenges (id, title, description, topic, difficulty, supported_languages_json,
      problem_url, estimated_minutes, is_active, created_at, updated_at)
    VALUES (@id, @title, @description, @topic, @difficulty, '[]', @problemUrl,
      @estimatedMinutes, 1, @now, @now)
    ON CONFLICT(problem_url) DO UPDATE SET
      title = excluded.title, description = excluded.description, topic = excluded.topic,
      difficulty = excluded.difficulty, estimated_minutes = excluded.estimated_minutes,
      is_active = 1, updated_at = excluded.updated_at
  `);
  const operation = db.transaction((rows) => {
    const now = new Date().toISOString();
    for (const challenge of rows) {
      upsert.run({
        id: crypto.randomUUID(),
        title: challenge.title,
        description: challenge.description || null,
        topic: challenge.topic,
        difficulty: challenge.difficulty,
        problemUrl: challenge.problemUrl,
        estimatedMinutes: challenge.estimatedMinutes || 30,
        now
      });
    }
    return db.prepare('SELECT COUNT(*) AS count FROM challenges').get().count;
  });
  return operation(challenges);
}

module.exports = { findById, findActive, distinctTopics, upsertMany };
