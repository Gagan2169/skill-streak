const DailyChallenge = require('../models/DailyChallenge');
const { dateKey } = require('./streakService');

/**
 * ADAPTATION RULES (based only on completion history + user feedback):
 *  +1 (harder)  : the last 5 challenges were ALL completed and none was marked "too hard".
 *  -1 (easier)  : the last 3 challenges were all left incomplete, OR 2 of the last 3 were marked "too hard".
 *   0           : otherwise.
 * The offset is applied to the user's chosen experience level, clamped to Beginner..Advanced.
 * The stored experienceLevel is never changed automatically.
 */
async function difficultyOffset(userId) {
  const today = dateKey();
  const rows = DailyChallenge.recentForUser(userId, 8);
  // Today's challenge is still open, so only count it once it is completed.
  const recent = rows.filter((d) => d.assignedDate < today || d.status === 'completed');
  const last5 = recent.slice(0, 5);
  if (last5.length === 5 && last5.every((d) => d.status === 'completed' && d.feedback !== 'too_hard')) return 1;
  const last3 = recent.slice(0, 3);
  if (last3.length === 3) {
    if (last3.every((d) => d.status !== 'completed')) return -1;
    if (last3.filter((d) => d.feedback === 'too_hard').length >= 2) return -1;
  }
  return 0;
}
module.exports = { difficultyOffset };
