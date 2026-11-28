const test = require('node:test');
const assert = require('node:assert/strict');
const { parseResume } = require('../services/resumeImportService');

test('imports skills, recognizes a role, and infers seniority from resume text', () => {
  const profile = [
    'Asha Rao',
    'Senior Backend Engineer',
    'About',
    'Experienced engineer',
    'Experience',
    'Senior Backend Engineer',
    'Example Company',
    'Core Competencies',
    'Python',
    'Data Structures and Algorithms',
    'Hash Tables',
    'Education'
  ].join('\n');

  assert.deepEqual(parseResume(profile, 'Beginner'), {
    roleTitle: 'Senior Backend Engineer',
    experienceLevel: 'Advanced',
    preferredLanguage: 'Python',
    skills: ['Python', 'Data Structures and Algorithms', 'Hashing']
  });
});

test('keeps the existing level when seniority cannot be inferred', () => {
  const profile = 'Profile\nSoftware Developer\nExperience\nSoftware Developer\nCompany\nSkills\nArrays';
  const imported = parseResume(profile, 'Intermediate');
  assert.equal(imported.experienceLevel, 'Intermediate');
  assert.equal(imported.roleTitle, 'Software Developer');
});

test('reports a client error when the pasted profile has no Skills section', () => {
  assert.throws(
    () => parseResume('Asha Rao\nSoftware Engineer\nExperience', 'Beginner'),
    (err) => err.status === 400 && /No recognizable skills found/.test(err.message)
  );
});

test('detects programming skills and language from profile text without a Skills heading', () => {
  const profile = [
    'Asha Rao',
    'Backend Developer',
    'Experience',
    'Built REST APIs with Node.js, TypeScript, and PostgreSQL'
  ].join('\n');
  const imported = parseResume(profile, 'Beginner');
  assert.equal(imported.roleTitle, 'Backend Developer');
  assert.equal(imported.preferredLanguage, 'TypeScript');
  assert.ok(imported.skills.includes('Node.js'));
  assert.ok(imported.skills.includes('PostgreSQL'));
});

test('reads common resume headings and keeps preferences available for review', () => {
  const resume = [
    'Asha Rao',
    'Junior Software Developer',
    'Work Experience',
    'Junior Software Developer',
    'Skills',
    'Python, REST APIs, Docker',
    'Education'
  ].join('\n');
  const imported = parseResume(resume, 'Advanced');
  assert.equal(imported.experienceLevel, 'Beginner');
  assert.equal(imported.preferredLanguage, 'Python');
  assert.deepEqual(imported.skills, ['Python', 'REST APIs', 'Docker']);
});
