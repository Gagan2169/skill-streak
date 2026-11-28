const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const GOALS = ['Coding interview preparation', 'Data Structures and Algorithms', 'Backend development', 'General programming improvement'];
const str = (v) => (typeof v === 'string' ? v.trim() : '');
const send = (res, errors) => res.status(400).json({ success: false, message: errors[0], errors });

exports.validateRegister = (req, res, next) => {
  const { name, email, password, experienceLevel } = req.body, e = [];
  if (str(name).length < 2) e.push('Name must be at least 2 characters.');
  if (!/^\S+@\S+\.\S+$/.test(str(email))) e.push('Enter a valid email address.');
  if (typeof password !== 'string' || password.length < 8) e.push('Password must be at least 8 characters.');
  if (!LEVELS.includes(experienceLevel)) e.push('Choose an experience level.');
  e.length ? send(res, e) : next();
};
exports.validateLogin = (req, res, next) =>
  str(req.body.email) && req.body.password ? next() : send(res, ['Email and password are required.']);

exports.validateProfile = (req, res, next) => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body))
    return send(res, ['Send valid profile preferences.']);
  const body = req.body;
  const has = (key) => Object.prototype.hasOwnProperty.call(body, key);
  const e = [];
  if (has('name') && str(body.name).length < 2) e.push('Name must be at least 2 characters.');
  if (has('preferredLanguage') && (!str(body.preferredLanguage) || str(body.preferredLanguage).length > 40))
    e.push('Preferred language must be between 1 and 40 characters.');
  if (has('experienceLevel') && !LEVELS.includes(body.experienceLevel)) e.push('Invalid experience level.');
  if (has('learningGoal') && !GOALS.includes(body.learningGoal)) e.push('Invalid learning goal.');
  if (has('roleTitle') && (typeof body.roleTitle !== 'string' || body.roleTitle.length > 160))
    e.push('Role title must be 160 characters or fewer.');
  if (has('telegramEnabled') && typeof body.telegramEnabled !== 'boolean')
    e.push('Telegram notifications must be enabled or disabled.');
  e.length ? send(res, e) : next();
};
exports.validateSkills = (req, res, next) => {
  const { skills } = req.body;
  if (!Array.isArray(skills) || skills.length > 30) return send(res, ['Send a list of up to 30 skills.']);
  const bad = skills.find((s) => !str(s.name) || str(s.name).length > 60 || !LEVELS.includes(s.level));
  bad ? send(res, ['Every skill needs a name (max 60 chars) and a level.']) : next();
};
