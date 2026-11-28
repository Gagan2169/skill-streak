const { PDFParse } = require('pdf-parse');

async function extractResumePdf(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8 || buffer.indexOf('%PDF-') < 0) {
    const error = new Error('The uploaded file is not a valid PDF.');
    error.status = 400;
    throw error;
  }

  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    return result.text.replace(/^\s*--\s*\d+\s+of\s+\d+\s*--\s*$/gm, '').trim();
  } catch {
    const error = new Error('Could not read this PDF. Upload a valid, text-based, non-password-protected resume PDF.');
    error.status = 400;
    throw error;
  } finally {
    await parser.destroy();
  }
}

module.exports = { extractResumePdf };
