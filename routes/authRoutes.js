const router = require('express').Router();
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const { validateRegister, validateLogin } = require('../middleware/validationMiddleware');

// Slows down password guessing and signup spam
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please wait a few minutes and try again.' } });

const startSession = (req, user) => new Promise((resolve, reject) =>
  req.session.regenerate((err) => { if (err) return reject(err); req.session.userId = String(user._id); resolve(); }));

router.post('/register', limiter, validateRegister, async (req, res, next) => {
  try {
    const { name, email, password, experienceLevel } = req.body;
    if (User.findByEmail(email.trim().toLowerCase()))
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    const user = User.create({ name: name.trim(), email, experienceLevel,
      passwordHash: await bcrypt.hash(password, 12) });
    await startSession(req, user);
    res.status(201).json({ success: true, message: 'Account created.', data: { redirect: '/profile' } });
  } catch (e) { next(e); }
});

router.post('/login', limiter, validateLogin, async (req, res, next) => {
  try {
    const user = User.findByEmail(String(req.body.email).trim().toLowerCase());
    // Same message for unknown email and wrong password
    if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash)))
      return res.status(401).json({ success: false, message: 'Incorrect email or password.' });
    await startSession(req, user);
    res.json({ success: true, message: 'Logged in.', data: { redirect: '/dashboard' } });
  } catch (e) { next(e); }
});

router.post('/logout', (req, res) => req.session.destroy(() => { res.clearCookie('connect.sid'); res.json({ success: true, message: 'Logged out.', data: { redirect: '/' } }); }));
module.exports = router;
