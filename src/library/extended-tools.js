// Local-first utilities added to the central directory. Transform functions are
// pure where possible so they can be exercised independently from the UI.
const $ = (selector, root = document) => root.querySelector(selector);
const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function cleanText(text, mode) {
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
  if (mode === 'trim') return lines.map(line => line.trim()).join('\n').trim();
  if (mode === 'blank') return lines.filter(line => line.trim()).join('\n');
  if (mode === 'duplicates') return [...new Set(lines)].join('\n');
  if (mode === 'spaces') return lines.map(line => line.replace(/[\t\f\v ]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  throw new Error('Unknown text-cleaning operation.');
}

export function transformLines(text, mode) {
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
  if (mode === 'sort') return lines.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })).join('\n');
  if (mode === 'reverse') return lines.reverse().join('\n');
  if (mode === 'unique') return [...new Set(lines)].join('\n');
  if (mode === 'nonempty') return lines.filter(line => line.trim()).join('\n');
  throw new Error('Unknown line operation.');
}

export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false, closedQuote = false;
  const source = String(text).replace(/^\uFEFF/, '');
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') { quoted = false; closedQuote = true; }
      else cell += char;
    } else if (closedQuote && char !== ',' && char !== '\n' && char !== '\r') {
      throw new Error('CSV has characters after a closing quote.');
    } else if (char === '"') {
      if (cell !== '') throw new Error('CSV has a quote inside an unquoted field.');
      quoted = true;
    } else if (char === ',') { row.push(cell); cell = ''; closedQuote = false; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = ''; closedQuote = false;
    } else cell += char;
  }
  if (quoted) throw new Error('CSV has an unclosed quoted field.');
  if (cell.length || row.length || (!rows.length && source.length)) { row.push(cell); rows.push(row); }
  while (rows.length && rows.at(-1).length === 1 && rows.at(-1)[0] === '') rows.pop();
  return rows;
}

export function csvToJson(text) {
  const rows = parseCsv(text);
  if (!rows.length) return '[]';
  const headers = rows[0].map((name, index) => name || `column_${index + 1}`);
  if (new Set(headers).size !== headers.length) throw new Error('CSV column names must be unique to create unambiguous JSON.');
  return JSON.stringify(rows.slice(1).map(row => Object.fromEntries(headers.map((header, index) => [header, row[index] ?? '']))), null, 2);
}

export function jsonToCsv(text) {
  const data = JSON.parse(text);
  if (!Array.isArray(data) || data.some(item => !item || typeof item !== 'object' || Array.isArray(item))) {
    throw new Error('JSON to CSV expects an array of objects.');
  }
  const headers = [...new Set(data.flatMap(item => Object.keys(item)))];
  const quote = value => {
    const string = value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
    return /[",\r\n]/.test(string) ? `"${string.replace(/"/g, '""')}"` : string;
  };
  return [headers.map(quote).join(','), ...data.map(item => headers.map(key => quote(item[key])).join(','))].join('\n');
}

export function compareLines(left, right) {
  const a = String(left).replace(/\r\n?/g, '\n').split('\n');
  const b = String(right).replace(/\r\n?/g, '\n').split('\n');
  const n = a.length, m = b.length;
  if ((n + 1) * (m + 1) > 1_000_000) throw new Error('Comparison is limited to one million line-pairs. Split large texts into smaller sections.');
  const width = m + 1;
  const table = new Uint32Array((n + 1) * width);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    table[i * width + j] = a[i] === b[j]
      ? table[(i + 1) * width + j + 1] + 1
      : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
  }
  const result = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { result.push({ type: 'same', text: a[i++] }); j++; }
    else if (j < m && (i === n || table[i * width + j + 1] > table[(i + 1) * width + j])) result.push({ type: 'added', text: b[j++] });
    else result.push({ type: 'removed', text: a[i++] });
  }
  return result;
}

export function toSlug(text) {
  return String(text).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export function unixTimestamp(input) {
  const raw = String(input).trim();
  if (!raw) throw new Error('Enter a Unix timestamp or date.');
  const numeric = Number(raw);
  const milliseconds = Number.isFinite(numeric) ? (Math.abs(numeric) < 1e11 ? numeric * 1000 : numeric) : Date.parse(raw);
  if (!Number.isFinite(milliseconds)) throw new Error('Enter a valid timestamp or date string.');
  const date = new Date(milliseconds);
  if (Number.isNaN(date.getTime())) throw new Error('Date is outside the supported range.');
  return { seconds: Math.floor(milliseconds / 1000), milliseconds: Math.trunc(milliseconds), iso: date.toISOString(), utc: date.toUTCString() };
}

function rejectionRandom(max) {
  if (!Number.isSafeInteger(max) || max < 1 || max > 65536) throw new Error('Invalid random selection range.');
  const limit = Math.floor(65536 / max) * max;
  const value = new Uint16Array(1);
  do { crypto.getRandomValues(value); } while (value[0] >= limit);
  return value[0] % max;
}
export function generatePassword(length = 20, options = {}) {
  const size = Math.max(8, Math.min(128, Math.trunc(Number(length) || 20)));
  const groups = [
    options.lower !== false ? 'abcdefghijkmnopqrstuvwxyz' : '',
    options.upper !== false ? 'ABCDEFGHJKLMNPQRSTUVWXYZ' : '',
    options.numbers !== false ? '23456789' : '',
    options.symbols ? '!#$%&()*+,-./:;=?@[]^_{|}~' : ''
  ].filter(Boolean);
  if (!groups.length) throw new Error('Select at least one character group.');
  if (size < groups.length) throw new Error('Password length must fit each selected character group.');
  const chars = groups.map(group => group[rejectionRandom(group.length)]);
  const all = groups.join('');
  while (chars.length < size) chars.push(all[rejectionRandom(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) { const j = rejectionRandom(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return chars.join('');
}

export function dateDifference(from, to) {
  const parse = value => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) throw new Error('Choose both dates.');
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    if (date.toISOString().slice(0, 10) !== value) throw new Error('Enter valid calendar dates.');
    return date;
  };
  const a = parse(from), b = parse(to);
  return Math.round(Math.abs(b - a) / 86400000);
}

export function calculateGST(amountValue, rateValue = 10, mode = 'exclusive') {
  const amount = Number(amountValue), rate = Number(rateValue);
  if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(rate) || rate < 0 || rate > 100) throw new Error('Enter a non-negative amount and a tax rate from 0 to 100%.');
  if (!['exclusive', 'inclusive'].includes(mode)) throw new Error('Choose whether the amount includes tax.');
  const net = mode === 'exclusive' ? amount : amount / (1 + rate / 100);
  const tax = mode === 'exclusive' ? amount * rate / 100 : amount - net;
  const round = value => Math.round((value + Number.EPSILON) * 100) / 100;
  return { net: round(net), tax: round(tax), total: round(net + tax), rate };
}

export function compoundInterest(principalValue, rateValue, yearsValue, frequencyValue = 12) {
  const principal = Number(principalValue), rate = Number(rateValue), years = Number(yearsValue), frequency = Number(frequencyValue);
  if (!Number.isFinite(principal) || principal < 0 || !Number.isFinite(rate) || rate < -100 || rate > 1000 || !Number.isFinite(years) || years < 0 || years > 1000 || ![1, 2, 4, 12, 365].includes(frequency)) throw new Error('Enter valid values: principal ≥ 0, rate −100% to 1000%, years 0–1000 and a supported compounding interval.');
  const result = principal * (1 + rate / 100 / frequency) ** (frequency * years);
  if (!Number.isFinite(result)) throw new Error('The result exceeds the calculator range. Try a shorter period or lower rate.');
  const round = value => Math.round((value + Number.EPSILON) * 100) / 100;
  return { principal: round(principal), final: round(result), interest: round(result - principal) };
}

export function secureRandomIntegers(minValue, maxValue, quantityValue = 1, unique = false) {
  const min = Number(minValue), max = Number(maxValue), quantity = Math.trunc(Number(quantityValue));
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) throw new Error('Use safe integer bounds and a quantity between 1 and 100.');
  const low = BigInt(min), span = BigInt(max) - low + 1n;
  if (unique && BigInt(quantity) > span) throw new Error('Unique quantity cannot exceed the number of possible values.');
  const space = 1n << 64n, limit = (space / span) * span, sample = new Uint32Array(2), values = [];
  const selected = new Set();
  while (values.length < quantity) {
    crypto.getRandomValues(sample);
    const candidate = (BigInt(sample[0]) << 32n) | BigInt(sample[1]);
    if (candidate >= limit) continue;
    const value = Number(low + candidate % span);
    if (unique && selected.has(value)) continue;
    selected.add(value); values.push(value);
  }
  return values;
}

export function renderExtendedTool(root, id) {
  if (id === 'gst-calculator') return gstUI(root);
  if (id === 'interest-calculator') return interestUI(root);
  if (id === 'random-number') return randomNumberUI(root);
  if (id === 'text-cleaner') return textCleanerUI(root);
  if (id === 'line-tools') return lineToolsUI(root);
  if (id === 'text-compare') return textCompareUI(root);
  if (id === 'csv-json') return csvJsonUI(root);
  if (id === 'timestamp-converter') return timestampUI(root);
  if (id === 'password-generator') return passwordUI(root);
  if (id === 'date-calculator') return dateUI(root);
  if (id === 'file-checksum') return checksumUI(root);
  if (id === 'regex-tester') return regexUI(root);
  if (id === 'markdown-preview') return markdownUI(root);
  if (id === 'slug-generator') return slugUI(root);
  throw new Error(`No implementation registered for ${id}.`);
}

function textCleanerUI(root) {
  root.innerHTML = '<label class="utility-field"><span>Text to clean</span><textarea data-source placeholder="Paste text here…"></textarea></label><div class="utility-actions"><button data-mode="trim">Trim lines</button><button data-mode="blank">Remove blank lines</button><button data-mode="duplicates">Remove duplicate lines</button><button data-mode="spaces">Normalize whitespace</button></div><div class="utility-output"><div class="utility-output-head"><strong>Cleaned text</strong><button type="button" class="utility-copy" data-copy>Copy</button></div><pre data-output aria-live="polite"></pre></div><p class="utility-hint" data-status role="status">Text stays in this browser tab.</p>';
  root.addEventListener('click', event => { const button = event.target.closest('[data-mode]'); if (!button) return; $('[data-output]', root).textContent = cleanText($('[data-source]', root).value, button.dataset.mode); $('[data-status]', root).textContent = 'Text cleaned locally.'; });
}
function lineToolsUI(root) {
  root.innerHTML = '<label class="utility-field"><span>One item per line</span><textarea data-source placeholder="Paste lines here…"></textarea></label><div class="utility-actions"><button data-lines="sort">Sort A–Z</button><button data-lines="reverse">Reverse</button><button data-lines="unique">Remove duplicates</button><button data-lines="nonempty">Remove empty lines</button></div><div class="utility-output"><div class="utility-output-head"><strong>Result</strong><button type="button" class="utility-copy" data-copy>Copy</button></div><pre data-output aria-live="polite"></pre></div>';
  root.addEventListener('click', event => { const button = event.target.closest('[data-lines]'); if (button) $('[data-output]', root).textContent = transformLines($('[data-source]', root).value, button.dataset.lines); });
}
function textCompareUI(root) {
  root.innerHTML = '<div class="utility-fields-row"><label class="utility-field"><span>Original text</span><textarea data-left placeholder="Original…"></textarea></label><label class="utility-field"><span>Changed text</span><textarea data-right placeholder="Changed…"></textarea></label></div><div class="utility-actions"><button data-compare>Compare lines</button></div><div class="utility-output"><div class="utility-output-head"><strong>Line-by-line diff</strong><span data-counts aria-live="polite"></span></div><pre data-diff class="diff-output"></pre></div><p class="utility-hint">Green lines were added; red lines were removed. Comparison is local and capped at one million line-pairs.</p>';
  root.addEventListener('click', event => { if (!event.target.closest('[data-compare]')) return; const out = $('[data-diff]', root); try { const parts = compareLines($('[data-left]', root).value, $('[data-right]', root).value); out.innerHTML = parts.map(part => `<span class="diff-${part.type}">${part.type === 'added' ? '+ ' : part.type === 'removed' ? '− ' : '  '}${escapeHtml(part.text) || ' '}</span>`).join('\n'); $('[data-counts]', root).textContent = `${parts.filter(x => x.type === 'added').length} added · ${parts.filter(x => x.type === 'removed').length} removed`; } catch (error) { out.textContent = error.message; } });
}
function csvJsonUI(root) {
  root.innerHTML = '<label class="utility-field"><span>CSV or JSON</span><textarea data-source placeholder="Paste a CSV table or JSON array of objects…"></textarea></label><div class="utility-actions"><button data-csv="to-json">CSV → JSON</button><button data-csv="to-csv">JSON → CSV</button></div><div class="utility-output"><div class="utility-output-head"><strong>Converted data</strong><button type="button" class="utility-copy" data-copy>Copy</button></div><pre data-output aria-live="polite"></pre></div><p class="utility-hint" data-status role="status">CSV parsing supports quoted fields and escaped quotes. The first CSV row supplies the column names.</p>';
  root.addEventListener('click', event => { const button = event.target.closest('[data-csv]'); if (!button) return; try { $('[data-output]', root).textContent = button.dataset.csv === 'to-json' ? csvToJson($('[data-source]', root).value) : jsonToCsv($('[data-source]', root).value); $('[data-status]', root).textContent = 'Conversion complete. Source data was not uploaded.'; } catch (error) { $('[data-output]', root).textContent = ''; $('[data-status]', root).textContent = error.message; } });
}
function timestampUI(root) {
  root.innerHTML = '<label class="utility-field"><span>Unix timestamp (seconds or milliseconds) or date string</span><input data-time placeholder="e.g. 1735689600 or 2025-01-01T00:00:00Z"></label><div class="utility-actions"><button data-time-convert>Convert timestamp</button></div><div class="utility-output"><div class="utility-output-head"><strong>Timestamp details</strong><button type="button" class="utility-copy" data-copy>Copy</button></div><pre data-output aria-live="polite"></pre></div><p class="utility-hint" data-status role="status">Dates are shown in UTC. Values with fewer than 100 billion magnitude are treated as seconds.</p>';
  root.addEventListener('click', event => { if (!event.target.closest('[data-time-convert]')) return; try { const result = unixTimestamp($('[data-time]', root).value); $('[data-output]', root).textContent = `Unix seconds: ${result.seconds}\nUnix milliseconds: ${result.milliseconds}\nISO 8601: ${result.iso}\nUTC: ${result.utc}`; $('[data-status]', root).textContent = 'Timestamp converted locally.'; } catch (error) { $('[data-output]', root).textContent = error.message; } });
}
function passwordUI(root) {
  root.innerHTML = '<label class="utility-field"><span>Length (8–128)</span><input type="number" min="8" max="128" value="20" data-length></label><div class="utility-fields-row password-options"><label><input type="checkbox" checked data-lower> Lowercase</label><label><input type="checkbox" checked data-upper> Uppercase</label><label><input type="checkbox" checked data-numbers> Numbers</label><label><input type="checkbox" data-symbols> Symbols</label></div><div class="utility-actions"><button data-password>Generate password</button></div><div class="utility-output"><div class="utility-output-head"><strong>Random password</strong><button type="button" class="utility-copy" data-copy>Copy</button></div><pre data-output aria-live="polite"></pre></div><p class="utility-hint" data-status role="status">Generated on this device using the Web Crypto API. This is a generator, not a password manager.</p>';
  root.addEventListener('click', event => { if (!event.target.closest('[data-password]')) return; try { $('[data-output]', root).textContent = generatePassword($('[data-length]', root).value, { lower: $('[data-lower]', root).checked, upper: $('[data-upper]', root).checked, numbers: $('[data-numbers]', root).checked, symbols: $('[data-symbols]', root).checked }); $('[data-status]', root).textContent = 'Generated with the browser cryptographic random number generator.'; } catch (error) { $('[data-status]', root).textContent = error.message; } });
}
function gstUI(root) {
  root.innerHTML = '<div class="utility-fields-row"><label class="utility-field"><span>Amount</span><input type="number" min="0" step="0.01" value="100" data-amount></label><label class="utility-field"><span>Tax rate (%)</span><input type="number" min="0" max="100" step="0.1" value="10" data-rate></label></div><label class="utility-field"><span>Amount type</span><select data-tax-mode><option value="exclusive">Amount before tax</option><option value="inclusive">Amount already includes tax</option></select></label><div class="utility-actions"><button data-gst>Calculate</button></div><div class="utility-output"><div class="utility-output-head"><strong>Tax breakdown</strong></div><pre data-output aria-live="polite"></pre></div><p class="utility-hint">Rate is configurable; the default 10% is a starting value, not tax advice. Check the rate and rules that apply to your situation.</p>';
  root.addEventListener('click', event => { if (!event.target.closest('[data-gst]')) return; try { const result = calculateGST($('[data-amount]', root).value, $('[data-rate]', root).value, $('[data-tax-mode]', root).value); $('[data-output]', root).textContent = `Before tax: ${result.net.toFixed(2)}\nTax (${result.rate}%): ${result.tax.toFixed(2)}\nTotal: ${result.total.toFixed(2)}`; } catch (error) { $('[data-output]', root).textContent = error.message; } });
}
function interestUI(root) {
  root.innerHTML = '<div class="utility-fields-row"><label class="utility-field"><span>Starting balance</span><input type="number" min="0" step="0.01" value="1000" data-principal></label><label class="utility-field"><span>Annual interest (%)</span><input type="number" min="-100" max="1000" step="0.1" value="5" data-interest-rate></label></div><div class="utility-fields-row"><label class="utility-field"><span>Years</span><input type="number" min="0" max="1000" step="0.1" value="5" data-years></label><label class="utility-field"><span>Compounding</span><select data-frequency><option value="1">Annually</option><option value="2">Semi-annually</option><option value="4">Quarterly</option><option value="12" selected>Monthly</option><option value="365">Daily</option></select></label></div><div class="utility-actions"><button data-interest-calc>Calculate growth</button></div><div class="utility-output"><div class="utility-output-head"><strong>Projection</strong></div><pre data-output aria-live="polite"></pre></div><p class="utility-hint">Uses periodic compounding only. It excludes contributions, fees, inflation and tax; this is an estimate, not financial advice.</p>';
  root.addEventListener('click', event => { if (!event.target.closest('[data-interest-calc]')) return; try { const result = compoundInterest($('[data-principal]', root).value, $('[data-interest-rate]', root).value, $('[data-years]', root).value, $('[data-frequency]', root).value); $('[data-output]', root).textContent = `Principal: ${result.principal.toFixed(2)}\nEstimated interest: ${result.interest.toFixed(2)}\nEstimated final balance: ${result.final.toFixed(2)}`; } catch (error) { $('[data-output]', root).textContent = error.message; } });
}
function randomNumberUI(root) {
  root.innerHTML = '<div class="utility-fields-row"><label class="utility-field"><span>Minimum integer</span><input type="number" step="1" value="1" data-min></label><label class="utility-field"><span>Maximum integer</span><input type="number" step="1" value="100" data-max></label></div><label class="utility-field"><span>Quantity (1–100)</span><input type="number" min="1" max="100" step="1" value="10" data-quantity></label><label class="utility-hint"><input type="checkbox" data-unique> Values must be unique</label><div class="utility-actions"><button data-random>Generate numbers</button></div><div class="utility-output"><div class="utility-output-head"><strong>Random integers</strong><button type="button" class="utility-copy" data-copy>Copy</button></div><pre data-output aria-live="polite"></pre></div><p class="utility-hint">Uses the Web Crypto random number generator with rejection sampling. It is a number generator, not a cryptographic audit.</p>';
  root.addEventListener('click', event => { if (!event.target.closest('[data-random]')) return; try { $('[data-output]', root).textContent = secureRandomIntegers($('[data-min]', root).value, $('[data-max]', root).value, $('[data-quantity]', root).value, $('[data-unique]', root).checked).join('\n'); } catch (error) { $('[data-output]', root).textContent = error.message; } });
}
function dateUI(root) {
  root.innerHTML = '<div class="utility-fields-row"><label class="utility-field"><span>Start date</span><input type="date" data-start></label><label class="utility-field"><span>End date</span><input type="date" data-end></label></div><div class="utility-actions"><button data-date-calc>Calculate difference</button></div><div class="utility-output"><div class="utility-output-head"><strong>Date difference</strong></div><pre data-output aria-live="polite"></pre></div><p class="utility-hint">Counts complete calendar days between the selected dates; time zones and daylight-saving changes do not affect the result.</p>';
  const now = new Date(); $('[data-end]', root).value = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())).toISOString().slice(0, 10);
  root.addEventListener('click', event => { if (!event.target.closest('[data-date-calc]')) return; try { const days = dateDifference($('[data-start]', root).value, $('[data-end]', root).value); $('[data-output]', root).textContent = `${days.toLocaleString()} day${days === 1 ? '' : 's'}\n${(days / 7).toFixed(2)} weeks\n${(days / 365.2425).toFixed(2)} years (approximate)`; } catch (error) { $('[data-output]', root).textContent = error.message; } });
}
function checksumUI(root) {
  root.innerHTML = '<label class="utility-field"><span>Files to hash</span><input type="file" multiple data-files></label><div class="utility-actions"><button data-hash-files>Calculate SHA-256</button></div><div class="utility-output"><div class="utility-output-head"><strong>Checksums</strong><button type="button" class="utility-copy" data-copy>Copy</button></div><pre data-output aria-live="polite"></pre></div><p class="utility-hint" data-status role="status">Files are read locally into memory for Web Crypto hashing. For very large files, check available device memory first.</p>';
  root.addEventListener('click', async event => { if (!event.target.closest('[data-hash-files]')) return; const files = [...$('[data-files]', root).files]; if (!files.length) { $('[data-status]', root).textContent = 'Choose at least one file.'; return; } const output = $('[data-output]', root), status = $('[data-status]', root); output.textContent = ''; for (const file of files) { status.textContent = `Hashing ${file.name}…`; try { const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer()); output.textContent += `${[...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')}  ${file.name}\n`; } catch (error) { output.textContent += `Could not hash ${file.name}: ${error.message}\n`; } } status.textContent = `${files.length} file${files.length === 1 ? '' : 's'} processed locally.`; });
}
function runRegexInWorker(pattern, flags, text) {
  if (typeof Worker === 'undefined' || typeof Blob === 'undefined') return Promise.reject(new Error('This browser does not support isolated regular-expression testing.'));
  const source = `self.onmessage=({data})=>{try{const r=new RegExp(data.pattern,data.flags);const out=[];let m;while((m=r.exec(data.text))&&out.length<1000){out.push({value:m[0].slice(0,500),index:m.index,groups:m.slice(1).map(x=>String(x??'').slice(0,200))});if(!m[0].length)r.lastIndex++}self.postMessage({out})}catch(e){self.postMessage({error:e.message})}}`;
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  return new Promise((resolve, reject) => {
    const worker = new Worker(url);
    const cleanup = () => { worker.terminate(); URL.revokeObjectURL(url); };
    const timer = setTimeout(() => { cleanup(); reject(new Error('Pattern exceeded the 500 ms safety limit and was stopped.')); }, 500);
    worker.onmessage = event => { clearTimeout(timer); cleanup(); event.data.error ? reject(new Error(event.data.error)) : resolve(event.data.out); };
    worker.onerror = () => { clearTimeout(timer); cleanup(); reject(new Error('The isolated expression worker failed.')); };
    worker.postMessage({ pattern, flags, text });
  });
}
function regexUI(root) {
  root.innerHTML = '<div class="utility-fields-row"><label class="utility-field"><span>Regular expression (without slashes)</span><input data-pattern placeholder="\\btool\\b" maxlength="500"></label><label class="utility-field"><span>Flags</span><input data-flags value="g" maxlength="6" aria-label="Regular expression flags"></label></div><label class="utility-field"><span>Test text (up to 100,000 characters)</span><textarea data-source maxlength="100000" placeholder="Paste text to test…"></textarea></label><div class="utility-actions"><button data-regex>Find matches</button></div><div class="utility-output"><div class="utility-output-head"><strong>Matches</strong><span data-match-count aria-live="polite"></span></div><pre data-output></pre></div><p class="utility-hint" data-status role="status">Runs locally in a short-lived Web Worker with a 500 ms timeout. Long-running patterns are terminated; maximum 1,000 results.</p>';
  root.addEventListener('click', async event => {
    if (!event.target.closest('[data-regex]')) return;
    const output = $('[data-output]', root), status = $('[data-status]', root), count = $('[data-match-count]', root);
    const flagsInput = $('[data-flags]', root).value;
    if (/[^dgimsuvy]/.test(flagsInput) || new Set(flagsInput).size !== flagsInput.length) { output.textContent = 'Use valid, non-repeating JavaScript flags.'; count.textContent = ''; return; }
    const flags = flagsInput.includes('g') || flagsInput.includes('y') ? flagsInput : flagsInput + 'g';
    status.textContent = 'Testing in an isolated worker…';
    try {
      const matches = await runRegexInWorker($('[data-pattern]', root).value, flags, $('[data-source]', root).value);
      output.textContent = matches.map(match => `“${match.value}” at ${match.index}${match.groups.length ? ` · groups: ${match.groups.join(', ')}` : ''}`).join('\n') || 'No matches.';
      count.textContent = `${matches.length}${matches.length === 1000 ? '+ (capped)' : ''} matches`;
      status.textContent = 'Completed locally; the worker has been terminated.';
    } catch (error) { output.textContent = error.message; count.textContent = ''; status.textContent = 'The expression could not be tested.'; }
  });
}
export function markdownToHtml(markdown) {
  const inline = text => {
    let value = escapeHtml(text);
    value = value.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>').replace(/~~([^~]+)~~/g, '<del>$1</del>');
    value = value.replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, (_, label, href) => `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${label}</a>`);
    return value;
  };
  const lines = String(markdown).replace(/\r\n?/g, '\n').split('\n');
  const html = []; let paragraph = [], list = [];
  const flushParagraph = () => { if (paragraph.length) { html.push(`<p>${inline(paragraph.join(' '))}</p>`); paragraph = []; } };
  const flushList = () => { if (list.length) { html.push('<ul>' + list.map(item => `<li>${inline(item)}</li>`).join('') + '</ul>'); list = []; } };
  for (const line of lines) {
    const heading = /^(#{1,6})\s+(.+)$/.exec(line), item = /^\s*[-*+]\s+(.+)$/.exec(line), quote = /^>\s?(.*)$/.exec(line);
    if (heading) { flushParagraph(); flushList(); const level = heading[1].length; html.push(`<h${level}>${inline(heading[2])}</h${level}>`); }
    else if (item) { flushParagraph(); list.push(item[1]); }
    else if (quote) { flushParagraph(); flushList(); html.push(`<blockquote>${inline(quote[1])}</blockquote>`); }
    else if (!line.trim()) { flushParagraph(); flushList(); }
    else { flushList(); paragraph.push(line); }
  }
  flushParagraph(); flushList();
  return html.join('\n');
}
function markdownUI(root) {
  root.innerHTML = '<label class="utility-field"><span>Markdown source</span><textarea data-source placeholder="# Hello\n\nWrite **Markdown** here…"></textarea></label><div class="utility-output markdown-preview"><div class="utility-output-head"><strong>Preview</strong><span>Raw HTML is escaped · links limited to HTTPS</span></div><article data-preview aria-live="polite"></article></div><p class="utility-hint">This lightweight preview supports headings, paragraphs, lists, blockquotes, emphasis, inline code and HTTPS links. It is not a complete CommonMark renderer.</p>';
  const source = $('[data-source]', root), preview = $('[data-preview]', root);
  const render = () => { preview.innerHTML = markdownToHtml(source.value); };
  source.addEventListener('input', render); render();
}
function slugUI(root) {
  root.innerHTML = '<label class="utility-field"><span>Text to turn into a URL slug</span><textarea data-source placeholder="A friendly title for your page…"></textarea></label><div class="utility-actions"><button data-slug>Generate slug</button></div><div class="utility-output"><div class="utility-output-head"><strong>Slug</strong><button type="button" class="utility-copy" data-copy>Copy</button></div><pre data-output aria-live="polite"></pre></div><p class="utility-hint">Accents are folded to their closest ASCII equivalents; punctuation is removed and spaces become hyphens.</p>';
  root.addEventListener('click', event => { if (event.target.closest('[data-slug]')) $('[data-output]', root).textContent = toSlug($('[data-source]', root).value); });
}
