const { assignForUser, queryHistory } = require('./dailyChallengeService');
const { getProgress, effectiveStreak } = require('./streakService');

const mapToObj = (m) => Object.fromEntries(m instanceof Map ? m : Object.entries(m || {}));

async function getStats(userId) {
  const p = await getProgress(userId);
  return {
    currentStreak: effectiveStreak(p), longestStreak: p.longestStreak,
    totalCompletedChallenges: p.totalCompletedChallenges, totalActiveDays: p.totalActiveDays,
    topicStatistics: mapToObj(p.topicStatistics), difficultyStatistics: mapToObj(p.difficultyStatistics)
  };
}

async function getDashboard(user) {
  const daily = await assignForUser(user); // creates today's challenge on first visit
  const all = await queryHistory(user._id);
  const today = all.find((d) => String(d._id) === String(daily._id));
  return {
    today, stats: await getStats(user._id),
    recentCompleted: all.filter((d) => d.status === 'completed').sort((a, b) => b.completedAt - a.completedAt).slice(0, 5)
  };
}
module.exports = { getStats, getDashboard };
