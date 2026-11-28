const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const databasePath = path.join(os.tmpdir(), `skillstreak-${crypto.randomUUID()}.sqlite`);
process.env.SKILL_STREAK_DB_PATH = databasePath;

const { connectDB, getDatabase } = require('../config/db');
const User = require('../models/User');
const Challenge = require('../models/Challenge');
const DailyChallenge = require('../models/DailyChallenge');
const { recordCompletion, getProgress } = require('../services/streakService');
const { pickChallenge } = require('../services/recommendationService');
const { assignForUser } = require('../services/dailyChallengeService');

test('local SQLite store supports user, assignment, completion, and progress workflow', async () => {
  connectDB();
  const email = `db-test-${crypto.randomUUID()}@example.test`;
  const problemUrl = `https://example.test/${crypto.randomUUID()}`;
  let user;

  try {
    user = User.create({
      name: 'Database Test',
      email,
      passwordHash: 'test-hash',
      preferredLanguage: 'Python',
      experienceLevel: 'Beginner'
    });
    assert.equal(User.findByEmail(email).passwordHash, 'test-hash');

    Challenge.upsertMany([{
      title: 'Local SQLite Test',
      topic: 'Arrays',
      difficulty: 'Beginner',
      problemUrl,
      estimatedMinutes: 10
    }]);
    const challenge = Challenge.findActive().find((item) => item.problemUrl === problemUrl);
    const date = new Date().toISOString().slice(0, 10);
    await assert.rejects(assignForUser(user, date), (error) => error.status === 403);
    getDatabase().prepare('UPDATE challenges SET supported_languages_json = ? WHERE id = ?')
      .run(JSON.stringify(['Kotlin']), challenge._id);
    assert.equal(await pickChallenge(user), null);
    getDatabase().prepare('UPDATE challenges SET supported_languages_json = ? WHERE id = ?')
      .run(JSON.stringify(['Python']), challenge._id);
    const first = DailyChallenge.createAssignment(user._id, challenge._id, date);
    const duplicate = DailyChallenge.createAssignment(user._id, challenge._id, date);
    assert.equal(first._id, duplicate._id);

    const completedAt = new Date();
    assert.ok(DailyChallenge.completeForUser(first._id, user._id, 'ok', completedAt));
    assert.equal(DailyChallenge.completeForUser(first._id, user._id, 'ok', completedAt), null);
    const progress = await recordCompletion(user._id, challenge, completedAt);
    assert.equal(progress.currentStreak, 1);
    assert.equal(progress.totalCompletedChallenges, 1);
    assert.equal((await getProgress(user._id)).topicStatistics.Arrays, 1);
    assert.equal(DailyChallenge.historyForUser(user._id, { status: 'completed' })[0].challengeId.title, challenge.title);
  } finally {
    if (user) getDatabase().prepare('DELETE FROM users WHERE id = ?').run(user._id);
    getDatabase().prepare('DELETE FROM challenges WHERE problem_url = ?').run(problemUrl);
    getDatabase().close();
    for (const suffix of ['', '-shm', '-wal']) {
      const file = `${databasePath}${suffix}`;
      if (fs.existsSync(file)) fs.unlinkSync(file);
    }
  }
});
