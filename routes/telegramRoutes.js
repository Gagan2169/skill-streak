const router = require('express').Router();
const { requireAuth } = require('../middleware/authMiddleware');
const User = require('../models/User');
const telegram = require('../services/telegramService');
router.use(requireAuth);

router.post('/link/start', async (req, res, next) => {
  try {
    if (!User.isProfileComplete(req.user))
      return res.status(403).json({ success: false, message: 'Complete your learning profile before connecting Telegram.' });
    if (!telegram.isConfigured())
      return res.status(503).json({ success: false, message: 'Telegram is not configured on this server. Add TELEGRAM_BOT_TOKEN to .env (see README) to enable daily questions.' });
    const code = await telegram.createLinkCode(req.user);
    res.json({ success: true, message: `Your link code is ${code}. Send /link ${code} to the Skill Streak bot within 10 minutes.`, data: { code } });
  } catch (e) { next(e); }
});
router.post('/unlink', async (req, res, next) => {
  try { req.user.telegramChatId = undefined; User.save(req.user); res.json({ success: true, message: 'Telegram disconnected.', data: { reload: true } }); } catch (e) { next(e); }
});
module.exports = router;
