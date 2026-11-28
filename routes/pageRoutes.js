const router = require('express').Router();
const { requireAuth } = require('../middleware/authMiddleware');
const { getDashboard } = require('../services/dashboardService');
const { queryHistory } = require('../services/dailyChallengeService');
const Challenge = require('../models/Challenge');
const telegram = require('../services/telegramService');
const User = require('../models/User');
const guest = (view) => (req, res) => (req.user ? res.redirect('/dashboard') : res.render(view));

router.get('/', guest('landing'));
router.get('/register', guest('auth/register'));
router.get('/login', guest('auth/login'));

router.get('/dashboard', requireAuth, async (req, res, next) => {
  if (!User.isChallengeReady(req.user)) {
    return res.redirect(User.isProfileComplete(req.user) ? '/settings' : '/profile');
  }
  try {
    const d = await getDashboard(req.user);
    res.render('dashboard/index', { d });
  } catch (e) {
    // e.g. empty challenge table: show a helpful message instead of crashing
    res.render('dashboard/index', { d: null, error: e.message });
  }
});
router.get('/profile', requireAuth, (req, res) =>
  res.render('profile/index', { profileComplete: User.isProfileComplete(req.user) }));
router.get('/history', requireAuth, async (req, res, next) => {
  if (!User.isChallengeReady(req.user)) {
    return res.redirect(User.isProfileComplete(req.user) ? '/settings' : '/profile');
  }
  try {
    const q = { topic: req.query.topic, difficulty: req.query.difficulty, status: req.query.status };
    res.render('challenges/history', { rows: await queryHistory(req.user._id, q), topics: Challenge.distinctTopics(), q });
  } catch (e) { next(e); }
});
router.get('/settings', requireAuth, (req, res) =>
  res.render('profile/settings', {
    telegramReady: telegram.isConfigured(),
    botName: process.env.TELEGRAM_BOT_USERNAME,
    profileComplete: User.isProfileComplete(req.user)
  }));
module.exports = router;
