const crypto = require('crypto');
const User = require('../models/User');
const token = () => process.env.TELEGRAM_BOT_TOKEN;
const isConfigured = () => !!token() && !token().startsWith('your_');
const hash = (c) => crypto.createHash('sha256').update(c).digest('hex');
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

async function api(method, body) {
  const res = await fetch(`https://api.telegram.org/bot${token()}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json.description || 'Telegram API error');
  return json.result;
}
const sendMessage = (chatId, text) => api('sendMessage', {
  chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true
});

function formatChallenge(c) {
  const problemUrl = new URL(c.problemUrl);
  if (!['http:', 'https:'].includes(problemUrl.protocol)) throw new Error('Challenge URL must use HTTP or HTTPS.');
  const dashboardUrl = process.env.APP_BASE_URL ? new URL('/dashboard', process.env.APP_BASE_URL) : null;
  if (dashboardUrl && !['http:', 'https:'].includes(dashboardUrl.protocol))
    throw new Error('APP_BASE_URL must use HTTP or HTTPS.');
  const dashboardAction = dashboardUrl
    ? `<a href="${escapeHtml(dashboardUrl.toString())}">Open your dashboard</a>`
    : 'Open Skill Streak to record your completion.';
  return [
    '<b>SKILL STREAK  /  DAILY PRACTICE</b>',
    '',
    `<b>${escapeHtml(c.title)}</b>`,
    '',
    `<b>Topic</b>  ${escapeHtml(c.topic)}`,
    `<b>Difficulty</b>  ${escapeHtml(c.difficulty)}`,
    `<b>Estimated time</b>  ${escapeHtml(c.estimatedMinutes)} minutes`,
    '',
    `<a href="${escapeHtml(problemUrl.toString())}">Open today's question</a>`,
    dashboardAction,
    '',
    "<i>Complete today's question to keep your practice moving forward.</i>"
  ].join('\n');
}

// Step 1 of linking: dashboard creates a short-lived one-time code (only its hash is stored).
async function createLinkCode(user) {
  const code = crypto.randomBytes(4).toString('hex').toUpperCase();
  user.telegramLink = { codeHash: hash(code), expiresAt: new Date(Date.now() + 10 * 60 * 1000) };
  User.save(user);
  return code;
}

// Step 2: user sends "/link CODE" to the bot; only now is the chat id stored as verified.
async function handleUpdate(msg) {
  const chatId = String(msg.chat.id);
  const text = (msg.text || '').trim();
  if (text.startsWith('/link')) {
    const code = text.match(/^\/link(?:@\w+)?\s+([a-f0-9]{8})$/i)?.[1];
    const user = code && User.claimTelegramLink(hash(code.toUpperCase()), chatId);
    if (!user) return sendMessage(chatId, [
      '<b>Link code not accepted</b>',
      '',
      'This code is invalid or has expired. Open Skill Streak settings and generate a new code, then try again.'
    ].join('\n'));
    return sendMessage(chatId, [
      '<b>Telegram connected</b>',
      '',
      `Hello, ${escapeHtml(user.name)}. Your personalized daily practice updates will arrive in this chat.`
    ].join('\n'));
  }
  return sendMessage(chatId, [
    '<b>Welcome to Skill Streak</b>',
    '',
    'Connect this chat to your learning profile to receive personalized daily coding questions.',
    '',
    '<b>To get started</b>',
    '1. Complete your profile in the Skill Streak app.',
    '2. Open Telegram settings and generate a one-time link code.',
    '3. Send the code here using:',
    '<code>/link YOURCODE</code>',
    '',
    '<i>Link codes expire after 10 minutes.</i>'
  ].join('\n'));
}

// Long polling: works on localhost with no public URL / webhook needed.
async function startPolling() {
  if (!isConfigured()) return console.log('Telegram not configured - bot messaging is disabled.');
  console.log('Telegram bot polling started');
  let offset = 0;
  (async function loop() {
    try {
      const updates = await api('getUpdates', { offset, timeout: 25 });
      for (const u of updates) {
        offset = u.update_id + 1;
        if (u.message) await handleUpdate(u.message).catch((e) => console.error('Telegram handler:', e.message));
      }
      setImmediate(loop);
    } catch (e) {
      console.error('Telegram polling error:', e.message);
      setTimeout(loop, 10000);
    }
  })();
}
module.exports = { isConfigured, sendMessage, formatChallenge, createLinkCode, startPolling };
