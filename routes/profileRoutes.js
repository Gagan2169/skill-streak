const router = require('express').Router();
const { requireAuth } = require('../middleware/authMiddleware');
const { validateProfile, validateSkills } = require('../middleware/validationMiddleware');
const { parseResume } = require('../services/resumeImportService');
const { extractResumePdf } = require('../services/resumePdfService');
const User = require('../models/User');
const multer = require('multer');
router.use(requireAuth);

const receiveResumePdf = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, callback) => {
    const isPdf = file.mimetype === 'application/pdf' || /\.pdf$/i.test(file.originalname);
    callback(isPdf ? null : new Error('Upload a PDF file.'), isPdf);
  }
}).single('resumePdf');

function uploadResumePdf(req, res, next) {
  receiveResumePdf(req, res, (error) => {
    if (!error) return next();
    const tooLarge = error.code === 'LIMIT_FILE_SIZE';
    res.status(tooLarge ? 413 : 400).json({
      success: false,
      message: tooLarge ? 'PDF must be 5 MB or smaller.' : error.message
    });
  });
}

router.get('/', (req, res) => res.json({ success: true, data: req.user }));

router.put('/', validateProfile, async (req, res, next) => {
  try {
    const { name, preferredLanguage, experienceLevel, learningGoal, roleTitle, telegramEnabled } = req.body;
    if (typeof name === 'string') req.user.name = name.trim();
    if (typeof preferredLanguage === 'string') req.user.preferredLanguage = preferredLanguage.trim();
    if (experienceLevel) req.user.experienceLevel = experienceLevel;
    if (learningGoal) req.user.learningGoal = learningGoal;
    if (typeof roleTitle === 'string') req.user.roleTitle = roleTitle.trim().slice(0, 160);
    if (typeof telegramEnabled === 'boolean') req.user.notificationPreferences.telegram = telegramEnabled;
    User.save(req.user);
    res.json({ success: true, message: 'Preferences saved.', data: req.user });
  } catch (e) { next(e); }
});

router.put('/skills', validateSkills, async (req, res, next) => {
  try {
    req.user.skills = req.body.skills.map((s) => ({ name: s.name.trim(), level: s.level }));
    User.save(req.user);
    res.json({ success: true, message: 'Skills saved.', data: req.user.skills });
  } catch (e) { next(e); }
});

router.post('/import-resume', uploadResumePdf, async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'Choose your resume PDF first.' });
    const profileText = await extractResumePdf(req.file.buffer);
    const imported = parseResume(profileText, req.user.experienceLevel);
    req.user.skills = imported.skills.map((name) => ({ name, level: imported.experienceLevel }));
    req.user.experienceLevel = imported.experienceLevel;
    if (imported.roleTitle) req.user.roleTitle = imported.roleTitle;
    if (imported.preferredLanguage) req.user.preferredLanguage = imported.preferredLanguage;
    req.user.profileImportedAt = new Date();
    User.save(req.user);
    res.json({
      success: true,
      message: `Imported ${imported.skills.length} skills${imported.roleTitle ? ` and role "${imported.roleTitle}"` : ''}. Review your profile details.`,
      data: { reload: true }
    });
  } catch (e) { next(e); }
});
module.exports = router;
