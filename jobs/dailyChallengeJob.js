const cron = require('node-cron');
const User = require('../models/User');
const { assignForUser, deliver } = require('../services/dailyChallengeService');

// Assign + deliver for every user. Safe to run many times: assignment and delivery are both idempotent.
async function runDailyJob() {
  const users = User.findAll();
  const summary = { users: users.length, sent: 0, skipped: 0, failed: 0 };
  for (const user of users) {
    try {
      if (!User.isChallengeReady(user)) {
        summary.skipped++;
        continue;
      }
      const daily = await assignForUser(user);
      const r = await deliver(daily, user);
      if (r in summary) summary[r]++;
    } catch (e) { summary.failed++; console.error('Daily job failed for a user:', e.message); }
  }
  console.log('Daily job finished', summary);
  return summary;
}
function startJob() {
  const [h, m] = (process.env.DELIVERY_TIME || '08:00').split(':').map(Number);
  cron.schedule(`${m || 0} ${h ?? 8} * * *`, runDailyJob, { timezone: process.env.TZ || 'Asia/Kolkata' });
  console.log(`Daily job scheduled for ${process.env.DELIVERY_TIME || '08:00'} ${process.env.TZ || 'Asia/Kolkata'}`);
}
module.exports = { startJob, runDailyJob };
