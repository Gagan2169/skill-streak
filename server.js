require('dotenv').config();

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.startsWith('replace_')) {
  console.error('\nMissing environment variable: SESSION_SECRET\nCopy .env.example to .env and set a long random secret (see README.md > Setup).\n');
  process.exit(1);
}
process.env.TZ = process.env.TZ || 'Asia/Kolkata';

const express = require('express');
const session = require('express-session');
const path = require('path');
const { connectDB } = require('./config/db');
const SQLiteSessionStore = require('./middleware/sqliteSessionStore');
const { loadUser, requireAuth } = require('./middleware/authMiddleware');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

connectDB();
const app = express();
const isProd = process.env.NODE_ENV === 'production';
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
if (isProd) app.set('trust proxy', 1);
app.use(express.json({ limit: '50kb' }));
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: process.env.SESSION_SECRET, resave: false, saveUninitialized: false,
  store: new SQLiteSessionStore(),
  cookie: { httpOnly: true, sameSite: 'lax', secure: isProd && process.env.APP_BASE_URL?.startsWith('https'), maxAge: 7 * 24 * 3600 * 1000 }
}));
app.use((req, res, next) => loadUser(req, res, next).catch(next));

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/profile', require('./routes/profileRoutes'));
app.use('/api/challenges', require('./routes/challengeRoutes'));
app.use('/api/telegram', require('./routes/telegramRoutes'));
app.use('/api', require('./routes/dashboardRoutes'));
if (!isProd) app.use('/api/dev', require('./routes/devRoutes')); // disabled in production
app.use('/', require('./routes/pageRoutes'));
app.use(notFound);
app.use(errorHandler);

app.listen(process.env.PORT || 3000, () => console.log(`Skill Streak running at http://localhost:${process.env.PORT || 3000}`));
require('./jobs/dailyChallengeJob').startJob();
require('./services/telegramService').startPolling();
