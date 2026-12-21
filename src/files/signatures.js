const textDecoder = new TextDecoder('utf-8', { fatal: false });
const ascii = (bytes, start = 0, end = bytes.length) => String.fromCharCode(...bytes.subarray(start, end));
const starts = (bytes, values) => values.every((value, index) => bytes[index] === value);

export function detectFileSignature(source) {
  const bytes = source instanceof Uint8Array ? source : new Uint8Array(source);
  if (starts(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { format: 'PNG', kind: 'image', confidence: 'signature' };
  if (starts(bytes, [0xff, 0xd8, 0xff])) return { format: 'JPEG', kind: 'image', confidence: 'signature' };
  if (['GIF87a', 'GIF89a'].includes(ascii(bytes, 0, 6))) return { format: 'GIF', kind: 'image', confidence: 'signature' };
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP') return { format: 'WebP', kind: 'image', confidence: 'signature' };
  if (ascii(bytes, 0, 5) === '%PDF-') return { format: 'PDF', kind: 'document', confidence: 'signature' };
  if (['504b0304', '504b0506', '504b0708'].includes([...bytes.subarray(0, 4)].map(value => value.toString(16).padStart(2, '0')).join(''))) return { format: 'ZIP container', kind: 'archive', confidence: 'signature' };
  if (starts(bytes, [0x1f, 0x8b])) return { format: 'GZIP', kind: 'archive', confidence: 'signature' };
  if (ascii(bytes, 0, 6) === 'Rar!\x1a\x07') return { format: 'RAR', kind: 'archive', confidence: 'signature' };
  if (starts(bytes, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c])) return { format: '7-Zip', kind: 'archive', confidence: 'signature' };
  if (ascii(bytes, 257, 262) === 'ustar') return { format: 'TAR', kind: 'archive', confidence: 'signature' };
  if (ascii(bytes, 0, 4) === 'OggS') return { format: 'Ogg container', kind: 'audio-or-video', confidence: 'signature' };
  if (ascii(bytes, 0, 4) === 'fLaC') return { format: 'FLAC', kind: 'audio', confidence: 'signature' };
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WAVE') return { format: 'WAV', kind: 'audio', confidence: 'signature' };
  if (ascii(bytes, 0, 3) === 'ID3') return { format: 'MP3 with ID3 tags', kind: 'audio', confidence: 'signature' };
  if (starts(bytes, [0x1a, 0x45, 0xdf, 0xa3])) return { format: 'Matroska/WebM container', kind: 'audio-or-video', confidence: 'signature' };
  if (starts(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return { format: 'OLE compound document', kind: 'document-or-container', confidence: 'signature' };
  if (ascii(bytes, 0, 5) === '{\\rtf') return { format: 'RTF text', kind: 'document', confidence: 'content' };
  if (ascii(bytes, 0, 4) === 'wOFF') return { format: 'WOFF font', kind: 'font', confidence: 'signature' };
  if (ascii(bytes, 0, 4) === 'wOF2') return { format: 'WOFF2 font', kind: 'font', confidence: 'signature' };
  if (ascii(bytes, 0, 4) === 'OTTO') return { format: 'OpenType font', kind: 'font', confidence: 'signature' };
  if (starts(bytes, [0x00, 0x01, 0x00, 0x00])) return { format: 'TrueType font', kind: 'font', confidence: 'signature' };
  if (starts(bytes, [0xca, 0xfe, 0xba, 0xbe])) return { format: 'Java class or Mach-O fat binary', kind: 'executable', confidence: 'signature' };
  if (ascii(bytes, 0, 4) === '8BPS') return { format: 'Photoshop (PSD)', kind: 'image', confidence: 'signature' };
  if (ascii(bytes, 0, 2) === 'BM') return { format: 'BMP', kind: 'image', confidence: 'signature' };
  if (starts(bytes, [0x00, 0x00, 0x01, 0x00])) return { format: 'ICO', kind: 'image', confidence: 'signature' };
  if (ascii(bytes, 0, 4) === 'II*\x00' || ascii(bytes, 0, 4) === 'MM\x00*') return { format: 'TIFF', kind: 'image', confidence: 'signature' };
  if (ascii(bytes, 0, 15) === 'SQLite format 3') return { format: 'SQLite database', kind: 'database', confidence: 'signature' };
  if (ascii(bytes, 0, 4) === '\x7fELF') return { format: 'ELF executable', kind: 'executable', confidence: 'signature' };
  if (ascii(bytes, 0, 2) === 'MZ') return { format: 'Windows executable (PE/DOS header)', kind: 'executable', confidence: 'signature' };
  if (bytes.length >= 12 && ascii(bytes, 4, 8) === 'ftyp') {
    const brand = ascii(bytes, 8, 12).toLowerCase();
    if (/^(avif|avis)$/.test(brand)) return { format: 'AVIF', kind: 'image', confidence: 'signature' };
    if (/^(heic|heix|hevc|hevx|mif1|msf1)$/.test(brand)) return { format: 'HEIF/HEIC', kind: 'image', confidence: 'signature' };
    if (brand === 'qt  ') return { format: 'QuickTime/ MOV', kind: 'video', confidence: 'signature' };
    if (brand === 'm4a ') return { format: 'M4A/MP4 audio container', kind: 'audio', confidence: 'signature' };
    return { format: 'ISO Base Media (MP4-family)', kind: 'video-or-audio', confidence: 'signature' };
  }
  const snippet = textDecoder.decode(bytes.subarray(0, Math.min(bytes.length, 4096))).replace(/^\uFEFF/, '').trimStart();
  if (/^<svg(?:\s|>)/i.test(snippet) || /^<\?xml[^>]*>\s*<svg(?:\s|>)/i.test(snippet)) return { format: 'SVG (XML text)', kind: 'image', confidence: 'content' };
  if (/^<\?xml(?:\s|\?)/i.test(snippet)) return { format: 'XML text', kind: 'text', confidence: 'content' };
  if (/^(?:<!doctype\s+html|<html(?:\s|>))/i.test(snippet)) return { format: 'HTML text', kind: 'text', confidence: 'content' };
  if (bytes.length && !bytes.subarray(0, Math.min(bytes.length, 512)).includes(0)) return { format: 'Text or unknown data', kind: 'text-or-unknown', confidence: 'heuristic' };
  return { format: 'Unknown binary format', kind: 'unknown', confidence: 'none' };
}

const EXTENSION_FORMAT = {
  jpg: 'JPEG', jpeg: 'JPEG', jpe: 'JPEG', png: 'PNG', gif: 'GIF', webp: 'WebP', avif: 'AVIF',
  heic: 'HEIF/HEIC', heif: 'HEIF/HEIC', bmp: 'BMP', ico: 'ICO', tif: 'TIFF', tiff: 'TIFF',
  pdf: 'PDF', zip: 'ZIP container', docx: 'ZIP container', xlsx: 'ZIP container', pptx: 'ZIP container', epub: 'ZIP container',
  doc: 'OLE compound document', xls: 'OLE compound document', ppt: 'OLE compound document',
  gz: 'GZIP', gzip: 'GZIP', rar: 'RAR', '7z': '7-Zip', tar: 'TAR', ogg: 'Ogg container', oga: 'Ogg container',
  mp3: 'MP3 with ID3 tags', flac: 'FLAC', wav: 'WAV', m4a: 'M4A/MP4 audio container', mp4: 'ISO Base Media (MP4-family)',
  mov: 'QuickTime/ MOV', mkv: 'Matroska/WebM container', webm: 'Matroska/WebM container', rtf: 'RTF text',
  woff: 'WOFF font', woff2: 'WOFF2 font', ttf: 'TrueType font', otf: 'OpenType font',
  svg: 'SVG (XML text)', xml: 'XML text', html: 'HTML text', htm: 'HTML text'
};
export function compareFileNameToSignature(filename, signature) {
  const extension = String(filename || '').split('.').pop().toLowerCase();
  const expected = EXTENSION_FORMAT[extension];
  if (!expected || signature.confidence === 'none' || signature.confidence === 'heuristic') return { extension, expected: expected || '', matches: null };
  return { extension, expected, matches: expected === signature.format };
}
