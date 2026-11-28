const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const databasePath = process.env.SKILL_STREAK_DB_PATH
  ? path.resolve(process.env.SKILL_STREAK_DB_PATH)
  : path.join(__dirname, '..', 'db', 'skillstreak.sqlite');
let database;

function initialize(db) {
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      password_hash TEXT NOT NULL,
      preferred_language TEXT NOT NULL DEFAULT 'Python',
      experience_level TEXT NOT NULL DEFAULT 'Beginner',
      role_title TEXT NOT NULL DEFAULT '',
      profile_imported_at TEXT,
      skills_json TEXT NOT NULL DEFAULT '[]',
      learning_goal TEXT NOT NULL DEFAULT 'General programming improvement',
      telegram_chat_id TEXT UNIQUE,
      telegram_link_code_hash TEXT,
      telegram_link_expires_at TEXT,
      telegram_enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS users_telegram_link_idx
      ON users(telegram_link_code_hash, telegram_link_expires_at);

    CREATE TABLE IF NOT EXISTS challenges (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      topic TEXT NOT NULL,
      difficulty TEXT NOT NULL CHECK(difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
      supported_languages_json TEXT NOT NULL DEFAULT '[]',
      problem_url TEXT NOT NULL UNIQUE,
      estimated_minutes INTEGER NOT NULL DEFAULT 30,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS challenges_topic_idx ON challenges(topic);
    CREATE INDEX IF NOT EXISTS challenges_difficulty_idx ON challenges(difficulty);

    CREATE TABLE IF NOT EXISTS daily_challenges (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      challenge_id TEXT NOT NULL REFERENCES challenges(id),
      assigned_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'assigned' CHECK(status IN ('assigned', 'completed')),
      completed_at TEXT,
      feedback TEXT CHECK(feedback IS NULL OR feedback IN ('too_easy', 'ok', 'too_hard')),
      delivery_status TEXT NOT NULL DEFAULT 'pending'
        CHECK(delivery_status IN ('pending', 'sending', 'sent', 'failed', 'skipped')),
      delivery_attempts_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, assigned_date)
    );
    CREATE INDEX IF NOT EXISTS daily_challenges_user_idx ON daily_challenges(user_id, assigned_date DESC);

    CREATE TABLE IF NOT EXISTS user_progress (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      current_streak INTEGER NOT NULL DEFAULT 0,
      longest_streak INTEGER NOT NULL DEFAULT 0,
      total_completed_challenges INTEGER NOT NULL DEFAULT 0,
      total_active_days INTEGER NOT NULL DEFAULT 0,
      last_practice_date TEXT,
      topic_statistics_json TEXT NOT NULL DEFAULT '{}',
      difficulty_statistics_json TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      sid TEXT PRIMARY KEY,
      session_json TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions(expires_at);
  `);
  return db;
}

function getDatabase() {
  if (!database) {
    const directory = path.dirname(databasePath);
    fs.mkdirSync(directory, { recursive: true });
    database = initialize(new Database(databasePath));
  }
  return database;
}

function connectDB() {
  getDatabase();
  console.log('Local SQLite database ready in db/skillstreak.sqlite');
}

module.exports = { connectDB, getDatabase, initialize };
