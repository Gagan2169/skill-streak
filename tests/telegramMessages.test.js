const test = require('node:test');
const assert = require('node:assert/strict');
const telegram = require('../services/telegramService');

test('formats a clear Telegram challenge and escapes user-controlled content', () => {
  const previousBaseUrl = process.env.APP_BASE_URL;
  process.env.APP_BASE_URL = 'https://skill.example';
  try {
    const message = telegram.formatChallenge({
      title: '<Arrays & "Trees">',
      topic: 'Graphs & Trees',
      difficulty: 'Intermediate',
      estimatedMinutes: 25,
      problemUrl: 'https://example.test/solve?a=1&b=2'
    });
    assert.match(message, /<b>SKILL STREAK  \/  DAILY PRACTICE<\/b>/);
    assert.match(message, /&lt;Arrays &amp; &quot;Trees&quot;&gt;/);
    assert.match(message, /Graphs &amp; Trees/);
    assert.match(message, /href="https:\/\/example\.test\/solve\?a=1&amp;b=2"/);
    assert.match(message, /href="https:\/\/skill\.example\/dashboard"/);
    assert.doesNotMatch(message, /🔥|🚀/);
  } finally {
    if (previousBaseUrl === undefined) delete process.env.APP_BASE_URL;
    else process.env.APP_BASE_URL = previousBaseUrl;
  }
});

test('rejects non-web challenge links rather than sending unsafe links', () => {
  assert.throws(() => telegram.formatChallenge({
    title: 'Example',
    topic: 'Arrays',
    difficulty: 'Beginner',
    estimatedMinutes: 10,
    problemUrl: 'javascript:alert(1)'
  }), /HTTP or HTTPS/);
});

test('sends bot messages as formatted HTML without previews', async () => {
  const previousFetch = global.fetch;
  const previousToken = process.env.TELEGRAM_BOT_TOKEN;
  let request;
  global.fetch = async (url, options) => {
    request = { url, body: JSON.parse(options.body) };
    return { json: async () => ({ ok: true, result: { message_id: 1 } }) };
  };
  process.env.TELEGRAM_BOT_TOKEN = 'test-token';
  try {
    await telegram.sendMessage('123', '<b>Test</b>');
    assert.equal(request.body.parse_mode, 'HTML');
    assert.equal(request.body.disable_web_page_preview, true);
  } finally {
    global.fetch = previousFetch;
    if (previousToken === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = previousToken;
  }
});
