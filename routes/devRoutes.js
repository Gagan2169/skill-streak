const router = require('express').Router();
const { requireAuth } = require('../middleware/authMiddleware');
const { assignForUser, deliver } = require('../services/dailyChallengeService');
const { runDailyJob } = require('../jobs/dailyChallengeJob');
router.use(requireAuth);
// Mounted only outside production. Safe to click repeatedly (idempotent).
router.post('/generate-daily-challenge', async (req, res, next) => {
  try {
    if (req.body.all) return res.json({ success: true, message: 'Daily job executed.', data: await runDailyJob() });
    const daily = await assignForUser(req.user);
    const delivery = await deliver(daily, req.user);
    res.json({ success: true, message: `Today's challenge is ready (delivery: ${delivery}).`, data: { reload: true } });
  } catch (e) { next(e); }
});
module.exports = router;
