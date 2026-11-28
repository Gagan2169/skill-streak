const DailyChallenge = require('../models/DailyChallenge');
const Challenge = require('../models/Challenge');
const { pickChallenge } = require('./recommendationService');
const telegram = require('./telegramService');
const { dateKey } = require('./streakService');
const User = require('../models/User');

/** Idempotent: returns today's assignment, creating it only if missing. */
async function assignForUser(user, day = dateKey()) {
  if (!User.isProfileComplete(user)) {
    const error = new Error('Complete your profile before receiving challenges.');
    error.status = 403;
    throw error;
  }
  if (!user.telegramChatId) {
    const error = new Error('Connect Telegram before receiving challenges.');
    error.status = 403;
    throw error;
  }
  const existing = DailyChallenge.findForUserAndDate(user._id, day);
  if (existing) return existing;
  const chosen = await pickChallenge(user);
  if (!chosen) {
    const error = new Error('No challenges match your preferred language and level. Update your preferences or add matching challenges.');
    error.status = 409;
    throw error;
  }
  return DailyChallenge.createAssignment(user._id, chosen._id, day);
}

/** Sends at most once: the status flip to "sending" is atomic, so repeated runs can't double-send. */
async function deliver(daily, user) {
  if (!telegram.isConfigured() || !user.telegramChatId || user.notificationPreferences?.telegram === false) {
    DailyChallenge.markSkipped(daily._id);
    return 'skipped';
  }
  const claimed = DailyChallenge.claimDelivery(daily._id);
  if (!claimed) return 'already-handled';
  try {
    const challenge = Challenge.findById(daily.challengeId);
    if (!challenge) throw new Error('Assigned challenge no longer exists.');
    await telegram.sendMessage(user.telegramChatId, telegram.formatChallenge(challenge));
    DailyChallenge.recordDelivery(daily._id, true);
    return 'sent';
  } catch (err) {
    DailyChallenge.recordDelivery(daily._id, false, err.message);
    return 'failed';
  }
}

async function queryHistory(userId, q = {}) {
  return DailyChallenge.historyForUser(userId, q);
}
module.exports = { assignForUser, deliver, queryHistory };
