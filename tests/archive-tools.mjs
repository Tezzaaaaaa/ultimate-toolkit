import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { ARCHIVE_LIMITS, createZip, extractZipEntry, inspectZip, sanitizeArchivePath, zipSignature } from '../src/archive/archive-tools.js';

const input = name => Object.defineProperties(new Blob(['archive test payload']), { name: { value: name } });
const paths = [
  ['../secret.txt', 'secret.txt'],
  ['folder\\..\\report.txt', 'folder/report.txt'],
  ['/root/file.txt', 'root/file.txt'],
  ['C:\\temp\\a.txt', 'C_/temp/a.txt'],
  ['', 'file']
];
for (const [source, expected] of paths) assert.equal(sanitizeArchivePath(source), expected);
assert.equal(zipSignature(new Uint8Array([0x50, 0x4b, 0x03, 0x04])), true);
assert.equal(zipSignature(new Uint8Array([0, 0, 0, 0])), false);
await assert.rejects(() => createZip([]), /at least one/);
await assert.rejects(() => createZip(Array.from({ length: ARCHIVE_LIMITS.maxEntries + 1 }, (_, i) => input(`${i}.txt`))), /at most 1000/);
const tooLarge = Object.defineProperties(new Blob(['x']), { name: { value: 'large.bin' }, size: { value: ARCHIVE_LIMITS.maxFileBytes + 1 } });
await assert.rejects(() => createZip([tooLarge]), /100 MB each/);

const progress = [];
const created = await createZip([input('report.txt'), input('REPORT.txt'), input('../escaped.txt')], (percent, file) => progress.push([percent, file]));
assert.ok(created.size > 0);
assert.equal(created.entries, 3);
assert.ok(progress.length > 0);
assert.equal(zipSignature(created.bytes), true);
const inspected = await inspectZip(created.bytes);
assert.equal(inspected.entries.length, 3);
assert.deepEqual(inspected.entries.map(item => item.safePath), ['report.txt', 'REPORT (2).txt', 'escaped.txt']);
const extracted = await extractZipEntry(inspected.entries[0].entry);
assert.equal(new TextDecoder().decode(extracted), 'archive test payload');
const lyingDirectory = await inspectZip(created.bytes);
lyingDirectory.entries[0].entry._data.uncompressedSize = 1;
await assert.rejects(() => extractZipEntry(lyingDirectory.entries[0].entry), /exceeded the ZIP directory size/);

const traversal = new JSZip();
traversal.file('../outside.txt', 'safe bytes');
const traversalBytes = await traversal.generateAsync({ type: 'uint8array' });
const traversalArchive = await inspectZip(traversalBytes);
assert.equal(traversalArchive.entries[0].safePath, 'outside.txt');
assert.equal(new TextDecoder().decode(await extractZipEntry(traversalArchive.entries[0].entry)), 'safe bytes');
await assert.rejects(() => inspectZip(new Uint8Array([1, 2, 3, 4])), /ZIP signature/);
await assert.rejects(() => inspectZip({ size: ARCHIVE_LIMITS.maxInputBytes + 1, arrayBuffer() { throw new Error('should not read oversized input'); } }), /100 MB or smaller/);
await assert.rejects(() => inspectZip(null), /Choose a ZIP file/);
await assert.rejects(() => extractZipEntry(null), /Choose a file entry/);

const broken = new JSZip();
broken.file('bad.txt', 'CRC-protected payload');
const brokenBytes = await broken.generateAsync({ type: 'uint8array', compression: 'STORE' });
const brokenArchive = await inspectZip(brokenBytes);
const localHeader = brokenBytes.findIndex((value, index) => value === 0x50 && brokenBytes[index + 1] === 0x4b && brokenBytes[index + 2] === 0x03 && brokenBytes[index + 3] === 0x04);
assert.ok(localHeader >= 0);
const nameLength = brokenBytes[localHeader + 26] | (brokenBytes[localHeader + 27] << 8);
const extraLength = brokenBytes[localHeader + 28] | (brokenBytes[localHeader + 29] << 8);
brokenBytes[localHeader + 30 + nameLength + extraLength] ^= 1;
await assert.rejects(() => extractZipEntry(brokenArchive.entries[0].entry), /CRC check/);

console.log('ZIP creation, reopening, path safety, limits, extraction size and CRC verification passed.');
