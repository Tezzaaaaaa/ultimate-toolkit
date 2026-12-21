import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';

export const PDF_LIMITS = Object.freeze({ perFileBytes: 100 * 1024 * 1024, totalBytes: 150 * 1024 * 1024, maxFiles: 20, filesForMerge: 2 });

export function hasPdfSignature(bytes) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return view.length >= 5 && String.fromCharCode(...view.subarray(0, 5)) === '%PDF-';
}

export function parsePageRanges(specification, pageCount) {
  const text = String(specification ?? '').trim();
  if (!text) throw new Error('Enter page numbers or ranges, such as 1-3,5.');
  if (!Number.isInteger(pageCount) || pageCount < 1) throw new Error('This PDF has no readable pages.');
  const selected = new Set();
  for (const part of text.split(',')) {
    const range = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part.trim());
    if (!range) throw new Error(`Invalid page selection: “${part.trim()}”. Use values like 1, 3-5.`);
    const start = Number(range[1]);
    const end = Number(range[2] || start);
    if (start < 1 || end < start || end > pageCount) throw new Error(`Pages must be between 1 and ${pageCount}; ranges must go from low to high.`);
    for (let page = start; page <= end; page++) selected.add(page - 1);
  }
  return [...selected].sort((a, b) => a - b);
}

async function loadPdf(source) {
  const bytes = source instanceof Uint8Array ? source : new Uint8Array(await source.arrayBuffer());
  if (!hasPdfSignature(bytes)) throw new Error('This file does not have a PDF signature. Choose a valid PDF document.');
  if (bytes.byteLength > PDF_LIMITS.perFileBytes) throw new Error('This PDF is larger than the 100 MB per-file limit.');
  try { return await PDFDocument.load(bytes); }
  catch (error) { throw new Error(`The PDF could not be opened. It may be damaged, encrypted or unsupported. ${error?.message || ''}`.trim()); }
}

async function validatedSave(document, expectedPages) {
  const bytes = await document.save({ useObjectStreams: true });
  if (!hasPdfSignature(bytes)) throw new Error('The generated document failed PDF signature validation.');
  const reopened = await PDFDocument.load(bytes);
  if (reopened.getPageCount() !== expectedPages) throw new Error('The generated document failed page-count validation.');
  return bytes;
}

export async function mergePdfs(files) {
  if (!Array.isArray(files) || files.length < PDF_LIMITS.filesForMerge) throw new Error('Select at least two PDFs to merge.');
  if (files.length > PDF_LIMITS.maxFiles || files.reduce((total, file) => total + (file.size ?? file.byteLength ?? file.length ?? 0), 0) > PDF_LIMITS.totalBytes) throw new Error('Merge is limited to 20 PDFs and 150 MB total.');
  const output = await PDFDocument.create();
  for (const file of files) {
    const pdf = await loadPdf(file);
    const pages = await output.copyPages(pdf, pdf.getPageIndices());
    pages.forEach(page => output.addPage(page));
  }
  return validatedSave(output, output.getPageCount());
}

export async function extractPdfPages(file, ranges) {
  const source = await loadPdf(file);
  const indices = parsePageRanges(ranges, source.getPageCount());
  const output = await PDFDocument.create();
  const pages = await output.copyPages(source, indices);
  pages.forEach(page => output.addPage(page));
  const bytes = await validatedSave(output, indices.length);
  return { bytes, pageCount: indices.length, sourcePageCount: source.getPageCount() };
}

export async function rotatePdfPages(file, ranges, angle) {
  const source = await loadPdf(file);
  const selected = ranges.trim() ? new Set(parsePageRanges(ranges, source.getPageCount())) : new Set(source.getPageIndices());
  const rotation = Number(angle);
  if (![90, 180, 270].includes(rotation)) throw new Error('Choose a clockwise rotation of 90°, 180° or 270°.');
  source.getPages().forEach((page, index) => {
    if (!selected.has(index)) return;
    page.setRotation(degrees((page.getRotation().angle + rotation) % 360));
  });
  return validatedSave(source, source.getPageCount());
}

export async function addPdfPageNumbers(file, options = {}) {
  const pdf = await loadPdf(file);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const size = Math.max(8, Math.min(24, Number(options.size) || 11));
  const prefix = String(options.prefix || '');
  pdf.getPages().forEach((page, index) => {
    const { width } = page.getSize();
    const text = `${prefix}${index + 1}`;
    const textWidth = font.widthOfTextAtSize(text, size);
    page.drawText(text, { x: Math.max(12, (width - textWidth) / 2), y: 18, size, font, color: rgb(0.28, 0.3, 0.35) });
  });
  return validatedSave(pdf, pdf.getPageCount());
}

export async function addPdfWatermark(file, label, options = {}) {
  const text = String(label || '').trim();
  if (!text) throw new Error('Enter watermark text.');
  if (text.length > 120) throw new Error('Watermark text must be 120 characters or fewer.');
  const pdf = await loadPdf(file);
  const font = await pdf.embedFont(StandardFonts.HelveticaBold);
  const size = Math.max(14, Math.min(96, Number(options.size) || 42));
  pdf.getPages().forEach(page => {
    const { width, height } = page.getSize();
    const textWidth = font.widthOfTextAtSize(text, size);
    page.drawText(text, {
      x: Math.max(12, (width - textWidth) / 2), y: height / 2,
      size, font, color: rgb(0.35, 0.37, 0.42), opacity: 0.22,
      rotate: degrees(45)
    });
  });
  return validatedSave(pdf, pdf.getPageCount());
}

export async function inspectPdf(file) {
  const pdf = await loadPdf(file);
  return {
    pages: pdf.getPageCount(),
    title: pdf.getTitle() || '',
    author: pdf.getAuthor() || '',
    subject: pdf.getSubject() || '',
    creator: pdf.getCreator() || '',
    producer: pdf.getProducer() || '',
    creationDate: pdf.getCreationDate()?.toISOString() || '',
    modificationDate: pdf.getModificationDate()?.toISOString() || '',
    pageSizes: pdf.getPages().map((page, index) => {
      const { width, height } = page.getSize();
      return { page: index + 1, width: Math.round(width * 100) / 100, height: Math.round(height * 100) / 100, orientation: width > height ? 'landscape' : width < height ? 'portrait' : 'square' };
    })
  };
}
