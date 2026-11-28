const router = require('express').Router();
const DailyChallenge = require('../models/DailyChallenge');
const Challenge = require('../models/Challenge');
const { requireAuth } = require('../middleware/authMiddleware');
const User = require('../models/User');
const { assignForUser, queryHistory } = require('../services/dailyChallengeService');
const { recordCompletion, getProgress, effectiveStreak } = require('../services/streakService');
router.use(requireAuth);
router.use((req, res, next) => {
  if (User.isChallengeReady(req.user)) return next();
  return res.status(403).json({
    success: false,
    message: 'Complete your profile and connect Telegram before starting daily challenges.',
    data: { redirect: User.isProfileComplete(req.user) ? '/settings' : '/profile' }
  });
});

router.get('/today', async (req, res, next) => {
  try {
    const daily = await assignForUser(req.user);
    const [today] = (await queryHistory(req.user._id)).filter((d) => String(d._id) === String(daily._id));
    res.json({ success: true, data: today });
  } catch (e) { next(e); }
});

router.get('/history', async (req, res, next) => {
  try { res.json({ success: true, data: await queryHistory(req.user._id, req.query) }); } catch (e) { next(e); }
});

router.post('/:id/complete', async (req, res, next) => {
  try {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.params.id))
      return res.status(400).json({ success: false, message: 'Invalid challenge id.' });
    const completedAt = new Date();
    const feedback = ['too_easy', 'ok', 'too_hard'].includes(req.body.feedback) ? req.body.feedback : undefined;
    // One atomic step: must belong to this user AND still be open => no double completion
    const daily = DailyChallenge.completeForUser(req.params.id, req.user._id, feedback, completedAt);
    if (!daily) {
      const exists = DailyChallenge.existsForUser(req.params.id, req.user._id);
      return exists ? res.status(409).json({ success: false, message: 'Already marked as completed.' })
                    : res.status(404).json({ success: false, message: 'Challenge not found.' });
    }
    const challenge = Challenge.findById(daily.challengeId);
    if (!challenge) throw new Error('Assigned challenge no longer exists.');
    const p = await recordCompletion(req.user._id, challenge, daily.completedAt);
    res.json({ success: true, message: 'Nice work! Streak updated.', data: { currentStreak: effectiveStreak(p), longestStreak: p.longestStreak } });
  } catch (e) { next(e); }
});
module.exports = router;
