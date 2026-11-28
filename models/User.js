const crypto = require('crypto');
const { getDatabase } = require('../config/db');

const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const parse = (value) => JSON.parse(value);

function fromRow(row, includePassword = false) {
  if (!row) return null;
  const user = {
    _id: row.id,
    name: row.name,
    email: row.email,
    preferredLanguage: row.preferred_language,
    experienceLevel: row.experience_level,
    roleTitle: row.role_title,
    profileImportedAt: row.profile_imported_at ? new Date(row.profile_imported_at) : undefined,
    skills: parse(row.skills_json),
    learningGoal: row.learning_goal,
    telegramChatId: row.telegram_chat_id || undefined,
    telegramLink: row.telegram_link_code_hash ? {
      codeHash: row.telegram_link_code_hash,
      expiresAt: row.telegram_link_expires_at ? new Date(row.telegram_link_expires_at) : undefined
    } : undefined,
    notificationPreferences: { telegram: row.telegram_enabled === 1 },
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at)
  };
  if (includePassword) user.passwordHash = row.password_hash;
  return user;
}

function findById(id) {
  return fromRow(getDatabase().prepare('SELECT * FROM users WHERE id = ?').get(String(id)));
}

function findByEmail(email) {
  return fromRow(getDatabase().prepare('SELECT * FROM users WHERE email = ?').get(String(email).trim().toLowerCase()), true);
}

function findAll() {
  return getDatabase().prepare('SELECT * FROM users ORDER BY created_at').all().map((row) => fromRow(row));
}

function isProfileComplete(user) {
  return Boolean(user && user.name?.trim() && user.skills?.some((skill) => skill.name?.trim()) &&
    user.preferredLanguage?.trim() && user.preferredLanguage !== 'Not specified' &&
    LEVELS.includes(user.experienceLevel) && user.learningGoal?.trim());
}

function isChallengeReady(user) {
  return isProfileComplete(user) && Boolean(user.telegramChatId);
}

function create(input) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const user = {
    _id: id,
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    passwordHash: input.passwordHash,
    preferredLanguage: input.preferredLanguage || 'Not specified',
    experienceLevel: input.experienceLevel || 'Beginner',
    roleTitle: '',
    skills: [],
    learningGoal: 'General programming improvement',
    telegramChatId: undefined,
    telegramLink: undefined,
    notificationPreferences: { telegram: true },
    createdAt: new Date(now),
    updatedAt: new Date(now)
  };
  getDatabase().prepare(`
    INSERT INTO users (id, name, email, password_hash, preferred_language, experience_level, role_title,
      skills_json, learning_goal, telegram_enabled, created_at, updated_at)
    VALUES (@_id, @name, @email, @passwordHash, @preferredLanguage, @experienceLevel, @roleTitle,
      @skillsJson, @learningGoal, 1, @createdAt, @updatedAt)
  `).run({
    _id: user._id,
    name: user.name,
    email: user.email,
    passwordHash: user.passwordHash,
    preferredLanguage: user.preferredLanguage,
    experienceLevel: user.experienceLevel,
    roleTitle: user.roleTitle,
    skillsJson: JSON.stringify(user.skills),
    learningGoal: user.learningGoal,
    createdAt: now,
    updatedAt: now
  });
  return user;
}

function save(user) {
  const now = new Date().toISOString();
  const db = getDatabase();
  const result = db.prepare(`
    UPDATE users SET
      name = @name, email = @email, password_hash = COALESCE(@passwordHash, password_hash),
      preferred_language = @preferredLanguage, experience_level = @experienceLevel,
      role_title = @roleTitle, profile_imported_at = @profileImportedAt, skills_json = @skillsJson,
      learning_goal = @learningGoal, telegram_chat_id = @telegramChatId,
      telegram_link_code_hash = @telegramLinkCodeHash, telegram_link_expires_at = @telegramLinkExpiresAt,
      telegram_enabled = @telegramEnabled, updated_at = @updatedAt
    WHERE id = @id
  `).run({
    id: user._id,
    name: user.name,
    email: user.email.trim().toLowerCase(),
    passwordHash: user.passwordHash || null,
    preferredLanguage: user.preferredLanguage || 'Python',
    experienceLevel: user.experienceLevel || 'Beginner',
    roleTitle: user.roleTitle || '',
    profileImportedAt: user.profileImportedAt ? new Date(user.profileImportedAt).toISOString() : null,
    skillsJson: JSON.stringify(user.skills || []),
    learningGoal: user.learningGoal || 'General programming improvement',
    telegramChatId: user.telegramChatId || null,
    telegramLinkCodeHash: user.telegramLink?.codeHash || null,
    telegramLinkExpiresAt: user.telegramLink?.expiresAt ? new Date(user.telegramLink.expiresAt).toISOString() : null,
    telegramEnabled: user.notificationPreferences?.telegram === false ? 0 : 1,
    updatedAt: now
  });
  if (!result.changes) throw new Error('User account no longer exists.');
  user.updatedAt = new Date(now);
  return user;
}

function claimTelegramLink(codeHash, chatId, now = new Date()) {
  const db = getDatabase();
  const claim = db.transaction(() => {
    const row = db.prepare(`
      SELECT id FROM users
      WHERE telegram_link_code_hash = ? AND telegram_link_expires_at > ?
    `).get(codeHash, now.toISOString());
    if (!row) return null;
    db.prepare('UPDATE users SET telegram_chat_id = NULL WHERE telegram_chat_id = ? AND id != ?').run(chatId, row.id);
    db.prepare(`
      UPDATE users SET telegram_chat_id = ?, telegram_link_code_hash = NULL,
        telegram_link_expires_at = NULL, updated_at = ?
      WHERE id = ? AND telegram_link_code_hash = ?
    `).run(chatId, now.toISOString(), row.id, codeHash);
    return findById(row.id);
  });
  return claim();
}

module.exports = { LEVELS, findById, findByEmail, findAll, create, save, claimTelegramLink, isProfileComplete, isChallengeReady };
