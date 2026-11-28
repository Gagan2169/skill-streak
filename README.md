# Skill Streak

Personalized daily coding practice: resume import and preferences → Telegram connection → tailored daily question → completion → adaptive difficulty and streaks.

**Stack:** Node.js, Express, EJS, local SQLite database, express-session, node-cron, Telegram Bot API.

## Run locally
1. Install Node.js 18 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and set a long random `SESSION_SECRET` (for example, `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
4. Run `npm run seed` to add the challenge set. Seeding is safe to repeat.
5. Run `npm run dev` and open http://localhost:3000.
6. Run `npm test` for the unit tests.

The app creates `db/skillstreak.sqlite` automatically. Accounts, challenges, progress, and login sessions are stored there; no external database service is required. The database and its SQLite journal files are excluded from Git. Existing records from any previous external database are not imported.

## Deployment
- Set `SESSION_SECRET`, `APP_BASE_URL`, `TZ`, and `DELIVERY_TIME` in the hosting environment; set `NODE_ENV=production`.
- Use a persistent disk for the app's `db/` directory. Ephemeral storage will lose accounts and progress when the instance restarts or redeploys.
- Run one app instance because the daily scheduler runs inside the process and SQLite is a local file.
- Run `npm run seed` against the deployed persistent disk once. Set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_BOT_USERNAME` to enable Telegram linking and daily delivery.

## Telegram connection
1. In Telegram, chat with **@BotFather** → `/newbot` → copy the token into `TELEGRAM_BOT_TOKEN`; set `TELEGRAM_BOT_USERNAME`.
2. Restart the app. Long polling works locally without a public URL or webhook.
3. Create your account, complete your skills and preferences, then open Settings → **Generate secure link code** and send `/link CODE` to your bot. The chat id is saved only after verification; codes expire after 10 minutes and are stored hashed.

Daily questions stay locked until your profile is complete and Telegram is connected. The server must have a bot token configured for users to connect.

## Resume import and onboarding
On **Skills & goals**, upload a text-based resume PDF (up to 5 MB) to detect recognizable skills, programming language, role, and experience level. The PDF is processed in memory and never stored. Scanned/image-only and password-protected PDFs are not supported. Review the imported details, add or remove skills, and set your learning goal and preferred language. You can also complete the profile manually without uploading a resume. Once the profile is complete, connect Telegram in Settings to unlock daily questions.

## How it works
- **Streaks** (`services/streakService.js`): dates are calendar days in `TZ` (default Asia/Kolkata). Same-day completions count once; next day adds one; a gap restarts at one; the longest streak never decreases.
- **Recommendations** (`services/recommendationService.js`): target difficulty uses your selected level and recent adaptation; the picker prefers unseen problems, skills and role topics, your learning goal, and your language.
- **Adaptation** (`services/adaptationService.js`): the last 5 all completed (none "too hard") → one level harder; the last 3 all missed, or 2 of 3 "too hard" → one level easier. Your selected experience level is not changed automatically.
- **No duplicate daily assignments:** SQLite enforces one assignment per user and day. Completion and delivery claims update atomically.
- **Scheduler:** `DELIVERY_TIME` is evaluated in `TZ`. The development-only button and `POST /api/dev/generate-daily-challenge` can run the daily job manually outside production.

## Manual API checks
Use a client that preserves the session cookie.
1. `POST /api/auth/register` with `{"name":"Asha Rao","email":"asha@test.com","password":"password123","experienceLevel":"Beginner"}`.
2. `PUT /api/profile` with a learning goal and preferred language, then `PUT /api/profile/skills` with `{"skills":[{"name":"Arrays","level":"Beginner"}]}`.
3. Connect Telegram in Settings, then use `GET /api/challenges/today` and `POST /api/challenges/<_id>/complete` with `{"feedback":"ok"}`; repeating completion returns 409.
4. Check `GET /api/progress/stats` and `GET /api/challenges/history?status=completed`.
5. Register a second user and try completing the first user's challenge as that user; it should return 404. Wrong password returns 401; short password returns 400.
6. Run `POST /api/dev/generate-daily-challenge` twice; the user should still have only one challenge for that day.

## Implemented
Authentication, profile import, skills/goals, seeded challenges, role/skill-aware recommendations, adaptive difficulty, daily assignments and scheduler, Telegram delivery and secure linking, completion, streaks, dashboard, history filters, and settings.

**Optional future extensions:** email delivery, AI recommendations, solution verification, Telegram webhook mode, CSRF tokens, and per-user delivery time.
