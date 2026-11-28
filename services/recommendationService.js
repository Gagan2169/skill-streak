const Challenge = require('../models/Challenge');
const DailyChallenge = require('../models/DailyChallenge');
const { difficultyOffset } = require('./adaptationService');
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

// Which topics each learning goal prefers (small bonus in the score)
const GOAL_TOPICS = {
  'Coding interview preparation': ['Arrays', 'Strings', 'Hashing', 'Trees', 'Graphs', 'Dynamic Programming'],
  'Data Structures and Algorithms': ['Linked Lists', 'Stacks and Queues', 'Trees', 'Graphs', 'Binary Search'],
  'Backend development': ['Hashing', 'Strings', 'Stacks and Queues'],
  'General programming improvement': []
};
const ROLE_TOPICS = [
  { match: /backend|back-end|api|server/i, topics: ['Hashing', 'Strings', 'Stacks and Queues'] },
  { match: /frontend|front-end|web developer/i, topics: ['Strings', 'Arrays'] },
  { match: /data scientist|machine learning/i, topics: ['Arrays', 'Hashing', 'Dynamic Programming'] },
  { match: /analyst/i, topics: ['Arrays', 'Hashing'] },
  { match: /software engineer|software developer|programmer/i, topics: ['Arrays', 'Strings', 'Trees', 'Graphs', 'Dynamic Programming'] }
];
const clamp = (i) => Math.max(0, Math.min(LEVELS.length - 1, i));

/** Rule-based picker. Swap this function later for an AI model without touching callers. */
async function pickChallenge(user) {
  const offset = await difficultyOffset(user._id);
  const target = clamp(LEVELS.indexOf(user.experienceLevel) + offset);
  const all = Challenge.findActive();
  if (!all.length) return null;

  const seenIds = new Set(DailyChallenge.seenChallengeIds(user._id).map(String));
  const skills = (user.skills || []).map((s) => s.name.toLowerCase());
  const goalTopics = GOAL_TOPICS[user.learningGoal] || [];
  const roleTopics = ROLE_TOPICS.find((role) => role.match.test(user.roleTitle || ''))?.topics || [];

  const langOk = (c) => !c.supportedLanguages.length || c.supportedLanguages.includes(user.preferredLanguage);
  const score = (c) => {
    let s = 0;
    if (skills.some((k) => k.includes(c.topic.toLowerCase()) || c.topic.toLowerCase().includes(k))) s += 3; // user listed this topic
    if (goalTopics.includes(c.topic)) s += 1;
    if (roleTopics.includes(c.topic)) s += 2;
    return s + Math.random() * 0.5; // random tie-break for variety
  };

  // Try levels from the target outward (target, then nearest others); prefer unseen problems at each level.
  const order = [target, ...[1, 2].flatMap((d) => [target - d, target + d]).filter((i) => i >= 0 && i < 3)];
  for (const lvl of order) {
    const atLevel = all.filter((c) => c.difficulty === LEVELS[lvl] && langOk(c));
    const fresh = atLevel.filter((c) => !seenIds.has(String(c._id)));
    const pool = fresh.length ? fresh : atLevel; // reuse only when nothing new is left
    if (pool.length) return pool.sort((a, b) => score(b) - score(a))[0];
  }
  return null;
}
module.exports = { pickChallenge, GOAL_TOPICS, ROLE_TOPICS };
