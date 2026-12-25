// Pure, dependency-free logic for the Jellykit-parity utilities. Every function
// here runs in the browser (or Node for tests) and never performs network I/O.
// Inputs are validated and errors are thrown as Error objects with user-facing text.

const encoder = new TextEncoder();
const round2 = value => Math.round((value + Number.EPSILON) * 100) / 100;
const escapeRegExp = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function bytesToBase64(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(base64) {
  const binary = atob(base64);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

function decodeUtf8(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error('The decoded bytes are not valid UTF-8 text.');
  }
}

export function randomIndex(limit) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 4294967295) throw new Error('Invalid random range.');
  const cutoff = Math.floor(4294967296 / limit) * limit;
  const sample = new Uint32Array(1);
  do { crypto.getRandomValues(sample); } while (sample[0] >= cutoff);
  return sample[0] % limit;
}

// ---------------------------------------------------------------- Text

export function findAndReplace(text, find, replacement = '', { regex = false, matchCase = false } = {}) {
  if (!find) throw new Error('Enter the text or pattern to find.');
  let pattern;
  try {
    pattern = new RegExp(regex ? find : escapeRegExp(find), matchCase ? 'g' : 'gi');
  } catch (error) {
    throw new Error(`Invalid regular expression: ${error.message}`);
  }
  const count = (String(text).match(pattern) || []).length;
  const result = regex ? String(text).replace(pattern, replacement) : String(text).replace(pattern, () => replacement);
  return { output: result, status: `${count} match${count === 1 ? '' : 'es'} replaced.` };
}

const CODE_STYLES = {
  camel: words => words.map((word, index) => index ? word[0].toUpperCase() + word.slice(1) : word).join(''),
  pascal: words => words.map(word => word[0].toUpperCase() + word.slice(1)).join(''),
  snake: words => words.join('_'),
  kebab: words => words.join('-'),
  constant: words => words.join('_').toUpperCase(),
  dot: words => words.join('.'),
  path: words => words.join('/')
};

export function codeCase(text, style) {
  if (!CODE_STYLES[style]) throw new Error('Choose a supported code case.');
  const words = String(text).replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9]+/).filter(Boolean).map(word => word.toLowerCase());
  if (!words.length) throw new Error('Enter some letters or digits to convert.');
  return CODE_STYLES[style](words);
}

const cps = (start, count) => Array.from({ length: count }, (_, index) => String.fromCodePoint(start + index));
const LETTERS_UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LETTERS_LOWER = 'abcdefghijklmnopqrstuvwxyz';
const DIGITS = '0123456789';
const FANCY = {
  bold: { U: cps(0x1d400, 26), L: cps(0x1d41a, 26), D: cps(0x1d7ce, 10) },
  italic: { U: cps(0x1d434, 26), L: cps(0x1d44e, 26), D: DIGITS.split(''), X: { h: 'ℎ' } },
  boldItalic: { U: cps(0x1d468, 26), L: cps(0x1d482, 26), D: DIGITS.split('') },
  script: { U: cps(0x1d49c, 26), L: cps(0x1d4b6, 26), D: DIGITS.split(''), X: { B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ', e: 'ℯ', g: 'ℊ', o: 'ℴ' } },
  boldScript: { U: cps(0x1d4d0, 26), L: cps(0x1d4ea, 26), D: DIGITS.split('') },
  doubleStruck: { U: cps(0x1d538, 26), L: cps(0x1d552, 26), D: cps(0x1d7d8, 10), X: { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' } },
  monospace: { U: cps(0x1d670, 26), L: cps(0x1d68a, 26), D: cps(0x1d7f6, 10) },
  bubbles: { U: cps(0x24b6, 26), L: cps(0x24d0, 26), D: ['⓪', ...cps(0x2460, 9)] },
  squares: { U: cps(0x1f130, 26), L: cps(0x1f170, 26), D: DIGITS.split('') },
  smallCaps: { U: LETTERS_UPPER.split(''), L: Array.from('ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘqʀꜱᴛᴜᴠᴡxyᴢ'), D: DIGITS.split('') }
};
const FANCY_LABELS = {
  bold: 'Bold', italic: 'Italic', boldItalic: 'Bold italic', script: 'Script', boldScript: 'Bold script',
  doubleStruck: 'Double-struck', monospace: 'Monospace', bubbles: 'Bubbles', squares: 'Squares', smallCaps: 'Small caps',
  upsideDown: 'Upside down', strikethrough: 'Strikethrough'
};
const UPSIDE = {
  a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ı', j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ',
  n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z',
  0: '0', 1: 'Ɩ', 2: 'ᄅ', 3: 'Ɛ', 4: 'ㄣ', 5: 'ϛ', 6: '9', 7: 'ㄥ', 8: '8', 9: '6', '.': '˙', ',': "'", '?': '¿', '!': '¡', '(': ')', ')': '('
};

export const FANCY_STYLE_IDS = Object.keys(FANCY_LABELS);
export function fancyText(text, style) {
  if (!FANCY_LABELS[style]) throw new Error('Choose a supported text style.');
  const source = String(text);
  if (style === 'strikethrough') return Array.from(source, char => /\s/.test(char) ? char : char + '\u0336').join('');
  if (style === 'upsideDown') return Array.from(source.toLowerCase(), char => UPSIDE[char] || char).reverse().join('');
  const map = FANCY[style];
  return Array.from(source, char => {
    if (map.X && map.X[char]) return map.X[char];
    const code = char.codePointAt(0);
    if (code >= 65 && code <= 90) return map.U[code - 65];
    if (code >= 97 && code <= 122) return map.L[code - 97];
    if (code >= 48 && code <= 57) return map.D[code - 48];
    return char;
  }).join('');
}

// Reverses the Unicode styles above and folds other mathematical letters back to ASCII.
export function fancyToPlain(text) {
  return String(text).normalize('NFKC').replace(/\u0336/g, '').replace(/[\u0300-\u036f]/g, '');
}

const MORSE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--',
  N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', '!': '-.-.--', '/': '-..-.'
};
const MORSE_REVERSE = Object.fromEntries(Object.entries(MORSE).map(([char, code]) => [code, char]));
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export const TEXT_CODECS = ['binary', 'hex', 'decimal', 'octal', 'base32', 'rot13', 'morse', 'unicode', 'codepoints'];
export function convertTextCodec(text, codec, direction) {
  if (!TEXT_CODECS.includes(codec)) throw new Error('Choose a supported encoding.');
  const source = String(text);
  const encoding = direction === 'encode';
  if (!encoding && direction !== 'decode') throw new Error('Choose encode or decode.');
  if (codec === 'rot13') return source.replace(/[a-zA-Z]/g, char => {
    const base = char <= 'Z' ? 65 : 97;
    return String.fromCharCode((char.charCodeAt(0) - base + 13) % 26 + base);
  });
  if (codec === 'morse') {
    if (encoding) return source.trim().split(/\s+/).map(word => Array.from(word.toUpperCase(), char => {
      if (!MORSE[char]) throw new Error(`Morse code has no symbol for “${char}”.`);
      return MORSE[char];
    }).join(' ')).join(' / ');
    return source.trim().split(/\s*\/\s*/).map(word => word.split(/\s+/).map(code => {
      if (!MORSE_REVERSE[code]) throw new Error(`Unknown Morse sequence “${code}”.`);
      return MORSE_REVERSE[code];
    }).join('')).join(' ');
  }
  if (codec === 'unicode') {
    if (encoding) return Array.from(source, char => {
      const code = char.codePointAt(0);
      return code > 0xffff ? `\\u{${code.toString(16)}}` : `\\u${code.toString(16).padStart(4, '0')}`;
    }).join('');
    return source.replace(/\\u\{([0-9a-f]{1,6})\}|\\u([0-9a-f]{4})/gi, (_, long, short) => String.fromCodePoint(parseInt(long || short, 16)));
  }
  if (codec === 'codepoints') {
    if (encoding) return Array.from(source, char => 'U+' + char.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')).join(' ');
    return source.trim().split(/\s+/).map(token => {
      const match = /^U\+([0-9a-f]{1,6})$/i.exec(token);
      if (!match) throw new Error(`“${token}” is not a code point such as U+0041.`);
      return String.fromCodePoint(parseInt(match[1], 16));
    }).join('');
  }
  if (codec === 'base32') {
    if (encoding) {
      const bytes = encoder.encode(source);
      let bits = 0, value = 0, out = '';
      for (const byte of bytes) {
        value = ((value << 8) | byte) & 0xffff; bits += 8;
        while (bits >= 5) { bits -= 5; out += B32[(value >> bits) & 31]; }
      }
      if (bits > 0) out += B32[(value << (5 - bits)) & 31];
      while (out.length % 8) out += '=';
      return out;
    }
    return decodeUtf8(base32ToBytes(source));
  }
  // Binary, hexadecimal, decimal and octal share byte-level UTF-8 handling.
  if (encoding) {
    const bytes = encoder.encode(source);
    if (codec === 'binary') return [...bytes].map(byte => byte.toString(2).padStart(8, '0')).join(' ');
    if (codec === 'hex') return [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join(' ');
    if (codec === 'octal') return [...bytes].map(byte => byte.toString(8).padStart(3, '0')).join(' ');
    return [...bytes].join(' ');
  }
  const tokens = source.trim() === '' ? [] : source.trim().split(/\s+/);
  const bytes = tokens.map(token => {
    if (codec === 'binary') { if (!/^[01]{1,8}$/.test(token)) throw new Error(`“${token}” is not an 8-bit binary value.`); return parseInt(token, 2); }
    if (codec === 'hex') { const hex = token.replace(/^0x/i, ''); if (!/^[0-9a-f]{1,2}$/i.test(hex)) throw new Error(`“${token}” is not a hex byte.`); return parseInt(hex, 16); }
    if (codec === 'octal') { if (!/^[0-7]{1,3}$/.test(token) || parseInt(token, 8) > 255) throw new Error(`“${token}” is not an octal byte.`); return parseInt(token, 8); }
    if (!/^\d{1,3}$/.test(token) || Number(token) > 255) throw new Error(`“${token}” is not a byte value from 0 to 255.`);
    return Number(token);
  });
  return decodeUtf8(Uint8Array.from(bytes));
}

function base32ToBytes(text) {
  const clean = String(text).toUpperCase().replace(/[\s=-]/g, '');
  let bits = 0, value = 0;
  const out = [];
  for (const char of clean) {
    const index = B32.indexOf(char);
    if (index < 0) throw new Error('Base32 uses only the letters A–Z and digits 2–7.');
    value = ((value << 5) | index) & 0xffff; bits += 5;
    if (bits >= 8) { bits -= 8; out.push((value >> bits) & 255); }
  }
  return Uint8Array.from(out);
}

export function redactText(text, kinds = ['emails', 'phones', 'cards']) {
  let output = String(text), counts = { emails: 0, phones: 0, cards: 0 };
  if (kinds.includes('cards')) output = output.replace(/\b\d(?:[ -]?\d){12,18}\b/g, match => {
    const digits = match.replace(/\D/g, '');
    if (!luhnValid(digits)) return match;
    counts.cards++;
    return '[CARD]';
  });
  if (kinds.includes('emails')) output = output.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, () => (counts.emails++, '[EMAIL]'));
  if (kinds.includes('phones')) output = output.replace(/(?<![\w.])\+?\d[\d\s().-]{7,}\d(?![\w.])/g, match => {
    if (match.replace(/\D/g, '').length < 8) return match;
    counts.phones++;
    return '[PHONE]';
  });
  return { output, counts };
}

function luhnValid(digits) {
  let sum = 0, double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = Number(digits[i]);
    if (double) { digit *= 2; if (digit > 9) digit -= 9; }
    sum += digit; double = !double;
  }
  return digits.length >= 13 && sum % 10 === 0;
}

const LOREM = ('lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ' +
  'ut enim ad minim veniam quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat duis aute irure dolor in ' +
  'reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt in ' +
  'culpa qui officia deserunt mollit anim id est laborum').split(' ');
export function loremIpsum(count = 3, unit = 'paragraphs') {
  const quantity = Math.trunc(Number(count));
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 200) throw new Error('Enter a quantity from 1 to 200.');
  let index = 0;
  const word = () => LOREM[index++ % LOREM.length];
  const sentence = (length = 8 + (index % 9)) => {
    const words = Array.from({ length }, word);
    words[0] = words[0][0].toUpperCase() + words[0].slice(1);
    return words.join(' ') + '.';
  };
  if (unit === 'words') return Array.from({ length: quantity }, word).join(' ');
  if (unit === 'sentences') return Array.from({ length: quantity }, () => sentence()).join(' ');
  if (unit !== 'paragraphs') throw new Error('Choose words, sentences or paragraphs.');
  return Array.from({ length: quantity }, (_, i) => {
    const body = Array.from({ length: 4 + (i % 3) }, () => sentence()).join(' ');
    return i === 0 ? 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. ' + body : body;
  }).join('\n\n');
}

export function extractItems(text, kind) {
  const source = String(text);
  const patterns = {
    urls: /\b(?:https?:\/\/|www\.)[^\s<>"'`]+/gi,
    emails: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
    numbers: /[-+]?\d+(?:[.,]\d+)*/g,
    phones: /(?<![\w.])\+?\d[\d\s().-]{6,}\d(?![\w.])/g,
    hashtags: /#[\p{L}\p{N}_]+/gu,
    mentions: /@[A-Za-z0-9_]{1,30}/g
  };
  if (!patterns[kind]) throw new Error('Choose what to extract.');
  let items = (source.match(patterns[kind]) || []).map(item => kind === 'urls' ? item.replace(/[.,;:!?)\]]+$/, '') : item.trim());
  if (kind === 'phones') items = items.filter(item => item.replace(/\D/g, '').length >= 7);
  const unique = [...new Set(items)];
  return { items: unique, output: unique.join('\n') || 'Nothing found.' };
}

const HTML_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export function fixText(text, mode) {
  const source = String(text).replace(/\r\n?/g, '\n');
  if (mode === 'strip-html') return source
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, name) => {
      if (name[0] === '#') { const code = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10); return String.fromCodePoint(code); }
      return HTML_ENTITIES[name.toLowerCase()] ?? match;
    }).replace(/\n{3,}/g, '\n\n').trim();
  if (mode === 'smart-quotes') return source.replace(/[\u2018\u2019\u201A\u201B]/g, "'").replace(/[\u201C\u201D\u201E\u201F]/g, '"');
  if (mode === 'extra-spaces') return source.split('\n').map(line => line.replace(/[ \t\u00a0]+/g, ' ').trim()).join('\n');
  throw new Error('Choose a cleanup mode.');
}

export function numberLines(text, mode = 'add', start = 1) {
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
  if (mode === 'remove') return lines.map(line => line.replace(/^\s*\d+[.):]\s?/, '')).join('\n');
  if (mode !== 'add') throw new Error('Choose add or remove.');
  const first = Math.trunc(Number(start));
  if (!Number.isFinite(first)) throw new Error('Start number must be a whole number.');
  const width = String(first + lines.length - 1).length;
  return lines.map((line, index) => `${String(first + index).padStart(width, ' ')}. ${line}`).join('\n');
}

export const SOCIAL_LIMITS = {
  x: ['X (Twitter) post', 280], threads: ['Threads post', 500], bluesky: ['Bluesky post', 300], mastodon: ['Mastodon post', 500],
  instagram: ['Instagram caption', 2200], linkedin: ['LinkedIn post', 3000], tiktok: ['TikTok caption', 2200],
  youtubeTitle: ['YouTube title', 100], youtubeDescription: ['YouTube description', 5000], sms: ['SMS (single message)', 160]
};
export function socialCount(text, platform) {
  const limit = SOCIAL_LIMITS[platform];
  if (!limit) throw new Error('Choose a platform.');
  const length = Array.from(String(text)).length;
  return { platform: limit[0], limit: limit[1], length, remaining: limit[1] - length, over: length > limit[1] };
}

export function splitThread(text, limit = 280) {
  const max = Math.trunc(Number(limit));
  if (!Number.isInteger(max) || max < 40) throw new Error('Use a post limit of at least 40 characters.');
  const words = String(text).split(/\s+/).filter(Boolean);
  if (!words.length) throw new Error('Enter some text to split.');
  let total = 2;
  for (let attempt = 0; attempt < 8; attempt++) {
    const reserve = ` ${total}/${total}`.length;
    const chunks = [];
    let current = '';
    const push = word => {
      const candidate = current ? current + ' ' + word : word;
      if (candidate.length <= max - reserve) { current = candidate; return; }
      if (current) chunks.push(current);
      current = word;
      while (current.length > max - reserve) { chunks.push(current.slice(0, max - reserve)); current = current.slice(max - reserve); }
    };
    words.forEach(push);
    if (current) chunks.push(current);
    if (chunks.length === total) return chunks.map((chunk, index) => `${chunk} ${index + 1}/${total}`);
    total = chunks.length;
  }
  throw new Error('Could not split the text with that limit.');
}

export function hashtagsFrom(text) {
  const tags = String(text).split(/[\s,]+/).map(word => word.replace(/^#+/, '').replace(/[^\p{L}\p{N}_]/gu, ''))
    .filter(Boolean).map(word => '#' + word[0].toUpperCase() + word.slice(1));
  if (!tags.length) throw new Error('Enter words to turn into hashtags.');
  return [...new Set(tags)].join(' ');
}

// ---------------------------------------------------------------- Numbers

export function numberBase(input, fromBase) {
  const base = Math.trunc(Number(fromBase));
  if (!Number.isInteger(base) || base < 2 || base > 36) throw new Error('Choose a base from 2 to 36.');
  const digits = String(input).trim().replace(/[\s_]/g, '').toLowerCase();
  if (!digits) throw new Error('Enter a number.');
  const negative = digits.startsWith('-');
  let value = 0n;
  for (const char of negative ? digits.slice(1) : digits) {
    const digit = parseInt(char, 36);
    if (Number.isNaN(digit) || digit >= base) throw new Error(`“${char}” is not valid in base ${base}.`);
    value = value * BigInt(base) + BigInt(digit);
  }
  if (negative) value = -value;
  return { decimal: value.toString(), binary: value.toString(2), octal: value.toString(8), hex: value.toString(16).toUpperCase(), base36: value.toString(36) };
}

export function primeInfo(value) {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 2) throw new Error('Enter a whole number of 2 or more.');
  if (n > 1e12) throw new Error('Enter a number up to 1,000,000,000,000.');
  const isPrime = candidate => {
    if (candidate < 2) return false;
    for (let divisor = 2; divisor * divisor <= candidate; divisor++) if (candidate % divisor === 0) return false;
    return true;
  };
  const factors = [];
  let rest = n;
  for (let divisor = 2; divisor * divisor <= rest; divisor++) while (rest % divisor === 0) { factors.push(divisor); rest /= divisor; }
  if (rest > 1) factors.push(rest);
  let next = n + 1;
  while (!isPrime(next)) next++;
  return { isPrime: isPrime(n), factors, nextPrime: next };
}

export function gcdLcm(aValue, bValue) {
  const a = BigInt(Math.trunc(Number(aValue))), b = BigInt(Math.trunc(Number(bValue)));
  if (a === 0n && b === 0n) throw new Error('Enter at least one non-zero number.');
  const gcd = (x, y) => { x = x < 0n ? -x : x; y = y < 0n ? -y : y; while (y) [x, y] = [y, x % y]; return x; };
  const g = gcd(a, b);
  return { gcd: g.toString(), lcm: (a === 0n || b === 0n) ? '0' : ((a * b) / g < 0n ? -(a * b) / g : (a * b) / g).toString() };
}

export function factorial(value) {
  const n = Math.trunc(Number(value));
  if (!Number.isInteger(n) || n < 0 || n > 1000) throw new Error('Enter a whole number from 0 to 1000.');
  let result = 1n;
  for (let i = 2n; i <= BigInt(n); i++) result *= i;
  return result.toString();
}

export function solveQuadratic(aValue, bValue, cValue) {
  const a = Number(aValue), b = Number(bValue), c = Number(cValue);
  if (![a, b, c].every(Number.isFinite)) throw new Error('Enter numbers for a, b and c.');
  if (a === 0) {
    if (b === 0) throw new Error(c === 0 ? 'Every number is a solution.' : 'There is no solution.');
    return { kind: 'linear', roots: [String(-c / b)] };
  }
  const discriminant = b * b - 4 * a * c;
  if (discriminant > 0) {
    const root = Math.sqrt(discriminant);
    return { kind: 'two real roots', discriminant, roots: [String((-b + root) / (2 * a)), String((-b - root) / (2 * a))] };
  }
  if (discriminant === 0) return { kind: 'one repeated root', discriminant, roots: [String(-b / (2 * a))] };
  const real = -b / (2 * a), imaginary = Math.sqrt(-discriminant) / (2 * a);
  return { kind: 'complex roots', discriminant, roots: [`${real} + ${imaginary}i`, `${real} − ${imaginary}i`] };
}

const ROMAN = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
export function toRoman(value) {
  let n = Math.trunc(Number(value));
  if (!Number.isInteger(n) || n < 1 || n > 3999) throw new Error('Enter a whole number from 1 to 3999.');
  let out = '';
  for (const [amount, letters] of ROMAN) while (n >= amount) { out += letters; n -= amount; }
  return out;
}
export function fromRoman(text) {
  const source = String(text).trim().toUpperCase();
  if (!/^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(source) || !source) throw new Error('Enter a valid Roman numeral from I to MMMCMXCIX.');
  // The pattern above only accepts canonical numerals, so a greedy walk over the table is exact.
  let total = 0, position = 0;
  for (const [amount, letters] of ROMAN) while (source.startsWith(letters, position)) { total += amount; position += letters.length; }
  return total;
}

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion', 'quintillion'];
function underThousand(n) {
  const parts = [];
  const hundreds = Math.floor(n / 100), rest = n % 100;
  if (hundreds) parts.push(ONES[hundreds] + ' hundred');
  if (rest) {
    if (hundreds) parts.push('and');
    parts.push(rest < 20 ? ONES[rest] : TENS[Math.floor(rest / 10)] + (rest % 10 ? '-' + ONES[rest % 10] : ''));
  }
  return parts.join(' ');
}
export function numberToWords(value) {
  const text = String(value).trim();
  if (!/^-?\d+$/.test(text)) throw new Error('Enter a whole number.');
  let n = BigInt(text);
  if (n === 0n) return 'zero';
  if (BigInt(text.replace('-', '')) >= 10n ** 21n) throw new Error('Numbers must be below one sextillion.');
  const negative = n < 0n;
  if (negative) n = -n;
  const chunks = [];
  for (let scale = 0; n > 0n; scale++, n /= 1000n) {
    const chunk = Number(n % 1000n);
    if (chunk) chunks.unshift(underThousand(chunk) + (SCALES[scale] ? ' ' + SCALES[scale] : ''));
  }
  return (negative ? 'minus ' : '') + chunks.join(' ');
}
export function amountInWords(value, currency = 'dollars') {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) throw new Error('Enter a non-negative amount.');
  const cents = Math.round(amount * 100);
  const whole = Math.floor(cents / 100), fraction = cents % 100;
  const words = numberToWords(whole);
  return `${words.charAt(0).toUpperCase() + words.slice(1)} ${currency} and ${String(fraction).padStart(2, '0')}/100 only`;
}

export function describeNumbers(text) {
  const values = String(text).split(/[\s,;]+/).filter(Boolean).map(Number);
  if (!values.length) throw new Error('Enter some numbers separated by spaces, commas or lines.');
  if (values.some(value => !Number.isFinite(value))) throw new Error('Every entry must be a number.');
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length, sum = values.reduce((total, value) => total + value, 0), mean = sum / n;
  const percentile = p => {
    const position = (n - 1) * p / 100, low = Math.floor(position);
    return sorted[low] + (sorted[Math.min(low + 1, n - 1)] - sorted[low]) * (position - low);
  };
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) || 0) + 1);
  const top = Math.max(...counts.values());
  const modes = top > 1 ? [...counts].filter(([, count]) => count === top).map(([value]) => value) : [];
  const squares = values.reduce((total, value) => total + (value - mean) ** 2, 0);
  const median = percentile(50);
  return {
    count: n, sum, mean, median, modes, min: sorted[0], max: sorted[n - 1], range: sorted[n - 1] - sorted[0],
    variancePopulation: squares / n, varianceSample: n > 1 ? squares / (n - 1) : null,
    stdDevPopulation: Math.sqrt(squares / n), stdDevSample: n > 1 ? Math.sqrt(squares / (n - 1)) : null,
    q1: percentile(25), q3: percentile(75), iqr: percentile(75) - percentile(25), percentile
  };
}

// ---------------------------------------------------------------- Calculators

export function loanSchedule(principalValue, annualRateValue, yearsValue) {
  const principal = Number(principalValue), annualRate = Number(annualRateValue), years = Number(yearsValue);
  if (!(principal > 0) || !Number.isFinite(annualRate) || annualRate < 0 || !(years > 0 && years <= 50)) throw new Error('Enter a principal above zero, a rate of 0% or more and a term up to 50 years.');
  const months = Math.round(years * 12), rate = annualRate / 1200;
  const payment = rate === 0 ? principal / months : principal * rate / (1 - (1 + rate) ** -months);
  let balance = principal;
  const schedule = [];
  for (let month = 1; month <= months; month++) {
    const interest = balance * rate;
    const principalPart = month === months ? balance : payment - interest;
    balance = Math.max(0, balance - principalPart);
    schedule.push({ month, payment: round2(principalPart + interest), principal: round2(principalPart), interest: round2(interest), balance: round2(balance) });
  }
  const totalPaid = schedule.reduce((total, row) => total + row.payment, 0);
  return { months, payment: round2(payment), totalPaid: round2(totalPaid), totalInterest: round2(totalPaid - principal), schedule };
}

export function bmi(kg, cm) {
  const weight = Number(kg), height = Number(cm) / 100;
  if (!(weight > 0) || !(height > 0)) throw new Error('Enter a weight and height above zero.');
  return bmiResult(weight / (height * height));
}
export function bmiImperial(pounds, inches) {
  const weight = Number(pounds), height = Number(inches);
  if (!(weight > 0) || !(height > 0)) throw new Error('Enter a weight and height above zero.');
  return bmiResult(703 * weight / (height * height));
}
function bmiResult(value) {
  const category = value < 18.5 ? 'Underweight' : value < 25 ? 'Healthy weight' : value < 30 ? 'Overweight' : 'Obesity';
  return { bmi: round2(value), category };
}

export function ageBetween(birthIso, todayIso) {
  const parse = value => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
    if (!match) throw new Error('Choose valid dates.');
    return { y: +match[1], m: +match[2], d: +match[3] };
  };
  const birth = parse(birthIso), today = parse(todayIso);
  if (Date.UTC(birth.y, birth.m - 1, birth.d) > Date.UTC(today.y, today.m - 1, today.d)) throw new Error('The birth date is after the reference date.');
  let years = today.y - birth.y, months = today.m - birth.m, days = today.d - birth.d;
  if (days < 0) { months--; days += new Date(Date.UTC(today.y, today.m - 1, 0)).getUTCDate(); }
  if (months < 0) { years--; months += 12; }
  const totalDays = Math.round((Date.UTC(today.y, today.m - 1, today.d) - Date.UTC(birth.y, birth.m - 1, birth.d)) / 86400000);
  let nextYear = today.y;
  if (Date.UTC(today.y, birth.m - 1, birth.d) < Date.UTC(today.y, today.m - 1, today.d)) nextYear++;
  const nextBirthday = Math.round((Date.UTC(nextYear, birth.m - 1, birth.d) - Date.UTC(today.y, today.m - 1, today.d)) / 86400000);
  return { years, months, days, totalDays, nextBirthdayInDays: nextBirthday };
}

export function tipSplit(billValue, tipPercent, peopleValue) {
  const bill = Number(billValue), tip = Number(tipPercent), people = Math.trunc(Number(peopleValue));
  if (!(bill >= 0) || !(tip >= 0) || tip > 100 || !(people >= 1)) throw new Error('Enter a bill of 0 or more, a tip from 0 to 100% and at least one person.');
  const tipAmount = bill * tip / 100, total = bill + tipAmount;
  return { tip: round2(tipAmount), total: round2(total), perPerson: round2(total / people), tipPerPerson: round2(tipAmount / people) };
}

export function discount(priceValue, percentValue) {
  const price = Number(priceValue), percent = Number(percentValue);
  if (!(price >= 0) || !(percent >= 0 && percent <= 100)) throw new Error('Enter a price of 0 or more and a discount from 0 to 100%.');
  return { saved: round2(price * percent / 100), final: round2(price - price * percent / 100) };
}

export function businessMetric(kind, a, b, c) {
  const n = [a, b, c].map(Number);
  const need = (count, message) => { if (!n.slice(0, count).every(Number.isFinite)) throw new Error(message); };
  const nonZero = (value, message) => { if (!value) throw new Error(message); };
  switch (kind) {
    case 'margin': {
      need(2, 'Enter a cost and a selling price.'); const [cost, price] = n; nonZero(price, 'The selling price must be above zero.');
      return { label: 'Profit margin', value: round2((price - cost) / price * 100) + '%', detail: `Profit ${round2(price - cost)} per unit` };
    }
    case 'markup': {
      need(2, 'Enter a cost and a markup percentage.'); const [cost, percent] = n;
      const price = cost * (1 + percent / 100);
      return { label: 'Selling price', value: String(round2(price)), detail: `Profit ${round2(price - cost)} per unit` };
    }
    case 'breakeven': {
      need(3, 'Enter fixed costs, a unit price and a variable cost per unit.'); const [fixed, price, variable] = n;
      const contribution = price - variable;
      if (contribution <= 0) throw new Error('The price must be higher than the variable cost per unit.');
      const units = Math.ceil(fixed / contribution);
      return { label: 'Break-even units', value: String(units), detail: `Revenue needed ${round2(units * price)}` };
    }
    case 'roi': {
      need(2, 'Enter the amount invested and the final value.'); const [invested, final] = n; nonZero(invested, 'The investment must be above zero.');
      return { label: 'Return on investment', value: round2((final - invested) / invested * 100) + '%', detail: `Gain ${round2(final - invested)}` };
    }
    case 'roas': {
      need(2, 'Enter ad revenue and ad spend.'); const [revenue, spend] = n; nonZero(spend, 'The ad spend must be above zero.');
      return { label: 'Return on ad spend', value: round2(revenue / spend) + '×', detail: `Every 1 spent returns ${round2(revenue / spend)}` };
    }
    case 'ctr': {
      need(2, 'Enter impressions and clicks.'); const [impressions, clicks] = n; nonZero(impressions, 'Impressions must be above zero.');
      return { label: 'Click-through rate', value: round2(clicks / impressions * 100) + '%', detail: `${clicks} clicks from ${impressions} impressions` };
    }
    case 'cpc': {
      need(2, 'Enter the total cost and clicks.'); const [cost, clicks] = n; nonZero(clicks, 'Clicks must be above zero.');
      return { label: 'Cost per click', value: round2(cost / clicks).toFixed(2), detail: `Total cost ${round2(cost)}` };
    }
    case 'cpm': {
      need(2, 'Enter the total cost and impressions.'); const [cost, impressions] = n; nonZero(impressions, 'Impressions must be above zero.');
      return { label: 'Cost per thousand impressions', value: round2(cost / impressions * 1000).toFixed(2), detail: `Total cost ${round2(cost)}` };
    }
    case 'conversion': {
      need(2, 'Enter visitors and conversions.'); const [visitors, conversions] = n; nonZero(visitors, 'Visitors must be above zero.');
      return { label: 'Conversion rate', value: round2(conversions / visitors * 100) + '%', detail: `${conversions} conversions from ${visitors} visitors` };
    }
    default: throw new Error('Unknown business metric.');
  }
}

// ---------------------------------------------------------------- Dates

export function addDays(dateIso, days) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso || '');
  const amount = Math.trunc(Number(days));
  if (!match || !Number.isFinite(amount)) throw new Error('Choose a date and a whole number of days.');
  const date = new Date(Date.UTC(+match[1], +match[2] - 1, +match[3]) + amount * 86400000);
  return date.toISOString().slice(0, 10);
}

export function isoWeek(dateIso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso || '');
  if (!match) throw new Error('Choose a date.');
  const date = new Date(Date.UTC(+match[1], +match[2] - 1, +match[3]));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((date - yearStart) / 86400000 + 1) / 7);
  const startOfDayCount = Math.round((Date.UTC(+match[1], +match[2] - 1, +match[3]) - Date.UTC(+match[1], 0, 1)) / 86400000) + 1;
  return { week, isoYear: date.getUTCFullYear(), dayOfYear: startOfDayCount };
}

export function workingDays(startIso, endIso, holidays = []) {
  const parse = value => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || ''); if (!m) throw new Error('Choose both dates.'); return Date.UTC(+m[1], +m[2] - 1, +m[3]); };
  let start = parse(startIso), end = parse(endIso);
  const reversed = start > end;
  if (reversed) [start, end] = [end, start];
  const skip = new Set(holidays.map(value => value.trim()).filter(Boolean));
  let count = 0;
  for (let time = start; time <= end; time += 86400000) {
    const day = new Date(time).getUTCDay();
    if (day !== 0 && day !== 6 && !skip.has(new Date(time).toISOString().slice(0, 10))) count++;
  }
  return { count, reversed };
}

function zoneOffsetMinutes(zone, instant) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(instant));
  const get = type => Number(parts.find(part => part.type === type).value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return Math.round((asUtc - Math.floor(instant / 1000) * 1000) / 60000);
}

export function convertTimeZone(localValue, fromZone, toZone) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(localValue || '');
  if (!match) throw new Error('Choose a date and time.');
  for (const zone of [fromZone, toZone]) {
    try { new Intl.DateTimeFormat('en-US', { timeZone: zone }); } catch { throw new Error(`Unknown time zone: ${zone}`); }
  }
  const wall = Date.UTC(+match[1], +match[2] - 1, +match[3], +match[4], +match[5]);
  let instant = wall;
  for (let i = 0; i < 2; i++) instant = wall - zoneOffsetMinutes(fromZone, instant) * 60000;
  const formatted = zone => new Intl.DateTimeFormat('en-GB', { timeZone: zone, dateStyle: 'full', timeStyle: 'short' }).format(new Date(instant));
  return { utc: new Date(instant).toISOString(), from: formatted(fromZone), to: formatted(toZone), offsetMinutes: zoneOffsetMinutes(toZone, instant) };
}

// ---------------------------------------------------------------- Encoding & security

export function jsonTool(text, mode) {
  const source = String(text).trim();
  if (!source) throw new Error('Paste some JSON first.');
  if (mode === 'escape') return JSON.stringify(source);
  if (mode === 'unescape') {
    try { const value = JSON.parse(source.startsWith('"') ? source : `"${source}"`); if (typeof value !== 'string') throw new Error(); return value; }
    catch { throw new Error('Enter a JSON string literal, such as "line one\\nline two".'); }
  }
  const data = JSON.parse(source);
  if (mode === 'sort') return JSON.stringify(sortKeys(data), null, 2);
  if (mode === 'flatten') return JSON.stringify(flatten(data), null, 2);
  if (mode === 'unflatten') return JSON.stringify(unflatten(data), null, 2);
  if (mode === 'minify') return JSON.stringify(data);
  throw new Error('Choose a JSON operation.');
}
function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, sortKeys(value[key])]));
  return value;
}
function flatten(value, prefix = '', out = {}) {
  if (Array.isArray(value) && value.length) value.forEach((item, index) => flatten(item, prefix ? `${prefix}.${index}` : String(index), out));
  else if (value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length) for (const key of Object.keys(value)) flatten(value[key], prefix ? `${prefix}.${key}` : key, out);
  else out[prefix] = value;
  return out;
}
function unflatten(object) {
  if (!object || typeof object !== 'object' || Array.isArray(object)) throw new Error('Unflatten expects a JSON object with dot-path keys.');
  const root = {};
  for (const [path, value] of Object.entries(object)) {
    const keys = path.split('.');
    let node = root;
    keys.slice(0, -1).forEach(key => { node[key] = node[key] && typeof node[key] === 'object' ? node[key] : {}; node = node[key]; });
    node[keys.at(-1)] = value;
  }
  const arrayify = value => {
    if (!value || typeof value !== 'object') return value;
    const keys = Object.keys(value);
    if (keys.length && keys.every(key => /^\d+$/.test(key))) return keys.map(Number).sort((a, b) => a - b).map(key => arrayify(value[key]));
    for (const key of keys) value[key] = arrayify(value[key]);
    return value;
  };
  return arrayify(root);
}

export const TRACKING_PARAMS = /^(utm_[a-z_]+|fbclid|gclid|dclid|msclkid|yclid|mc_cid|mc_eid|igshid|ref_src|_hsenc|_hsmi|vero_id)$/i;
function normaliseUrl(input) {
  const raw = String(input).trim();
  if (!raw) throw new Error('Paste a URL first.');
  try { return new URL(raw); } catch {
    try { return new URL(/^[\w.-]+\.[a-z]{2,}/i.test(raw) ? 'https://' + raw : raw); } catch { throw new Error('That is not a valid URL.'); }
  }
}
export function parseUrl(input) {
  const url = normaliseUrl(input);
  return {
    protocol: url.protocol, username: url.username, password: url.password ? '••••' : '', hostname: url.hostname,
    port: url.port || '(default)', pathname: url.pathname, search: url.search, hash: url.hash, origin: url.origin,
    params: [...url.searchParams].map(([key, value]) => ({ key, value }))
  };
}
export function cleanUrl(input) {
  const url = normaliseUrl(input);
  const removed = [];
  for (const key of [...url.searchParams.keys()]) if (TRACKING_PARAMS.test(key)) { removed.push(key); url.searchParams.delete(key); }
  return { url: url.href, removed: [...new Set(removed)] };
}
export function buildUtmUrl({ url, source, medium, campaign, term = '', content = '' }) {
  if (!source || !medium || !campaign) throw new Error('Source, medium and campaign are required.');
  const target = normaliseUrl(url);
  const pairs = { utm_source: source, utm_medium: medium, utm_campaign: campaign, utm_term: term, utm_content: content };
  for (const [key, value] of Object.entries(pairs)) if (value) target.searchParams.set(key, value);
  return target.href;
}
export function parseQuery(input) {
  const raw = String(input).trim();
  const query = raw.includes('?') ? raw.slice(raw.indexOf('?') + 1).split('#')[0] : raw;
  const entries = [...new URLSearchParams(query)].map(([key, value]) => ({ key, value }));
  if (!entries.length) throw new Error('No query parameters found. Paste a URL or key=value pairs.');
  return entries;
}

export function decodeJwt(token) {
  const parts = String(token).trim().split('.');
  if (parts.length !== 3) throw new Error('A JWT has three dot-separated parts.');
  const json = part => {
    try { return JSON.parse(decodeUtf8(base64UrlToBytes(part))); } catch { throw new Error('The header or payload is not valid base64url JSON.'); }
  };
  const header = json(parts[0]), payload = json(parts[1]);
  const time = value => typeof value === 'number' ? new Date(value * 1000).toISOString() : undefined;
  return {
    header, payload, signature: parts[2], signingInput: parts[0] + '.' + parts[1],
    issuedAt: time(payload.iat), notBefore: time(payload.nbf), expiresAt: time(payload.exp),
    expired: typeof payload.exp === 'number' ? payload.exp * 1000 < Date.now() : null
  };
}
function base64UrlToBytes(part) {
  const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
  return base64ToBytes(base64 + '='.repeat((4 - base64.length % 4) % 4));
}
export async function verifyJwt(token, secret) {
  const decoded = decodeJwt(token);
  const hashes = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' };
  const hash = hashes[decoded.header.alg];
  if (!hash) throw new Error(`Signature verification supports HS256, HS384 and HS512 only (token uses ${decoded.header.alg}).`);
  if (!secret) throw new Error('Enter the shared secret to verify the signature.');
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash }, false, ['sign']);
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(decoded.signingInput)));
  const expected = bytesToBase64(signature).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return expected === decoded.signature;
}

export function base32Encode(bytes) {
  let bits = 0, value = 0, out = '';
  for (const byte of bytes) {
    value = ((value << 8) | byte) & 0xffff; bits += 8;
    while (bits >= 5) { bits -= 5; out += B32[(value >> bits) & 31]; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}
export { base32ToBytes };

export async function totp(secret, { time = Date.now(), period = 30, digits = 6, hash = 'SHA-1' } = {}) {
  const keyBytes = base32ToBytes(secret);
  if (!keyBytes.length) throw new Error('Enter a Base32 secret, such as JBSWY3DPEHPK3PXP.');
  if (!Number.isInteger(digits) || digits < 6 || digits > 8) throw new Error('Digits must be 6, 7 or 8.');
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash }, false, ['sign']);
  let counter = Math.floor(time / 1000 / period);
  const message = new Uint8Array(8);
  for (let i = 7; i >= 0; i--) { message[i] = counter % 256; counter = Math.floor(counter / 256); }
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, message));
  const offset = sig[sig.length - 1] & 15;
  const code = ((sig[offset] & 127) * 2 ** 24 + sig[offset + 1] * 65536 + sig[offset + 2] * 256 + sig[offset + 3]) % 10 ** digits;
  return { code: String(code).padStart(digits, '0'), secondsLeft: period - Math.floor(time / 1000) % period };
}

export function buildQueryString(text) {
  const pairs = String(text).split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => {
    const index = line.indexOf('=');
    if (index < 1) throw new Error(`“${line}” should be written as key=value.`);
    return [line.slice(0, index).trim(), line.slice(index + 1).trim()];
  });
  if (!pairs.length) throw new Error('Enter one key=value pair per line.');
  return '?' + pairs.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join('&');
}

export function shuffled(items) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) { const j = randomIndex(i + 1); [list[i], list[j]] = [list[j], list[i]]; }
  return list;
}

export function randomFrom(alphabet, length) {
  const size = Math.trunc(Number(length));
  if (!alphabet || alphabet.length < 2) throw new Error('The alphabet needs at least two characters.');
  if (!Number.isInteger(size) || size < 1 || size > 1024) throw new Error('Length must be from 1 to 1024.');
  return Array.from({ length: size }, () => alphabet[randomIndex(alphabet.length)]).join('');
}
export function randomBytes(count) {
  const size = Math.trunc(Number(count));
  if (!Number.isInteger(size) || size < 1 || size > 1024) throw new Error('Choose from 1 to 1024 bytes.');
  const bytes = new Uint8Array(size);
  crypto.getRandomValues(bytes);
  return bytes;
}
export function bytesHex(bytes) { return [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join(''); }
export function bytesBase64Url(bytes) { return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }

const PBKDF2_ITERATIONS = 600000;
async function deriveAesKey(password, salt) {
  const base = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function encryptText(plaintext, password) {
  if (!password || password.length < 8) throw new Error('Use a password of at least 8 characters.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(password, salt);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(String(plaintext))));
  const packed = new Uint8Array(salt.length + iv.length + cipher.length);
  packed.set(salt, 0); packed.set(iv, salt.length); packed.set(cipher, salt.length + iv.length);
  return 'JK1.' + bytesToBase64(packed);
}
export async function decryptText(token, password) {
  const source = String(token).trim();
  if (!source.startsWith('JK1.')) throw new Error('This is not text encrypted by this tool (it should start with JK1.).');
  if (!password) throw new Error('Enter the password.');
  let packed;
  try { packed = base64ToBytes(source.slice(4)); } catch { throw new Error('The encrypted text is damaged.'); }
  if (packed.length < 29) throw new Error('The encrypted text is too short.');
  const salt = packed.slice(0, 16), iv = packed.slice(16, 28), cipher = packed.slice(28);
  const key = await deriveAesKey(password, salt);
  try {
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher));
  } catch {
    throw new Error('Wrong password, or the encrypted text has been changed.');
  }
}

// ---------------------------------------------------------------- Developer

export function xmlFormat(text, mode = 'pretty') {
  const source = String(text).trim();
  if (!source) throw new Error('Paste some XML first.');
  const tokens = source.replace(/>\s+</g, '><').match(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<![^>]*>|<\/?[^>]+>|[^<]+/g) || [];
  if (mode === 'minify') return tokens.map(token => /^\s+$/.test(token) ? '' : token.trim()).join('');
  // Simple elements keep their text on the opening line: <name>Ada</name>.
  let depth = 0, afterOpen = false, inline = false;
  const lines = [];
  for (const raw of tokens) {
    const token = raw.trim();
    if (!token) continue;
    if (!token.startsWith('<')) {
      if (afterOpen) { lines[lines.length - 1] += token; inline = true; afterOpen = false; }
      else lines.push('  '.repeat(depth) + token);
      continue;
    }
    if (token.startsWith('</')) {
      depth = Math.max(0, depth - 1);
      if (inline) lines[lines.length - 1] += token; else lines.push('  '.repeat(depth) + token);
      inline = false; afterOpen = false;
      continue;
    }
    lines.push('  '.repeat(depth) + token);
    inline = false;
    const selfClosing = /\/>$/.test(token) || token.startsWith('<!') || token.startsWith('<?');
    if (selfClosing) afterOpen = false; else { depth++; afterOpen = true; }
  }
  return lines.join('\n');
}
export function xmlWellFormed(text) {
  const fail = message => ({ valid: false, message });
  const tokens = String(text).match(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<![^>]*>|<\/?[^>]+>|[^<]+/g) || [];
  const stack = [];
  let roots = 0;
  for (const token of tokens) {
    if (token.startsWith('<!--') || token.startsWith('<![CDATA[') || token.startsWith('<?') || token.startsWith('<!')) continue;
    if (token[0] !== '<') {
      if (!stack.length && token.trim()) return fail('Text appears outside the root element.');
      if (/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/i.test(token)) return fail('An “&” must be written as &amp;.');
      continue;
    }
    if (token.startsWith('</')) {
      const match = /^<\/\s*([^\s>]+)\s*>$/.exec(token);
      if (!match) return fail(`Malformed closing tag ${token.slice(0, 40)}`);
      if (!stack.length) return fail(`</${match[1]}> has no matching opening tag.`);
      const open = stack.pop();
      if (open !== match[1]) return fail(`</${match[1]}> does not match <${open}>.`);
      continue;
    }
    const match = /^<([A-Za-z_][\w.:-]*)((?:\s+[^\s=]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>$/.exec(token);
    if (!match) return fail(`Malformed tag ${token.slice(0, 40)}`);
    if (!stack.length && ++roots > 1) return fail('There is more than one root element.');
    if (!match[3]) stack.push(match[1]);
  }
  if (stack.length) return fail(`<${stack.at(-1)}> is never closed.`);
  if (!roots) return fail('No root element was found.');
  return { valid: true, message: 'Well-formed XML.' };
}

export const HTTP_STATUS = [
  [100, 'Continue', 'The client may continue sending the request body.'], [101, 'Switching Protocols', 'The server agrees to switch protocols.'],
  [200, 'OK', 'The request succeeded.'], [201, 'Created', 'A new resource was created.'], [202, 'Accepted', 'The request was accepted for later processing.'],
  [204, 'No Content', 'Success with no response body.'], [206, 'Partial Content', 'The server returned part of the resource (range request).'],
  [301, 'Moved Permanently', 'The resource has a new permanent URL.'], [302, 'Found', 'Temporary redirect to another URL.'],
  [304, 'Not Modified', 'The cached copy is still valid.'], [307, 'Temporary Redirect', 'Redirect that keeps the request method.'],
  [308, 'Permanent Redirect', 'Permanent redirect that keeps the request method.'], [400, 'Bad Request', 'The request is malformed.'],
  [401, 'Unauthorized', 'Authentication is required or has failed.'], [403, 'Forbidden', 'The server refuses to authorise the request.'],
  [404, 'Not Found', 'The resource does not exist.'], [405, 'Method Not Allowed', 'The HTTP method is not supported for this resource.'],
  [406, 'Not Acceptable', 'No response matches the Accept headers.'], [408, 'Request Timeout', 'The server timed out waiting for the request.'],
  [409, 'Conflict', 'The request conflicts with the current state.'], [410, 'Gone', 'The resource was deliberately removed.'],
  [411, 'Length Required', 'A Content-Length header is required.'], [413, 'Payload Too Large', 'The request body is too large.'],
  [415, 'Unsupported Media Type', 'The payload format is not supported.'], [416, 'Range Not Satisfiable', 'The requested range cannot be served.'],
  [422, 'Unprocessable Content', 'The request is well-formed but semantically invalid.'], [425, 'Too Early', 'The server will not process a request that might be replayed.'],
  [429, 'Too Many Requests', 'Rate limit exceeded; see Retry-After.'], [500, 'Internal Server Error', 'An unexpected server error occurred.'],
  [501, 'Not Implemented', 'The server does not support the requested method.'], [502, 'Bad Gateway', 'An upstream server returned an invalid response.'],
  [503, 'Service Unavailable', 'The server is temporarily unable to handle requests.'], [504, 'Gateway Timeout', 'An upstream server did not respond in time.']
];

export function chmodFromOctal(octal) {
  const text = String(octal).trim();
  if (!/^[0-7]{3,4}$/.test(text)) throw new Error('Enter three or four octal digits, such as 755.');
  const digits = text.slice(-3).split('').map(Number);
  const names = ['owner', 'group', 'others'];
  const symbolic = digits.map(digit => (digit & 4 ? 'r' : '-') + (digit & 2 ? 'w' : '-') + (digit & 1 ? 'x' : '-')).join('');
  return { octal: text.slice(-3), symbolic, rows: digits.map((digit, index) => ({ who: names[index], read: !!(digit & 4), write: !!(digit & 2), execute: !!(digit & 1) })) };
}
export function octalFromBits(bits) {
  return bits.map(row => (row.read ? 4 : 0) + (row.write ? 2 : 0) + (row.execute ? 1 : 0)).join('');
}

export function parseSemver(text) {
  const match = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/.exec(String(text).trim());
  if (!match) throw new Error('Enter a version such as 1.4.2, 2.0.0-beta.1 or 1.0.0+build.5.');
  return { major: +match[1], minor: +match[2], patch: +match[3], prerelease: match[4] ? match[4].split('.') : [], build: match[5] ? match[5].split('.') : [] };
}
export function compareSemver(a, b) {
  for (const key of ['major', 'minor', 'patch']) if (a[key] !== b[key]) return a[key] < b[key] ? -1 : 1;
  if (!a.prerelease.length && !b.prerelease.length) return 0;
  if (!a.prerelease.length) return 1;
  if (!b.prerelease.length) return -1;
  for (let i = 0; i < Math.max(a.prerelease.length, b.prerelease.length); i++) {
    const x = a.prerelease[i], y = b.prerelease[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const xNum = /^\d+$/.test(x), yNum = /^\d+$/.test(y);
    if (xNum && yNum && x !== y) return Number(x) < Number(y) ? -1 : 1;
    if (xNum !== yNum) return xNum ? -1 : 1;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}
export function bumpSemver(version, part) {
  const v = parseSemver(version);
  if (part === 'major') return `${v.major + 1}.0.0`;
  if (part === 'minor') return `${v.major}.${v.minor + 1}.0`;
  if (part === 'patch') return `${v.major}.${v.minor}.${v.patch + 1}`;
  throw new Error('Choose major, minor or patch.');
}

export function subnetInfo(cidr) {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/.exec(String(cidr).trim());
  if (!match) throw new Error('Enter an IPv4 address with a prefix, such as 192.168.1.0/24.');
  const octets = match.slice(1, 5).map(Number), prefix = Number(match[5]);
  if (octets.some(o => o > 255) || prefix > 32) throw new Error('Each octet must be 0–255 and the prefix 0–32.');
  const toInt = list => list.reduce((acc, o) => (acc << 8 | o) >>> 0, 0);
  const toText = int => [24, 16, 8, 0].map(shift => (int >>> shift) & 255).join('.');
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const address = toInt(octets), network = (address & mask) >>> 0, broadcast = (network | (~mask >>> 0)) >>> 0;
  const total = 2 ** (32 - prefix);
  const hosts = prefix >= 31 ? total : total - 2;
  const first = prefix >= 31 ? network : network + 1, last = prefix >= 31 ? broadcast : broadcast - 1;
  return {
    address: toText(address), network: toText(network), broadcast: toText(broadcast), mask: toText(mask), wildcard: toText(~mask >>> 0),
    firstHost: toText(first), lastHost: toText(last), hosts, prefix
  };
}

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;
function parseHex(value) {
  const match = HEX.exec(String(value).trim());
  if (!match) throw new Error('Enter a 3- or 6-digit hex colour such as #6744ed.');
  const hex = match[1].length === 3 ? [...match[1]].map(c => c + c).join('') : match[1];
  return [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
}
const luminance = rgb => {
  const [r, g, b] = rgb.map(channel => { const c = channel / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export function contrastCheck(foreground, background) {
  const a = luminance(parseHex(foreground)), b = luminance(parseHex(background));
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const pass = value => ratio >= value;
  return {
    ratio: Math.round(ratio * 100) / 100,
    aaNormal: pass(4.5), aaLarge: pass(3), aaaNormal: pass(7), aaaLarge: pass(4.5), aaNonText: pass(3)
  };
}

export function gradientCss({ type = 'linear', angle = 90, stops = [] }) {
  const valid = stops.filter(stop => HEX.test(stop.color) && Number.isFinite(stop.pos));
  if (valid.length < 2) throw new Error('A gradient needs at least two colour stops with valid hex colours.');
  const list = valid.map(stop => `#${parseHex(stop.color).map(c => c.toString(16).padStart(2, '0')).join('')} ${Math.min(100, Math.max(0, stop.pos))}%`).join(', ');
  if (type === 'radial') return `radial-gradient(circle, ${list})`;
  if (type === 'conic') return `conic-gradient(from ${Number(angle) || 0}deg, ${list})`;
  return `linear-gradient(${Number(angle) || 0}deg, ${list})`;
}

export function boxShadowCss(layers) {
  const parts = layers.map(layer => {
    const [r, g, b] = parseHex(layer.color);
    const alpha = Math.min(1, Math.max(0, Number(layer.alpha)));
    const inset = layer.inset ? 'inset ' : '';
    return `${inset}${Math.round(layer.x)}px ${Math.round(layer.y)}px ${Math.max(0, Math.round(layer.blur))}px ${Math.round(layer.spread)}px rgba(${r}, ${g}, ${b}, ${alpha})`;
  });
  if (!parts.length) throw new Error('Add at least one shadow layer.');
  return parts.join(', ');
}

export function clampCss({ minSize, maxSize, minViewport, maxViewport, base = 16 }) {
  const [minS, maxS, minV, maxV] = [minSize, maxSize, minViewport, maxViewport].map(Number);
  if (![minS, maxS, minV, maxV, base].every(Number.isFinite) || maxV <= minV || base <= 0) throw new Error('The maximum viewport must be wider than the minimum viewport.');
  const slope = (maxS - minS) / (maxV - minV);
  const intercept = minS - slope * minV;
  const rem = px => +(px / base).toFixed(4);
  return `clamp(${rem(minS)}rem, ${rem(intercept)}rem + ${+(slope * 100).toFixed(4)}vw, ${rem(maxS)}rem)`;
}

export function pxRem(value, direction, base = 16) {
  const number = Number(value), root = Number(base);
  if (!Number.isFinite(number) || !(root > 0)) throw new Error('Enter a number and a base size above zero.');
  return direction === 'toRem' ? +(number / root).toFixed(4) : +(number * root).toFixed(4);
}
