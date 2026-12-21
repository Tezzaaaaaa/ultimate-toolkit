export const DUPLICATE_LIMITS = Object.freeze({ maxFileBytes: 50 * 1024 * 1024, maxTotalBytes: 300 * 1024 * 1024, maxFiles: 100 });

export function byteArraysEqual(left, right) {
  const a = left instanceof Uint8Array ? left : new Uint8Array(left);
  const b = right instanceof Uint8Array ? right : new Uint8Array(right);
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  return difference === 0;
}

export function groupByFileSize(entries) {
  const groups = new Map();
  for (const entry of entries) {
    const size = entry.file?.size ?? entry.size ?? 0;
    if (!groups.has(size)) groups.set(size, []);
    groups.get(size).push(entry);
  }
  return [...groups.values()].filter(group => group.length > 1);
}

export function groupByDigest(entries) {
  const groups = new Map();
  for (const entry of entries) {
    if (!groups.has(entry.digest)) groups.set(entry.digest, []);
    groups.get(entry.digest).push(entry);
  }
  return [...groups.values()].filter(group => group.length > 1);
}

export async function findDuplicateFiles(files, onProgress = () => {}) {
  if (!Array.isArray(files) || files.length > DUPLICATE_LIMITS.maxFiles) throw new Error(`Choose no more than ${DUPLICATE_LIMITS.maxFiles} files.`);
  const total = files.reduce((sum, file) => sum + file.size, 0);
  if (total > DUPLICATE_LIMITS.maxTotalBytes) throw new Error('The total selected file size exceeds 300 MB.');
  if (files.some(file => file.size > DUPLICATE_LIMITS.maxFileBytes)) throw new Error('Each selected file must be 50 MB or smaller.');
  if (!globalThis.crypto?.subtle) throw new Error('Web Crypto is unavailable in this browser context.');
  const sizeGroups = groupByFileSize(files);
  const candidates = sizeGroups.flat();
  const fingerprints = [];
  for (let index = 0; index < candidates.length; index++) {
    const file = candidates[index];
    onProgress(index + 1, candidates.length, file);
    const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    fingerprints.push({ file, digest: [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('') });
  }
  const duplicates = [];
  for (const digestGroup of groupByDigest(fingerprints)) {
    const exactGroups = [];
    for (const candidate of digestGroup) {
      const bytes = new Uint8Array(await candidate.file.arrayBuffer());
      const equal = exactGroups.find(group => byteArraysEqual(group.bytes, bytes));
      if (equal) equal.files.push(candidate.file);
      else exactGroups.push({ bytes, files: [candidate.file] });
    }
    for (const group of exactGroups) if (group.files.length > 1) duplicates.push(group.files);
  }
  return { duplicates, candidatesHashed: candidates.length, filesChecked: files.length };
}
