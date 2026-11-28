const test = require('node:test');
const assert = require('node:assert/strict');
const User = require('../models/User');

const profile = {
  _id: 'test-user',
  name: 'Asha Rao',
  skills: [{ name: 'Arrays', level: 'Beginner' }],
  preferredLanguage: 'Python',
  experienceLevel: 'Beginner',
  learningGoal: 'Coding interview preparation'
};

test('requires core profile details before profile completion', () => {
  assert.equal(User.isProfileComplete({ ...profile, skills: [] }), false);
  assert.equal(User.isProfileComplete({ ...profile, preferredLanguage: 'Not specified' }), false);
  assert.equal(User.isProfileComplete(profile), true);
});

test('requires a connected Telegram account before challenges are available', () => {
  assert.equal(User.isChallengeReady(profile), false);
  assert.equal(User.isChallengeReady({ ...profile, telegramChatId: '12345' }), true);
});
