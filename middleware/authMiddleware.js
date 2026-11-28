const User = require('../models/User');

// Loads the logged-in user (if any) so views can use `user`.
exports.loadUser = async (req, res, next) => {
  res.locals.user = null;
  if (req.session.userId) {
    const user = User.findById(req.session.userId);
    if (user) { req.user = user; res.locals.user = user; } else req.session.destroy(() => {});
  }
  next();
};
exports.requireAuth = (req, res, next) => {
  if (req.user) return next();
  if (req.originalUrl.startsWith('/api')) return res.status(401).json({ success: false, message: 'Please log in first.' });
  res.redirect('/login');
};
