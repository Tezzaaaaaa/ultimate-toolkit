import assert from 'node:assert/strict';
import { PDFDocument, degrees } from 'pdf-lib';
import {
  hasPdfSignature, parsePageRanges, mergePdfs, extractPdfPages, rotatePdfPages,
  addPdfPageNumbers, addPdfWatermark, inspectPdf
} from '../src/pdf/pdf-tools.js';

const source = await PDFDocument.create();
source.setTitle('Three pages'); source.setAuthor('Test suite');
source.addPage([300, 400]); source.addPage([500, 700]); source.addPage([400, 300]);
const original = new Uint8Array(await source.save());
assert.equal(hasPdfSignature(original), true);
assert.equal(hasPdfSignature(new TextEncoder().encode('not a pdf')), false);
assert.deepEqual(parsePageRanges('1-2, 3, 2', 3), [0, 1, 2]);
assert.deepEqual(parsePageRanges('3,1', 3), [0, 2]);
assert.throws(() => parsePageRanges('', 3), /Enter page/);
assert.throws(() => parsePageRanges('1-4', 3), /between 1 and 3/);
assert.throws(() => parsePageRanges('3-1', 3), /low to high/);
assert.throws(() => parsePageRanges('1,x', 3), /Invalid page/);

const mergedBytes = await mergePdfs([original, original]);
const merged = await PDFDocument.load(mergedBytes);
assert.equal(merged.getPageCount(), 6);
const extracted = await extractPdfPages(original, '3,1-2');
const extractedDoc = await PDFDocument.load(extracted.bytes);
assert.equal(extracted.pageCount, 3);
assert.equal(extracted.sourcePageCount, 3);
assert.equal(extractedDoc.getPageCount(), 3);
const twoPages = await extractPdfPages(original, '1,3');
assert.equal((await PDFDocument.load(twoPages.bytes)).getPageCount(), 2);
const rotatedBytes = await rotatePdfPages(original, '2', 90);
const rotated = await PDFDocument.load(rotatedBytes);
assert.equal(rotated.getPageCount(), 3);
assert.equal(rotated.getPage(1).getRotation().angle, 90);
assert.equal(rotated.getPage(0).getRotation().angle, 0);
const numbered = await PDFDocument.load(await addPdfPageNumbers(original, { prefix: 'Page ', size: 12 }));
assert.equal(numbered.getPageCount(), 3);
const marked = await PDFDocument.load(await addPdfWatermark(original, 'CONFIDENTIAL'));
assert.equal(marked.getPageCount(), 3);
assert.equal((await inspectPdf(original)).pages, 3);
assert.equal((await inspectPdf(original)).title, 'Three pages');
assert.deepEqual((await inspectPdf(original)).pageSizes.map(x => x.orientation), ['portrait', 'portrait', 'landscape']);
await assert.rejects(() => mergePdfs([new TextEncoder().encode('bad'), original]), /signature/);
await assert.rejects(() => mergePdfs(Array(21).fill(original)), /20 PDFs/);
await assert.rejects(() => extractPdfPages(new TextEncoder().encode('broken'), '1'), /signature/);
await assert.rejects(() => addPdfWatermark(original, '   '), /watermark text/);
await assert.rejects(() => rotatePdfPages(original, '', 45), /rotation/);
console.log('PDF signature, page-range, merge, extraction, rotation, numbering, watermark and metadata checks passed.');
