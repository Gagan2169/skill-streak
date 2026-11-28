const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const HEADINGS = new Set([
  'about', 'summary', 'professional summary', 'experience', 'work experience', 'employment',
  'education', 'licenses & certifications', 'certifications', 'projects', 'skills', 'core competencies',
  'technical skills', 'core skills', 'technical competencies', 'volunteer experience',
  'courses', 'honors & awards', 'languages', 'interests', 'contact', 'publications'
]);
const SKILL_ALIASES = new Map([
  ['arrays', 'Arrays'], ['array', 'Arrays'],
  ['strings', 'Strings'], ['string', 'Strings'],
  ['hashing', 'Hashing'], ['hash table', 'Hashing'], ['hash tables', 'Hashing'], ['hash maps', 'Hashing'],
  ['linked lists', 'Linked Lists'], ['linked list', 'Linked Lists'],
  ['stacks and queues', 'Stacks and Queues'], ['stacks', 'Stacks and Queues'], ['queues', 'Stacks and Queues'],
  ['binary search', 'Binary Search'],
  ['trees', 'Trees'], ['binary trees', 'Trees'],
  ['graphs', 'Graphs'], ['graph theory', 'Graphs'],
  ['dynamic programming', 'Dynamic Programming'], ['dp', 'Dynamic Programming'],
  ['python', 'Python'], ['python (programming language)', 'Python'],
  ['java', 'Java'], ['javascript', 'JavaScript'], ['typescript', 'TypeScript'],
  ['c', 'C'], ['c++', 'C++'], ['c#', 'C#'], ['go', 'Go'], ['rust', 'Rust'],
  ['sql', 'SQL'], ['react', 'React'], ['node.js', 'Node.js'], ['nodejs', 'Node.js'],
  ['express.js', 'Express.js'], ['express', 'Express.js'], ['django', 'Django'], ['flask', 'Flask'],
  ['mongodb', 'MongoDB'], ['postgresql', 'PostgreSQL'], ['aws', 'AWS'], ['docker', 'Docker'],
  ['git', 'Git'], ['rest api', 'REST APIs'], ['rest apis', 'REST APIs'],
  ['software development', 'Software Development'], ['data structures and algorithms', 'Data Structures and Algorithms']
]);
const ROLE_PATTERN = /\b(engineer|developer|analyst|scientist|architect|designer|manager|consultant|administrator|specialist|intern|researcher|product owner|founder|technical lead)\b/i;
const LANGUAGE_SKILLS = ['Python', 'JavaScript', 'TypeScript', 'Java', 'C++', 'C#', 'C', 'Go', 'Rust', 'SQL', 'PHP', 'Ruby', 'Kotlin', 'Swift', 'R', 'Dart', 'Scala', 'Bash'];
const LANGUAGE_ALIASES = new Map([
  ['python', 'Python'], ['python (programming language)', 'Python'],
  ['javascript', 'JavaScript'], ['js', 'JavaScript'], ['typescript', 'TypeScript'], ['ts', 'TypeScript'],
  ['java', 'Java'], ['c++', 'C++'], ['cpp', 'C++'], ['c#', 'C#'], ['c sharp', 'C#'], ['c', 'C'],
  ['go', 'Go'], ['golang', 'Go'], ['rust', 'Rust'], ['sql', 'SQL'], ['php', 'PHP'],
  ['ruby', 'Ruby'], ['kotlin', 'Kotlin'], ['swift', 'Swift'], ['r', 'R'], ['dart', 'Dart'],
  ['scala', 'Scala'], ['bash', 'Bash'], ['shell scripting', 'Bash']
]);

function importError(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

function cleanSkill(value) {
  return value.trim().replace(/^[\s•·|,;]+|[\s•·|,;]+$/g, '').replace(/\s+\(\d+\s+endorsements?\)$/i, '').trim();
}

function findSkills(lines) {
  const start = lines.findIndex((line) => /^(?:(?:technical|core)\s+)?(?:skills|competencies)(?:\s*\(\d+\))?$/i.test(line.trim()));
  const values = [];
  if (start >= 0) {
    for (const line of lines.slice(start + 1)) {
      if (HEADINGS.has(line.trim().toLowerCase())) break;
      for (const raw of line.split(/[,;|•·]/)) {
        const value = cleanSkill(raw);
        if (value && value.length <= 60) values.push(SKILL_ALIASES.get(value.toLowerCase()) || value);
      }
    }
  }
  if (!values.length) {
    const text = lines.join('\n').toLowerCase();
    for (const [alias, skill] of SKILL_ALIASES) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`(^|[^a-z0-9+#])${escaped}($|[^a-z0-9+#])`, 'i').test(text)) values.push(skill);
    }
  }
  return [...new Set(values)].slice(0, 30);
}

function findPreferredLanguage(lines, skills) {
  const skillLanguage = skills.find((skill) => LANGUAGE_SKILLS.includes(skill));
  if (skillLanguage) return skillLanguage;

  const text = lines.join('\n');
  for (const [alias, language] of LANGUAGE_ALIASES) {
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(^|[^a-z0-9+#])${escaped}($|[^a-z0-9+#])`, 'i').test(text)) return language;
  }
  return '';
}

function findRole(lines) {
  const experience = lines.findIndex((line) => /^(?:work\s+)?experience$|^employment$/i.test(line.trim()));
  const candidates = [];
  if (experience >= 0) candidates.push(...lines.slice(experience + 1, experience + 16));
  candidates.push(...lines.slice(1, experience >= 0 ? experience : 12));
  return candidates.map((line) => line.trim().replace(/^[•·-]\s*/, ''))
    .find((line) => line.length <= 160 && ROLE_PATTERN.test(line)) || '';
}

function inferLevel(text, role, fallbackLevel) {
  if (/\b(senior|sr\.?|lead|staff|principal|manager|director|architect)\b/i.test(role)) return 'Advanced';
  if (/\b(intern|junior|jr\.?|entry[- ]level|graduate|trainee)\b/i.test(role)) return 'Beginner';
  const years = text.match(/\b(\d{1,2})\+?\s+years?\s+(?:of\s+)?(?:professional\s+)?experience\b/i);
  if (years) {
    const count = Number(years[1]);
    if (count >= 6) return 'Advanced';
    if (count >= 2) return 'Intermediate';
    return 'Beginner';
  }
  return LEVELS.includes(fallbackLevel) ? fallbackLevel : 'Beginner';
}

function parseResume(text, fallbackLevel) {
  if (typeof text !== 'string' || !text.trim() || text.length > 20000) {
    throw importError('The resume contains no readable text or exceeds 20,000 characters.');
  }
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const skills = findSkills(lines);
  if (!skills.length) throw importError('No recognizable skills found. Add a skills section to your resume or enter skills manually.');

  const roleTitle = findRole(lines);
  const experienceLevel = inferLevel(text, roleTitle, fallbackLevel);
  const preferredLanguage = findPreferredLanguage(lines, skills);
  return { roleTitle, experienceLevel, preferredLanguage, skills };
}

module.exports = { parseResume };
