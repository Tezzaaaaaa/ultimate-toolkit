import JSZip from 'jszip';

export const ARCHIVE_LIMITS = Object.freeze({ maxInputBytes: 100 * 1024 * 1024, maxFileBytes: 100 * 1024 * 1024, maxTotalBytes: 300 * 1024 * 1024, maxEntries: 1000 });

export function zipSignature(bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return data.length >= 4 && data[0] === 0x50 && data[1] === 0x4b && [[0x03, 0x04], [0x05, 0x06], [0x07, 0x08]].some(([a, b]) => data[2] === a && data[3] === b);
}

export function sanitizeArchivePath(input) {
  const segments = String(input || 'file').replace(/\\/g, '/').split('/')
    .filter(segment => segment && segment !== '.' && segment !== '..')
    .map(segment => segment.replace(/[\u0000-\u001f<>:"|?*]/g, '_').replace(/[. ]+$/g, '_'));
  return segments.length ? segments.join('/') : 'file';
}

function byteLength(file) { return Number(file?.size ?? file?.byteLength ?? file?.length ?? 0); }

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export async function createZip(files, onProgress = () => {}) {
  if (!Array.isArray(files) || !files.length) throw new Error('Choose at least one file to archive.');
  if (files.length > ARCHIVE_LIMITS.maxEntries) throw new Error(`An archive can contain at most ${ARCHIVE_LIMITS.maxEntries} files.`);
  if (files.some(file => !file || (typeof file.arrayBuffer !== 'function' && !(file instanceof Uint8Array) && !(file instanceof ArrayBuffer)))) throw new Error('Choose valid file data for every archive entry.');
  const sizes = files.map(byteLength);
  if (sizes.some(size => !Number.isSafeInteger(size) || size < 0)) throw new Error('Archive inputs have invalid file sizes.');
  const total = sizes.reduce((sum, size) => sum + size, 0);
  if (sizes.some(size => size > ARCHIVE_LIMITS.maxFileBytes) || total > ARCHIVE_LIMITS.maxTotalBytes) throw new Error('Archive inputs are limited to 100 MB each and 300 MB total.');
  const zip = new JSZip(), used = new Set();
  for (const file of files) {
    const base = sanitizeArchivePath(file.webkitRelativePath || file.name || 'file');
    let path = base, counter = 2;
    while (used.has(path.toLowerCase())) {
      const dot = base.lastIndexOf('.'), stem = dot > 0 ? base.slice(0, dot) : base, ext = dot > 0 ? base.slice(dot) : '';
      path = `${stem} (${counter++})${ext}`;
    }
    used.add(path.toLowerCase());
    const data = typeof file.arrayBuffer === 'function' ? new Uint8Array(await file.arrayBuffer()) : file;
    zip.file(path, data, { createFolders: false, binary: true });
  }
  const bytes = await zip.generateAsync({
    type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 }, platform: 'DOS'
  }, metadata => onProgress(metadata.percent, metadata.currentFile || ''));
  if (!zipSignature(bytes)) throw new Error('The generated archive failed its ZIP signature check.');
  const reopened = await JSZip.loadAsync(bytes, { checkCRC32: false, createFolders: false });
  const names = Object.keys(reopened.files).filter(name => !reopened.files[name].dir);
  if (names.length !== files.length || names.some(name => !used.has(name.toLowerCase()))) throw new Error('The generated archive did not reopen with the expected entries.');
  return { bytes, entries: names.length, size: bytes.byteLength };
}

export async function inspectZip(source) {
  if (!(source instanceof Uint8Array) && !(source instanceof ArrayBuffer) && (!source || typeof source.arrayBuffer !== 'function')) throw new Error('Choose a ZIP file to inspect.');
  const sourceSize = source instanceof Uint8Array ? source.byteLength : source instanceof ArrayBuffer ? source.byteLength : Number(source.size);
  if (Number.isFinite(sourceSize) && sourceSize > ARCHIVE_LIMITS.maxInputBytes) throw new Error('ZIP input must be 100 MB or smaller.');
  const data = source instanceof Uint8Array ? source : source instanceof ArrayBuffer ? new Uint8Array(source) : new Uint8Array(await source.arrayBuffer());
  if (data.byteLength > ARCHIVE_LIMITS.maxInputBytes) throw new Error('ZIP input must be 100 MB or smaller.');
  if (!zipSignature(data)) throw new Error('The selected file does not have a ZIP signature.');
  let zip;
  try { zip = await JSZip.loadAsync(data, { checkCRC32: false, createFolders: false }); }
  catch (error) { throw new Error(`The ZIP could not be opened: ${error.message || 'invalid or unsupported archive'}`); }
  const allEntries = Object.entries(zip.files);
  if (allEntries.length > ARCHIVE_LIMITS.maxEntries * 2) throw new Error('Archive contains too many files and directories to inspect safely.');
  const entries = allEntries.filter(([, entry]) => !entry.dir).map(([path, entry]) => {
    const size = Number(entry._data?.uncompressedSize ?? 0), compressedSize = Number(entry._data?.compressedSize ?? 0);
    if (!Number.isSafeInteger(size) || size < 0 || !Number.isSafeInteger(compressedSize) || compressedSize < 0) throw new Error('Archive contains invalid entry size information.');
    return { path, safePath: sanitizeArchivePath(path), size, compressedSize, entry };
  });
  if (entries.length > ARCHIVE_LIMITS.maxEntries) throw new Error(`Archive contains more than ${ARCHIVE_LIMITS.maxEntries} file entries.`);
  if (entries.some(item => item.size > ARCHIVE_LIMITS.maxFileBytes) || entries.reduce((sum, item) => sum + item.size, 0) > ARCHIVE_LIMITS.maxTotalBytes) throw new Error('Expanded archive exceeds the 100 MB per-entry or 300 MB total safety limit.');
  return { zip, entries };
}

export async function extractZipEntry(entry) {
  if (!entry || entry.dir || typeof entry.internalStream !== 'function') throw new Error('Choose a file entry to extract.');
  const expected = Number(entry._data?.uncompressedSize ?? 0);
  if (!Number.isSafeInteger(expected) || expected < 0) throw new Error('Archive entry has invalid size information.');
  if (expected > ARCHIVE_LIMITS.maxFileBytes) throw new Error('This entry exceeds the 100 MB extraction limit.');
  const stream = entry.internalStream('uint8array'), chunks = [];
  return new Promise((resolve, reject) => {
    let total = 0, settled = false;
    const fail = message => {
      if (settled) return;
      settled = true; stream.pause(); chunks.length = 0;
      reject(new Error(message));
    };
    stream.on('data', chunk => {
      if (settled) return;
      const bytes = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
      total += bytes.byteLength;
      if (total > expected || total > ARCHIVE_LIMITS.maxFileBytes) {
        fail('Extracted data exceeded the ZIP directory size or 100 MB safety limit.');
        return;
      }
      chunks.push(bytes);
    }).on('error', error => {
      if (!settled) { settled = true; chunks.length = 0; reject(error); }
    }).on('end', () => {
      if (settled) return;
      if (total !== expected) { fail('Extracted size did not match the ZIP directory entry. The archive may be damaged.'); return; }
      const result = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.byteLength; }
      if (Number.isFinite(entry._data?.crc32) && crc32(result) !== (entry._data.crc32 >>> 0)) {
        settled = true; chunks.length = 0;
        reject(new Error('Extracted data failed the ZIP CRC check. The archive may be damaged.'));
        return;
      }
      settled = true; chunks.length = 0; resolve(result);
    });
    stream.resume();
  });
}
