const router = require('express').Router();
const { requireAuth } = require('../middleware/authMiddleware');
const User = require('../models/User');
const { getDashboard, getStats } = require('../services/dashboardService');
router.use(requireAuth);
router.use((req, res, next) => {
  if (User.isChallengeReady(req.user)) return next();
  return res.status(403).json({
    success: false,
    message: 'Complete your profile and connect Telegram before starting daily challenges.',
    data: { redirect: User.isProfileComplete(req.user) ? '/settings' : '/profile' }
  });
});
router.get('/dashboard', async (req, res, next) => { try { res.json({ success: true, data: await getDashboard(req.user) }); } catch (e) { next(e); } });
router.get('/progress', async (req, res, next) => { try { res.json({ success: true, data: await getStats(req.user._id) }); } catch (e) { next(e); } });
router.get('/progress/stats', async (req, res, next) => {
  try {
    const s = await getStats(req.user._id);
    res.json({ success: true, data: { currentStreak: s.currentStreak, longestStreak: s.longestStreak, totalCompleted: s.totalCompletedChallenges, activeDays: s.totalActiveDays } });
  } catch (e) { next(e); }
});
module.exports = router;
