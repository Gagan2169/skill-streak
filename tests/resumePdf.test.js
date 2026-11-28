const test = require('node:test');
const assert = require('node:assert/strict');
const { extractResumePdf } = require('../services/resumePdfService');
const { parseResume } = require('../services/resumeImportService');

function createPdf(lines) {
  const stream = `BT /F1 12 Tf 72 720 Td ${lines.map((line, index) =>
    `${index ? '0 -18 Td ' : ''}(${line}) Tj`
  ).join(' ')} ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let index = 0; index < objects.length; index++) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf);
}

test('extracts profile data from a PDF resume', async () => {
  const pdf = createPdf([
    'Asha Rao',
    'Senior Backend Engineer',
    'Skills',
    'Python',
    'Node.js',
    'PostgreSQL'
  ]);
  const text = await extractResumePdf(pdf);
  const imported = parseResume(text, 'Beginner');
  assert.equal(imported.roleTitle, 'Senior Backend Engineer');
  assert.equal(imported.experienceLevel, 'Advanced');
  assert.equal(imported.preferredLanguage, 'Python');
  assert.deepEqual(imported.skills, ['Python', 'Node.js', 'PostgreSQL']);
});

test('rejects uploads without a PDF signature', async () => {
  await assert.rejects(
    extractResumePdf(Buffer.from('not a pdf')),
    (error) => error.status === 400 && /valid PDF/.test(error.message)
  );
});
