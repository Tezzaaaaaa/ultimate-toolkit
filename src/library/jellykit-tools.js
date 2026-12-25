// Declarative tool specifications for the Jellykit-parity utilities. Each spec
// lists its fields and actions; renderJellykitTool builds the workspace from
// them, so every tool shares the same accessible form, output and copy controls.
import * as L from './jellykit-logic.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => new Date().toISOString().slice(0, 10);
const nowLocal = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);

// ---- field helpers
const text = (id, label, value = '', placeholder = '') => ({ id, label, type: 'text', value, placeholder });
const area = (id, label, value = '', placeholder = '') => ({ id, label, type: 'textarea', value, placeholder });
const num = (id, label, value, extra = {}) => ({ id, label, type: 'number', value, step: 'any', ...extra });
const date = (id, label, value) => ({ id, label, type: 'date', value });
const color = (id, label, value) => ({ id, label, type: 'color', value });
const check = (id, label, value = false) => ({ id, label, type: 'check', value });
const select = (id, label, options, value) => ({ id, label, type: 'select', options, value: value ?? options[0][0] });

const withStatus = (output, status) => ({ output, status });
const lines = pairs => pairs.map(([label, value]) => `${label}: ${value}`).join('\n');

const FANCY_OPTIONS = L.FANCY_STYLE_IDS;
const fancyLabel = id => ({
  bold: 'Bold', italic: 'Italic', boldItalic: 'Bold italic', script: 'Script', boldScript: 'Bold script', doubleStruck: 'Double-struck',
  monospace: 'Monospace', bubbles: 'Bubbles', squares: 'Squares', smallCaps: 'Small caps', upsideDown: 'Upside down', strikethrough: 'Strikethrough'
})[id];

const CODE_CASES = [['camel', 'camelCase'], ['pascal', 'PascalCase'], ['snake', 'snake_case'], ['kebab', 'kebab-case'], ['constant', 'CONSTANT_CASE'], ['dot', 'dot.case'], ['path', 'path/case']];
const CODECS = [['binary', 'Binary (8-bit)'], ['hex', 'Hexadecimal'], ['decimal', 'ASCII / decimal bytes'], ['octal', 'Octal'], ['base32', 'Base32 (RFC 4648)'], ['rot13', 'ROT13'], ['morse', 'Morse code'], ['unicode', 'Unicode \\u escapes'], ['codepoints', 'Unicode code points (U+)']];
const SOCIAL = Object.entries(L.SOCIAL_LIMITS).map(([id, [label]]) => [id, label]);
const JSON_MODES = { sort: 'JSON sort keys', flatten: 'JSON flatten', unflatten: 'JSON unflatten', minify: 'JSON minifier', escape: 'JSON escape', unescape: 'JSON unescape' };
const CALC_METRICS = [
  ['margin', 'Profit margin calculator', 'Profit margin and profit per unit from cost and selling price.', [num('cost', 'Cost per unit', 60), num('price', 'Selling price', 100)], 'Enter a cost and a selling price.'],
  ['markup', 'Markup calculator', 'Selling price from cost and a markup percentage.', [num('cost', 'Cost', 50), num('percent', 'Markup (%)', 40)], 'Enter a cost and a markup.'],
  ['breakeven', 'Break-even calculator', 'Units and revenue needed to cover fixed costs.', [num('fixed', 'Fixed costs', 1000), num('price', 'Price per unit', 20), num('variable', 'Variable cost per unit', 10)], 'Enter fixed costs, a price and a variable cost.'],
  ['roi', 'ROI calculator', 'Return on investment from amount invested and final value.', [num('invested', 'Amount invested', 1000), num('final', 'Final value', 1250)], 'Enter the investment and final value.'],
  ['roas', 'ROAS calculator', 'Return on ad spend: revenue from ads divided by ad spend.', [num('revenue', 'Revenue from ads', 5000), num('spend', 'Ad spend', 1000)], 'Enter ad revenue and spend.'],
  ['ctr', 'CTR calculator', 'Click-through rate from impressions and clicks.', [num('impressions', 'Impressions', 20000), num('clicks', 'Clicks', 450)], 'Enter impressions and clicks.'],
  ['cpc', 'CPC calculator', 'Cost per click from total spend and clicks.', [num('cost', 'Total cost', 300), num('clicks', 'Clicks', 600)], 'Enter the total cost and clicks.'],
  ['cpm', 'CPM calculator', 'Cost per thousand impressions.', [num('cost', 'Total cost', 300), num('impressions', 'Impressions', 150000)], 'Enter the total cost and impressions.'],
  ['conversion', 'Conversion rate calculator', 'Conversions as a share of visitors.', [num('visitors', 'Visitors', 4000), num('conversions', 'Conversions', 120)], 'Enter visitors and conversions.']
];

const SPECS = [];
const add = spec => SPECS.push(spec);

// ---------------------------------------------------------------- Text & numbers
add({
  id: 'find-replace', name: 'Find & replace', group: 'text', tone: 'blue', icon: 'type',
  description: 'Replace text in a passage with plain text or a regular expression, with a match count.',
  tags: 'find replace search substitute regex regular expression text edit',
  fields: [area('text', 'Text', 'The quick brown fox jumps over the lazy dog. The fox is quick.'), text('find', 'Find', 'fox'), text('replace', 'Replace with', 'cat'), check('regex', 'Regular expression'), check('matchCase', 'Match case')],
  actions: [{ label: 'Replace all', run: v => L.findAndReplace(v.text, v.find, v.replace, { regex: v.regex, matchCase: v.matchCase }) }],
  outputLabel: 'Replaced text'
});
add({
  id: 'code-case', name: 'Code case converter', group: 'text', tone: 'indigo', icon: 'braces',
  description: 'Convert text to camelCase, PascalCase, snake_case, kebab-case, CONSTANT_CASE, dot.case and path/case.',
  tags: 'camel pascal snake kebab constant dot path case variable identifier developer convert',
  fields: [text('text', 'Text', 'user profile image url')].concat([select('style', 'Case', CODE_CASES, 'camel')]),
  actions: [{ label: 'Convert', run: v => L.codeCase(v.text, v.style) }, { label: 'Show every case', run: v => CODE_CASES.map(([id, label]) => `${label.padEnd(14)} ${L.codeCase(v.text, id)}`).join('\n') }],
  live: true
});
add({
  id: 'fancy-text', name: 'Fancy text generator', group: 'text', tone: 'pink', icon: 'type',
  description: 'Unicode text styles such as bold, script, bubbles and upside down that paste into any app.',
  tags: 'fancy text font unicode bold italic script bubbles upside down strikethrough small caps social bio',
  fields: [text('text', 'Your text', 'Hello world')],
  actions: [{ label: 'Show all styles', run: v => FANCY_OPTIONS.map(id => `${fancyLabel(id)}: ${L.fancyText(v.text, id)}`).join('\n') }, { label: 'Convert back to plain', run: v => L.fancyToPlain(v.text) }],
  live: true, note: 'Styled characters are Unicode symbols; some apps or fonts may not display every style.'
});
add({
  id: 'text-codecs', name: 'Text encoder & decoder', group: 'text', tone: 'teal', icon: 'hash',
  description: 'Encode and decode binary, hex, ASCII bytes, octal, Base32, ROT13, Morse code, Unicode escapes and code points.',
  tags: 'binary hex hexadecimal ascii decimal octal base32 rot13 morse unicode escape code point encode decode cipher',
  fields: [area('text', 'Text or encoded value', 'Hello, world!'), select('codec', 'Encoding', CODECS, 'binary'), select('direction', 'Direction', [['encode', 'Encode'], ['decode', 'Decode']], 'encode')],
  actions: [{ label: 'Convert', run: v => L.convertTextCodec(v.text, v.codec, v.direction) }]
});
add({
  id: 'text-redactor', name: 'Text redactor', group: 'text', tone: 'gold', icon: 'shield',
  description: 'Black out email addresses, phone numbers and payment card numbers (Luhn-checked) in text.',
  tags: 'redact redaction privacy mask hide email phone card credit pii personal data share',
  fields: [area('text', 'Text to redact', 'Contact jane@example.com or +61 412 345 678. Card: 4111 1111 1111 1111.'), check('emails', 'Email addresses', true), check('phones', 'Phone numbers', true), check('cards', 'Card numbers', true)],
  actions: [{
    label: 'Redact', run: v => {
      const kinds = ['emails', 'phones', 'cards'].filter(kind => v[kind]);
      const { output, counts } = L.redactText(v.text, kinds);
      return withStatus(output, `Redacted ${counts.emails} email${counts.emails === 1 ? '' : 's'}, ${counts.phones} phone number${counts.phones === 1 ? '' : 's'} and ${counts.cards} card number${counts.cards === 1 ? '' : 's'}. Names are not detected.`);
    }
  }],
  outputLabel: 'Redacted text'
});
add({
  id: 'lorem-ipsum', name: 'Lorem ipsum generator', group: 'text', tone: 'gold', icon: 'type',
  description: 'Placeholder paragraphs, sentences or words for layouts and mock-ups.',
  tags: 'lorem ipsum placeholder dummy text filler paragraphs sentences words mockup',
  fields: [num('count', 'Quantity', 3, { min: 1, max: 200, step: 1 }), select('unit', 'Unit', [['paragraphs', 'Paragraphs'], ['sentences', 'Sentences'], ['words', 'Words']], 'paragraphs')],
  actions: [{ label: 'Generate', run: v => L.loremIpsum(v.count, v.unit) }], autoRun: true
});
add({
  id: 'extract-items', name: 'Extract URLs, emails & numbers', group: 'text', tone: 'green', icon: 'type',
  description: 'Pull URLs, email addresses, numbers, phone numbers, hashtags or mentions out of any text.',
  tags: 'extract urls links emails numbers phone hashtags mentions find pull text scraper',
  fields: [area('text', 'Text', 'Visit https://jellykit.site, email hello@example.com or call +61 3 9000 1234. #tools @friend'), select('kind', 'Extract', [['urls', 'URLs'], ['emails', 'Email addresses'], ['numbers', 'Numbers'], ['phones', 'Phone numbers'], ['hashtags', 'Hashtags'], ['mentions', 'Mentions']], 'urls')],
  actions: [{ label: 'Extract', run: v => { const r = L.extractItems(v.text, v.kind); return withStatus(r.output, `${r.items.length} unique item${r.items.length === 1 ? '' : 's'} found.`); } }]
});
add({
  id: 'line-numbers', name: 'Line numbers', group: 'text', tone: 'indigo', icon: 'type',
  description: 'Add or remove numbered prefixes on every line.',
  tags: 'line numbers numbering add remove list lines code',
  fields: [area('text', 'Text', 'first line\nsecond line\nthird line'), select('mode', 'Mode', [['add', 'Add numbers'], ['remove', 'Remove numbers']], 'add'), num('start', 'Start at', 1, { step: 1 })],
  actions: [{ label: 'Apply', run: v => L.numberLines(v.text, v.mode, v.start) }], live: true
});
for (const [id, name, mode, description, tags] of [
  ['strip-html', 'Strip HTML tags', 'strip-html', 'Remove tags and scripts from HTML and keep the readable text.', 'html strip tags plain text markup remove clean'],
  ['smart-quotes', 'Smart quotes to straight', 'smart-quotes', 'Replace curly quotes and apostrophes with straight ASCII quotes.', 'smart quotes curly straight apostrophe typography replace ascii clean'],
  ['extra-spaces', 'Remove extra spaces', 'extra-spaces', 'Collapse repeated spaces and trim every line.', 'spaces whitespace trim collapse tidy clean double spaces']
]) add({
  id, name, group: 'text', tone: 'blue', icon: 'type', description, tags,
  fields: [area('text', 'Text', mode === 'strip-html' ? '<h1>Hello&nbsp;world</h1>\n<p>Tom &amp; Jerry</p>' : mode === 'smart-quotes' ? '“Hi,” said Sam. It’s fine.' : 'Too    many     spaces   here.   ')],
  actions: [{ label: 'Clean up', run: v => L.fixText(v.text, mode) }], live: true
});
add({
  id: 'social-character-counter', name: 'Social character counter', group: 'text', tone: 'pink', icon: 'message',
  description: 'Live character counts against the limits for X, Threads, Bluesky, Instagram, LinkedIn, TikTok, YouTube and SMS.',
  tags: 'character count limit x twitter threads bluesky instagram linkedin tiktok youtube sms social post length',
  fields: [area('text', 'Post text', 'Writing a post for social media.'), select('platform', 'Platform', SOCIAL, 'x')],
  actions: [{ label: 'Count', run: v => { const r = L.socialCount(v.text, v.platform); return withStatus(`${r.length} of ${r.limit} characters · ${r.over ? `${-r.remaining} over the limit` : `${r.remaining} left`}`, `${r.platform} limit: ${r.limit}. Counted by characters, not platform-specific link weighting.`); } }],
  live: true
});
add({
  id: 'thread-splitter', name: 'Thread splitter', group: 'text', tone: 'blue', icon: 'message',
  description: 'Split long text into numbered posts (1/5, 2/5…) within a character limit.',
  tags: 'thread splitter split long text numbered posts x twitter threads bluesky mastodon social',
  fields: [area('text', 'Long text', 'Write the whole idea here and it will be split at word boundaries into numbered posts for threads and feeds.'), num('limit', 'Characters per post', 280, { min: 40, max: 5000, step: 1 })],
  actions: [{ label: 'Split into posts', run: v => L.splitThread(v.text, v.limit).join('\n\n') }], outputLabel: 'Posts'
});
add({
  id: 'hashtag-formatter', name: 'Hashtag formatter', group: 'text', tone: 'green', icon: 'message',
  description: 'Turn words into clean, unique #CamelCase hashtags.',
  tags: 'hashtag hashtags format camelcase social instagram tags',
  fields: [area('text', 'Words or phrases', 'social media tools, small business marketing, social media')],
  actions: [{ label: 'Make hashtags', run: v => L.hashtagsFrom(v.text) }]
});
add({
  id: 'number-base', name: 'Number base converter', group: 'text', tone: 'gold', icon: 'calculator',
  description: 'Convert whole numbers between binary, octal, decimal, hexadecimal and any base from 2 to 36.',
  tags: 'number base binary octal decimal hexadecimal hex base converter radix bits',
  fields: [text('value', 'Number', 'ff'), num('base', 'Base of the number (2–36)', 16, { min: 2, max: 36, step: 1 })],
  actions: [{ label: 'Convert', run: v => { const r = L.numberBase(v.value, v.base); return lines([['Decimal', r.decimal], ['Binary', r.binary], ['Octal', r.octal], ['Hexadecimal', r.hex], ['Base 36', r.base36]]); } }]
});
add({
  id: 'prime-checker', name: 'Prime number checker', group: 'text', tone: 'indigo', icon: 'calculator',
  description: 'Check whether a number is prime, factorise it and find the next prime.',
  tags: 'prime number factor factorization factorisation primes divisors math',
  fields: [num('value', 'Whole number', 360, { min: 2, step: 1 })],
  actions: [{ label: 'Check', run: v => { const r = L.primeInfo(v.value); return lines([['Prime', r.isPrime ? 'Yes' : 'No'], ['Prime factors', r.factors.join(' × ') || '—'], ['Next prime', r.nextPrime]]); } }], live: true
});
add({
  id: 'gcd-lcm', name: 'GCD & LCM calculator', group: 'text', tone: 'teal', icon: 'calculator',
  description: 'Greatest common divisor and least common multiple of two integers.',
  tags: 'gcd lcm greatest common divisor least common multiple math fractions',
  fields: [num('a', 'First number', 12, { step: 1 }), num('b', 'Second number', 18, { step: 1 })],
  actions: [{ label: 'Calculate', run: v => { const r = L.gcdLcm(v.a, v.b); return lines([['GCD', r.gcd], ['LCM', r.lcm]]); } }]
});
add({
  id: 'factorial', name: 'Factorial calculator', group: 'text', tone: 'violet', icon: 'calculator',
  description: 'Exact factorial n! for whole numbers up to 1000.',
  tags: 'factorial n! permutations combinatorics math big number',
  fields: [num('n', 'n', 10, { min: 0, max: 1000, step: 1 })],
  actions: [{ label: 'Calculate n!', run: v => L.factorial(v.n) }], live: true
});
add({
  id: 'quadratic-solver', name: 'Quadratic equation solver', group: 'text', tone: 'pink', icon: 'calculator',
  description: 'Real and complex roots of ax² + bx + c = 0.',
  tags: 'quadratic equation solver roots discriminant algebra math ax2 bx c',
  fields: [num('a', 'a', 1), num('b', 'b', -3), num('c', 'c', 2)],
  actions: [{ label: 'Solve', run: v => { const r = L.solveQuadratic(v.a, v.b, v.c); return lines([['Type', r.kind], ['Discriminant', r.discriminant ?? '—'], ['Roots', r.roots.join(', ')]]); } }], live: true
});
add({
  id: 'roman-numerals', name: 'Roman numeral converter', group: 'text', tone: 'gold', icon: 'type',
  description: 'Convert numbers 1–3999 to Roman numerals and back.',
  tags: 'roman numerals convert numbers letters MMXXVI I V X L C D M',
  fields: [num('number', 'Number (1–3999)', 1994, { min: 1, max: 3999, step: 1 }), text('roman', 'Roman numeral', 'MCMXCIV')],
  actions: [
    { label: 'Number → Roman', run: v => L.toRoman(v.number) },
    { label: 'Roman → number', run: v => String(L.fromRoman(v.roman)) }
  ]
});
add({
  id: 'number-to-words', name: 'Number to words', group: 'text', tone: 'green', icon: 'type',
  description: 'Write any whole number in English words, up to the quintillions.',
  tags: 'number words spell out written english numerals text',
  fields: [text('value', 'Whole number', '1234567')],
  actions: [{ label: 'Write out', run: v => L.numberToWords(v.value) }], live: true
});
add({
  id: 'amount-in-words', name: 'Amount in words (cheque writer)', group: 'text', tone: 'teal', icon: 'type',
  description: 'Write a money amount out in words for cheques and invoices.',
  tags: 'amount words cheque check writer invoice money currency dollars written',
  fields: [num('amount', 'Amount', 1234.5, { min: 0 }), text('currency', 'Currency name', 'dollars')],
  actions: [{ label: 'Write amount', run: v => L.amountInWords(v.amount, v.currency.trim() || 'dollars') }], live: true
});
add({
  id: 'statistics', name: 'Statistics calculator', group: 'text', tone: 'blue', icon: 'calculator',
  description: 'Mean, median, mode, standard deviation, variance, quartiles and IQR for a list of numbers.',
  tags: 'statistics mean median mode average standard deviation variance quartile percentile iqr descriptive math',
  fields: [area('text', 'Numbers (spaces, commas or new lines)', '4 8 15 16 23 42')],
  actions: [{
    label: 'Calculate', run: v => {
      const r = L.describeNumbers(v.text);
      return lines([
        ['Count', r.count], ['Sum', r.sum], ['Mean', +r.mean.toFixed(6)], ['Median', r.median],
        ['Mode', r.modes.length ? r.modes.join(', ') : 'No mode'], ['Minimum', r.min], ['Maximum', r.max], ['Range', r.range],
        ['Variance (population)', +r.variancePopulation.toFixed(6)], ['Variance (sample)', r.varianceSample === null ? '—' : +r.varianceSample.toFixed(6)],
        ['Std deviation (population)', +r.stdDevPopulation.toFixed(6)], ['Std deviation (sample)', r.stdDevSample === null ? '—' : +r.stdDevSample.toFixed(6)],
        ['Q1 (25th percentile)', r.q1], ['Q3 (75th percentile)', r.q3], ['IQR', r.iqr]
      ]);
    }
  }]
});

// ---------------------------------------------------------------- Code & design
for (const [id, mode] of Object.entries({ 'json-sort-keys': 'sort', 'json-flatten': 'flatten', 'json-unflatten': 'unflatten', 'json-minifier': 'minify', 'json-escape': 'escape', 'json-unescape': 'unescape' })) add({
  id, name: JSON_MODES[mode], group: 'web', tone: 'green', icon: 'braces',
  description: { sort: 'Alphabetise object keys at every level of a JSON document.', flatten: 'Turn nested JSON into dot-path keys, such as a.b.0.', unflatten: 'Turn dot-path keys back into nested JSON.', minify: 'Remove whitespace from JSON and see the size.', escape: 'Turn text into a JSON string literal.', unescape: 'Turn a JSON string literal back into plain text.' }[mode],
  tags: `json ${mode} developer format data ${mode === 'unflatten' ? 'nested objects' : ''}`,
  fields: [area('text', mode === 'escape' || mode === 'unescape' ? 'Text' : 'JSON', mode === 'escape' ? 'Line one\n"quoted"' : mode === 'unescape' ? '"Line one\\nLine two"' : mode === 'unflatten' ? '{"user.name": "Ada", "user.roles.0": "admin"}' : '{"b": 2, "a": {"z": 1, "y": [3]}}')],
  actions: [{ label: 'Run', run: v => L.jsonTool(v.text, mode) }]
});
add({
  id: 'url-parser', name: 'URL parser', group: 'web', tone: 'blue', icon: 'link',
  description: 'Break a URL into protocol, host, port, path, query parameters and fragment.',
  tags: 'url parser parse protocol host path query hash fragment link developer',
  fields: [text('url', 'URL', 'https://example.com:8080/docs/page?lang=en&ref=home#intro')],
  actions: [{ label: 'Parse', run: v => { const r = L.parseUrl(v.url); return lines([['Protocol', r.protocol], ['Host', r.hostname], ['Port', r.port], ['Path', r.pathname], ['Query', r.search || '—'], ['Fragment', r.hash || '—'], ['Origin', r.origin]]) + (r.params.length ? '\n\nParameters\n' + r.params.map(p => `${p.key} = ${p.value}`).join('\n') : ''); } }],
  live: true
});
add({
  id: 'url-cleaner', name: 'URL cleaner', group: 'web', tone: 'teal', icon: 'link',
  description: 'Strip utm_, fbclid, gclid and other tracking parameters from a link.',
  tags: 'url cleaner tracking utm fbclid gclid remove parameters clean link privacy',
  fields: [text('url', 'URL with tracking', 'https://shop.example.com/item?id=42&utm_source=news&fbclid=abc')],
  actions: [{ label: 'Clean link', run: v => { const r = L.cleanUrl(v.url); return withStatus(r.url, r.removed.length ? `Removed: ${r.removed.join(', ')}` : 'No tracking parameters found.'); } }]
});
add({
  id: 'utm-builder', name: 'UTM link builder', group: 'web', tone: 'pink', icon: 'link',
  description: 'Build campaign URLs with utm_source, utm_medium, utm_campaign, utm_term and utm_content.',
  tags: 'utm link builder campaign marketing source medium campaign term content analytics url',
  fields: [text('url', 'Destination URL', 'https://example.com/offer'), text('source', 'Source', 'newsletter'), text('medium', 'Medium', 'email'), text('campaign', 'Campaign', 'spring-sale'), text('term', 'Term (optional)', ''), text('content', 'Content (optional)', '')],
  actions: [{ label: 'Build URL', run: v => L.buildUtmUrl(v) }]
});
add({
  id: 'query-string-parser', name: 'Query string parser', group: 'web', tone: 'indigo', icon: 'link',
  description: 'See every parameter in a URL or query string, decoded.',
  tags: 'query string parser parameters url decode params',
  fields: [area('text', 'URL or query string', 'https://a.com/search?q=hello+world&page=2&tag=%C3%A9t%C3%A9')],
  actions: [{ label: 'Parse', run: v => L.parseQuery(v.text).map(p => `${p.key} = ${p.value}`).join('\n') }]
});
add({
  id: 'query-string-builder', name: 'Query string builder', group: 'web', tone: 'indigo', icon: 'link',
  description: 'Build a properly encoded ?key=value string from one pair per line.',
  tags: 'query string builder encode url parameters key value',
  fields: [area('text', 'key=value, one per line', 'q=hello world\nlang=en\ncolour=#6744ed')],
  actions: [{ label: 'Build', run: v => L.buildQueryString(v.text) }]
});
add({
  id: 'jwt-decoder', name: 'JWT decoder', group: 'web', tone: 'violet', icon: 'key',
  description: 'Decode a JWT header and claims, check expiry, and verify HS256/384/512 signatures with a secret.',
  tags: 'jwt decoder token json web token claims header payload signature verify hmac hs256 expiry developer',
  fields: [area('token', 'JWT', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'), text('secret', 'Secret for signature check (optional)', 'your-256-bit-secret')],
  actions: [
    {
      label: 'Decode', run: v => {
        const d = L.decodeJwt(v.token);
        return JSON.stringify({ header: d.header, payload: d.payload }, null, 2) + `\n\nIssued: ${d.issuedAt ?? '—'}\nExpires: ${d.expiresAt ?? '—'}${d.expired === null ? '' : d.expired ? ' (expired)' : ' (not expired)'}`;
      }
    },
    {
      label: 'Verify signature', run: async v => {
        const ok = await L.verifyJwt(v.token, v.secret);
        return withStatus(ok ? 'Signature is valid for this secret.' : 'Signature does NOT match this secret.', ok ? 'Verified locally.' : 'The token was not signed with that secret, or it was changed.');
      }
    }
  ],
  note: 'Decoding does not verify the token. Only signature checks with the correct secret prove it was issued by its owner.'
});
add({
  id: 'xml-formatter', name: 'XML formatter & validator', group: 'web', tone: 'orange', icon: 'braces',
  description: 'Pretty-print or minify XML, and check that it is well-formed.',
  tags: 'xml formatter pretty print minify validate validator well formed markup developer',
  fields: [area('text', 'XML', '<root><item id="1"><name>Ada</name></item><empty/></root>')],
  actions: [
    { label: 'Pretty print', run: v => L.xmlFormat(v.text, 'pretty') },
    { label: 'Minify', run: v => L.xmlFormat(v.text, 'minify') },
    { label: 'Validate', run: v => { const r = L.xmlWellFormed(v.text); return withStatus(r.valid ? 'Well-formed XML.' : `Not well-formed: ${r.message}`, r.valid ? 'The XML parses without errors.' : 'Fix the error and validate again.'); } }
  ]
});
add({
  id: 'http-status', name: 'HTTP status codes', group: 'web', tone: 'orange', icon: 'globe',
  description: 'Every common HTTP status code with its meaning. Search by number or word.',
  tags: 'http status codes 404 500 redirect error response reference developer web',
  fields: [text('query', 'Search (code or word, blank for all)', '')],
  actions: [{ label: 'Search', run: v => { const q = v.query.trim().toLowerCase(); const rows = L.HTTP_STATUS.filter(([code, name, meaning]) => !q || String(code).includes(q) || name.toLowerCase().includes(q) || meaning.toLowerCase().includes(q)); return rows.length ? rows.map(([code, name, meaning]) => `${code} ${name} — ${meaning}`).join('\n') : 'No status codes match that search.'; } }],
  live: true, autoRun: true
});
add({
  id: 'chmod-calculator', name: 'chmod calculator', group: 'web', tone: 'teal', icon: 'key',
  description: 'Convert Unix permissions between octal, symbolic and checkboxes.',
  tags: 'chmod permissions unix linux octal symbolic rwx calculator file mode',
  fields: [text('octal', 'Octal mode', '755'), check('ur', 'Owner read', true), check('uw', 'Owner write', true), check('ux', 'Owner execute', true), check('gr', 'Group read', true), check('gw', 'Group write', false), check('gx', 'Group execute', true), check('or', 'Others read', true), check('ow', 'Others write', false), check('ox', 'Others execute', true)],
  actions: [
    { label: 'From octal', run: v => { const r = L.chmodFromOctal(v.octal); return lines([['Octal', r.octal], ['Symbolic', r.symbolic], ['chmod command', `chmod ${r.octal} file`]]); } },
    { label: 'From checkboxes', run: v => { const o = L.octalFromBits([{ read: v.ur, write: v.uw, execute: v.ux }, { read: v.gr, write: v.gw, execute: v.gx }, { read: v.or, write: v.ow, execute: v.ox }]); const r = L.chmodFromOctal(o); return lines([['Octal', r.octal], ['Symbolic', r.symbolic]]); } }
  ]
});
add({
  id: 'semver-tools', name: 'SemVer calculator', group: 'web', tone: 'indigo', icon: 'hash',
  description: 'Parse semantic versions, compare two versions and bump major, minor or patch.',
  tags: 'semver semantic versioning version bump major minor patch compare prerelease npm developer',
  fields: [text('version', 'Version', '1.4.2'), text('other', 'Compare with', '1.5.0-beta.1'), select('part', 'Bump', [['major', 'Major'], ['minor', 'Minor'], ['patch', 'Patch']], 'minor')],
  actions: [
    { label: 'Parse', run: v => { const p = L.parseSemver(v.version); return lines([['Major', p.major], ['Minor', p.minor], ['Patch', p.patch], ['Pre-release', p.prerelease.join('.') || '—'], ['Build', p.build.join('.') || '—']]); } },
    { label: 'Compare', run: v => { const r = L.compareSemver(L.parseSemver(v.version), L.parseSemver(v.other)); return `${v.version} ${r < 0 ? '<' : r > 0 ? '>' : '='} ${v.other}`; } },
    { label: 'Bump', run: v => L.bumpSemver(v.version, v.part) }
  ]
});
add({
  id: 'subnet-calculator', name: 'Subnet / CIDR calculator', group: 'web', tone: 'blue', icon: 'globe',
  description: 'Network, broadcast, host range, mask and host count for any IPv4 CIDR block.',
  tags: 'subnet cidr calculator ipv4 network broadcast mask host range netmask wildcard networking',
  fields: [text('cidr', 'IPv4 address with prefix', '192.168.1.77/26')],
  actions: [{ label: 'Calculate', run: v => { const r = L.subnetInfo(v.cidr); return lines([['Network', r.network], ['Broadcast', r.broadcast], ['Subnet mask', r.mask], ['Wildcard', r.wildcard], ['First host', r.firstHost], ['Last host', r.lastHost], ['Usable hosts', r.hosts.toLocaleString()]]); } }],
  live: true
});
add({
  id: 'gradient-generator', name: 'CSS gradient generator', group: 'web', tone: 'pink', icon: 'palette',
  description: 'Linear, radial and conic CSS gradients with a live preview and copyable CSS.',
  tags: 'gradient css linear radial conic background colour color generator design',
  fields: [select('type', 'Type', [['linear', 'Linear'], ['radial', 'Radial'], ['conic', 'Conic']], 'linear'), num('angle', 'Angle (degrees)', 90, { min: 0, max: 360, step: 1 }), color('from', 'Start colour', '#6744ed'), num('fromPos', 'Start position (%)', 0, { min: 0, max: 100, step: 1 }), color('to', 'End colour', '#22d3ee'), num('toPos', 'End position (%)', 100, { min: 0, max: 100, step: 1 })],
  actions: [{ label: 'Copy CSS', run: v => `background: ${gradient(v)};` }],
  preview: (v, el) => { el.style.background = gradient(v); el.textContent = 'Preview'; },
  live: true, outputLabel: 'CSS'
});
const gradient = v => L.gradientCss({ type: v.type, angle: v.angle, stops: [{ color: v.from, pos: Number(v.fromPos) }, { color: v.to, pos: Number(v.toPos) }] });
add({
  id: 'shadow-generator', name: 'CSS shadow generator', group: 'web', tone: 'indigo', icon: 'palette',
  description: 'Box-shadow CSS with a live preview: offset, blur, spread, colour and opacity.',
  tags: 'box shadow css generator design elevation drop shadow inset',
  fields: [num('x', 'Horizontal offset (px)', 0, { step: 1 }), num('y', 'Vertical offset (px)', 8, { step: 1 }), num('blur', 'Blur (px)', 24, { min: 0, step: 1 }), num('spread', 'Spread (px)', -4, { step: 1 }), color('color', 'Colour', '#000000'), num('alpha', 'Opacity (0–1)', 0.25, { min: 0, max: 1, step: 0.05 }), check('inset', 'Inset')],
  actions: [{ label: 'Copy CSS', run: v => `box-shadow: ${shadow(v)};` }],
  preview: (v, el) => { el.style.boxShadow = shadow(v); el.textContent = 'Preview'; },
  live: true, outputLabel: 'CSS'
});
const shadow = v => L.boxShadowCss([{ x: v.x, y: v.y, blur: v.blur, spread: v.spread, color: v.color, alpha: v.alpha, inset: v.inset }]);
add({
  id: 'contrast-checker', name: 'Contrast checker', group: 'web', tone: 'green', icon: 'palette',
  description: 'WCAG 2 contrast ratio between two colours, with AA and AAA pass or fail.',
  tags: 'contrast checker wcag accessibility a11y colour color ratio aa aaa text background',
  fields: [color('fg', 'Text colour', '#777777'), color('bg', 'Background colour', '#ffffff')],
  actions: [{ label: 'Check contrast', run: v => { const r = L.contrastCheck(v.fg, v.bg); const p = b => b ? 'Pass' : 'Fail'; return lines([['Contrast ratio', `${r.ratio}:1`], ['Normal text AA (4.5:1)', p(r.aaNormal)], ['Large text AA (3:1)', p(r.aaLarge)], ['Normal text AAA (7:1)', p(r.aaaNormal)], ['Large text AAA (4.5:1)', p(r.aaaLarge)], ['UI components (3:1)', p(r.aaNonText)]]); } }],
  preview: (v, el) => { el.style.color = v.fg; el.style.background = v.bg; el.textContent = 'Sample text on this background'; },
  live: true
});
add({
  id: 'clamp-generator', name: 'CSS clamp() generator', group: 'web', tone: 'gold', icon: 'ruler',
  description: 'Fluid font sizes and spacing that scale between two viewport widths, as clamp().',
  tags: 'clamp fluid responsive font size typography viewport vw css generator',
  fields: [num('minSize', 'Minimum size (px)', 16, { min: 0, step: 1 }), num('maxSize', 'Maximum size (px)', 24, { min: 0, step: 1 }), num('minViewport', 'Minimum viewport (px)', 320, { min: 1, step: 1 }), num('maxViewport', 'Maximum viewport (px)', 1280, { min: 2, step: 1 })],
  actions: [{ label: 'Generate', run: v => `font-size: ${L.clampCss({ minSize: v.minSize, maxSize: v.maxSize, minViewport: v.minViewport, maxViewport: v.maxViewport })};` }],
  live: true, outputLabel: 'CSS'
});
add({
  id: 'px-rem', name: 'px ⇄ rem converter', group: 'web', tone: 'teal', icon: 'ruler',
  description: 'Convert pixels to rem (and back) for any root font size.',
  tags: 'px rem em converter css units root font size pixels',
  fields: [num('value', 'Value', 24, { step: 'any' }), num('base', 'Root font size (px)', 16, { min: 1, step: 1 }), select('direction', 'Convert', [['toRem', 'px → rem'], ['toPx', 'rem → px']], 'toRem')],
  actions: [{ label: 'Convert', run: v => `${L.pxRem(v.value, v.direction, v.base)}${v.direction === 'toRem' ? 'rem' : 'px'}` }],
  live: true
});

// ---------------------------------------------------------------- Encoding & security
add({
  id: 'totp-generator', name: '2FA code generator (TOTP)', group: 'encoding', tone: 'violet', icon: 'key',
  description: 'Live six-digit authenticator codes from a Base32 secret (RFC 6238). Runs locally.',
  tags: 'totp 2fa two factor authenticator otp code secret base32 rfc 6238 google authenticator',
  fields: [text('secret', 'Base32 secret', 'JBSWY3DPEHPK3PXP'), select('digits', 'Digits', [['6', '6 digits'], ['8', '8 digits']], '6')],
  actions: [{ label: 'Get code', run: async v => { const r = await L.totp(v.secret.replace(/\s/g, ''), { digits: Number(v.digits) }); return withStatus(`${r.code.slice(0, 3)} ${r.code.slice(3)}`, `Valid for ${r.secondsLeft} more second${r.secondsLeft === 1 ? '' : 's'}. Updates automatically.`); } }],
  autoRun: true, refreshEvery: 1000,
  note: 'Keep the secret private: anyone with it can generate your codes. This tool does not store it.'
});
add({
  id: 'secret-generator', name: 'Secret key & random string generator', group: 'encoding', tone: 'violet', icon: 'key',
  description: 'Cryptographically random keys as hex, Base64URL, alphanumeric strings or numeric PINs.',
  tags: 'secret key random string hex base64 base64url pin token generator secure random api key',
  fields: [select('kind', 'Format', [['hex', 'Hex (32 bytes = 256-bit)'], ['base64url', 'Base64URL (32 bytes)'], ['alphanumeric', 'Alphanumeric string'], ['pin', 'Numeric PIN']], 'hex'), num('length', 'Length (for strings and PINs)', 24, { min: 1, max: 1024, step: 1 })],
  actions: [{ label: 'Generate', run: v => v.kind === 'hex' ? L.bytesHex(L.randomBytes(32)) : v.kind === 'base64url' ? L.bytesBase64Url(L.randomBytes(32)) : v.kind === 'pin' ? L.randomFrom('0123456789', v.length) : L.randomFrom('ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', v.length) }],
  note: 'Generated with the Web Crypto random generator on this device.'
});
add({
  id: 'text-encrypt', name: 'Encrypt & decrypt text', group: 'encoding', tone: 'indigo', icon: 'shield',
  description: 'Password-protect a message with AES-256-GCM (PBKDF2-SHA-256 key derivation). Encrypt or decrypt locally.',
  tags: 'encrypt decrypt text message password aes aes-gcm pbkdf2 secure cipher privacy',
  fields: [area('text', 'Message to encrypt', 'Meet at 6pm.'), area('cipher', 'Encrypted text to decrypt', 'JK1.jJJuNQTuwpidEhu3bdZyhtrBd0CYtGX9aGkLcO2VcHNtL5Gk4ylaMjZYekfFPs9gSqozFr0gJG4='), text('password', 'Password (at least 8 characters)', 'correct horse battery', '')],
  actions: [
    { label: 'Encrypt', run: v => L.encryptText(v.text, v.password) },
    { label: 'Decrypt', run: v => L.decryptText(v.cipher, v.password) }
  ],
  note: 'The password is never stored or sent. Lose it and the text cannot be recovered.'
});

// ---------------------------------------------------------------- Date & everyday
add({
  id: 'add-days', name: 'Add or subtract days', group: 'everyday', tone: 'pink', icon: 'calendar',
  description: 'The date a number of days before or after another date.',
  tags: 'add subtract days date calculator future past offset deadline',
  fields: [date('date', 'Start date', today), num('days', 'Days (negative to subtract)', 30, { step: 1 })],
  actions: [{ label: 'Calculate', run: v => { const iso = L.addDays(v.date, v.days); const weekday = new Date(iso + 'T00:00:00Z').toLocaleDateString('en-AU', { weekday: 'long', timeZone: 'UTC' }); return `${iso} (${weekday})`; } }],
  live: true
});
add({
  id: 'week-number', name: 'Week number', group: 'everyday', tone: 'gold', icon: 'calendar',
  description: 'ISO 8601 week number, ISO week-year and day of the year for any date.',
  tags: 'week number iso week day of year calendar date',
  fields: [date('date', 'Date', today)],
  actions: [{ label: 'Calculate', run: v => { const r = L.isoWeek(v.date); return lines([['ISO week', r.week], ['ISO week-year', r.isoYear], ['Day of year', r.dayOfYear]]); } }],
  live: true
});
add({
  id: 'working-days', name: 'Working days calculator', group: 'everyday', tone: 'blue', icon: 'calendar',
  description: 'Business days between two dates, skipping weekends and the holidays you list.',
  tags: 'working days business days weekdays holidays between dates calculator',
  fields: [date('start', 'Start date', today), date('end', 'End date', today), area('holidays', 'Holidays (YYYY-MM-DD, one per line)', '2026-12-25\n2027-01-01')],
  actions: [{ label: 'Count', run: v => { const r = L.workingDays(v.start, v.end, v.holidays.split('\n')); return withStatus(`${r.count} working day${r.count === 1 ? '' : 's'}`, `Counts both dates when they fall on a weekday, excluding listed holidays.${r.reversed ? ' Dates were reversed and counted.' : ''}`); } }],
  live: true
});
add({
  id: 'timezone-converter', name: 'Time zone converter', group: 'everyday', tone: 'teal', icon: 'globe',
  description: 'Convert a local date and time from one IANA time zone to another, with daylight saving applied.',
  tags: 'time zone timezone converter utc world clock daylight saving meeting schedule iana',
  fields: [{ id: 'when', label: 'Date and time', type: 'datetime-local', value: '2026-12-25T10:00' }, text('from', 'From time zone', 'Australia/Melbourne'), text('to', 'To time zone', 'America/New_York')],
  actions: [{ label: 'Convert', run: v => { const r = L.convertTimeZone(v.when, v.from.trim(), v.to.trim()); return lines([['From', r.from], ['To', r.to], ['UTC', r.utc]]); } }],
  live: true, note: 'Use IANA names such as Europe/London, Asia/Kolkata or Australia/Sydney.'
});
add({
  id: 'age-calculator', name: 'Age calculator', group: 'everyday', tone: 'green', icon: 'calendar',
  description: 'Exact age in years, months and days, plus days until the next birthday.',
  tags: 'age calculator birthday years months days old date of birth',
  fields: [date('birth', 'Date of birth', '1990-05-15'), date('on', 'Age on', today)],
  actions: [{ label: 'Calculate', run: v => { const r = L.ageBetween(v.birth, v.on); return lines([['Age', `${r.years} years, ${r.months} months, ${r.days} days`], ['Total days', r.totalDays.toLocaleString()], ['Next birthday in', `${r.nextBirthdayInDays} days`]]); } }],
  live: true
});
add({
  id: 'bmi-calculator', name: 'BMI calculator', group: 'everyday', tone: 'green', icon: 'calculator',
  description: 'Body mass index from metric or imperial measurements, with the standard adult categories.',
  tags: 'bmi body mass index weight height health calculator metric imperial',
  fields: [num('kg', 'Weight (kg)', 70, { min: 0 }), num('cm', 'Height (cm)', 175, { min: 0 }), num('lb', 'Weight (lb)', 154, { min: 0 }), num('inches', 'Height (in)', 69, { min: 0 })],
  actions: [
    { label: 'Metric', run: v => { const r = L.bmi(v.kg, v.cm); return lines([['BMI', r.bmi], ['Category', r.category]]); } },
    { label: 'Imperial', run: v => { const r = L.bmiImperial(v.lb, v.inches); return lines([['BMI', r.bmi], ['Category', r.category]]); } }
  ]
});
add({
  id: 'tip-calculator', name: 'Tip & split bill', group: 'everyday', tone: 'gold', icon: 'calculator',
  description: 'Tip amount, total and each person\u2019s share of the bill.',
  tags: 'tip calculator split bill restaurant share gratuity everyday',
  fields: [num('bill', 'Bill', 84.5, { min: 0 }), num('tip', 'Tip (%)', 15, { min: 0, max: 100 }), num('people', 'People', 3, { min: 1, step: 1 })],
  actions: [{ label: 'Calculate', run: v => { const r = L.tipSplit(v.bill, v.tip, v.people); return lines([['Tip', r.tip], ['Total', r.total], ['Each person pays', r.perPerson], ['Tip per person', r.tipPerPerson]]); } }],
  live: true
});
add({
  id: 'discount-calculator', name: 'Discount calculator', group: 'everyday', tone: 'pink', icon: 'calculator',
  description: 'Sale price and savings from an original price and a discount percentage.',
  tags: 'discount sale price savings percent off calculator shopping',
  fields: [num('price', 'Original price', 120, { min: 0 }), num('percent', 'Discount (%)', 25, { min: 0, max: 100 })],
  actions: [{ label: 'Calculate', run: v => { const r = L.discount(v.price, v.percent); return lines([['You pay', r.final], ['You save', r.saved]]); } }],
  live: true
});
for (const [kind, name, description, fields, message] of CALC_METRICS) add({
  id: kind === 'margin' ? 'profit-margin' : kind === 'breakeven' ? 'break-even-calculator' : kind === 'conversion' ? 'conversion-rate' : kind === 'ctr' ? 'ctr-calculator' : kind === 'cpc' ? 'cpc-calculator' : kind === 'cpm' ? 'cpm-calculator' : kind === 'roas' ? 'roas-calculator' : kind === 'roi' ? 'roi-calculator' : 'markup-calculator',
  name, group: 'everyday', tone: 'teal', icon: 'briefcase', description,
  tags: `${name.toLowerCase()} business marketing finance calculator ${kind}`,
  fields,
  actions: [{ label: 'Calculate', run: v => { const keys = fields.map(f => f.id); const r = L.businessMetric(kind, ...keys.map(k => v[k])); return lines([[r.label, r.value], ['Detail', r.detail]]); } }],
  live: true
});
add({
  id: 'loan-calculator', name: 'Loan & EMI calculator', group: 'everyday', tone: 'gold', icon: 'calculator',
  description: 'Monthly repayment, total interest and a full amortisation schedule for any loan.',
  tags: 'loan emi mortgage calculator repayment interest amortization amortisation schedule borrow',
  fields: [num('principal', 'Loan amount', 300000, { min: 0 }), num('rate', 'Annual interest rate (%)', 6, { min: 0, max: 100 }), num('years', 'Term (years)', 30, { min: 0.1, max: 50 })],
  actions: [
    { label: 'Summary', run: v => { const r = L.loanSchedule(v.principal, v.rate, v.years); return lines([['Monthly payment', r.payment.toFixed(2)], ['Total repaid', r.totalPaid.toFixed(2)], ['Total interest', r.totalInterest.toFixed(2)], ['Number of payments', r.months]]); } },
    { label: 'Full schedule', run: v => ['Month,Payment,Principal,Interest,Balance'].concat(L.loanSchedule(v.principal, v.rate, v.years).schedule.map(row => [row.month, row.payment, row.principal, row.interest, row.balance].join(','))).join('\n') }
  ],
  note: 'An estimate for planning, not a lender quote. Fees, insurance and rate changes are not included.'
});
add({
  id: 'dice-roller', name: 'Dice roller & coin flip', group: 'everyday', tone: 'violet', icon: 'dice',
  description: 'Roll any number of dice (d4 to d100) or flip a coin, using secure random numbers.',
  tags: 'dice roller d6 d20 coin flip random game tabletop heads tails',
  fields: [num('count', 'Number of dice', 2, { min: 1, max: 100, step: 1 }), select('sides', 'Sides', [['4', 'd4'], ['6', 'd6'], ['8', 'd8'], ['10', 'd10'], ['12', 'd12'], ['20', 'd20'], ['100', 'd100']], '6')],
  actions: [
    { label: 'Roll dice', run: v => { const sides = Number(v.sides), n = Math.trunc(Number(v.count)); if (!(n >= 1 && n <= 100)) throw new Error('Roll between 1 and 100 dice.'); const rolls = Array.from({ length: n }, () => L.randomIndex(sides) + 1); return `${rolls.join(', ')}\nTotal: ${rolls.reduce((a, b) => a + b, 0)}`; } },
    { label: 'Flip coin', run: () => (L.randomIndex(2) ? 'Heads' : 'Tails') }
  ]
});
add({
  id: 'random-picker', name: 'Random picker', group: 'everyday', tone: 'green', icon: 'dice',
  description: 'Pick fair random winners from a list, or shuffle the whole list.',
  tags: 'random picker winner raffle shuffle list draw choose giveaway fair',
  fields: [area('items', 'One item per line', 'Ada\nGrace\nLinus\nMargaret\nAlan'), num('pick', 'How many to pick', 1, { min: 1, step: 1 })],
  actions: [
    { label: 'Pick', run: v => { const items = v.items.split('\n').map(s => s.trim()).filter(Boolean); const n = Math.trunc(Number(v.pick)); if (!items.length) throw new Error('Add at least one item.'); if (!(n >= 1 && n <= items.length)) throw new Error('Pick between 1 and the number of items.'); return L.shuffled(items).slice(0, n).join('\n'); } },
    { label: 'Shuffle list', run: v => { const items = v.items.split('\n').map(s => s.trim()).filter(Boolean); if (!items.length) throw new Error('Add at least one item.'); return L.shuffled(items).join('\n'); } }
  ]
});

// ---------------------------------------------------------------- Registry & rendering
const byId = new Map(SPECS.map(spec => [spec.id, spec]));

export function jellykitToolsFor(group) {
  return SPECS.filter(spec => spec.group === group).map(spec => ({
    id: spec.id, name: spec.name, tone: spec.tone, icon: spec.icon, description: spec.description, tags: spec.tags,
    processing: 'browser-local', resourceRequirements: 'Low', capability: spec.capability || 'fully-functional',
    limitations: spec.note || 'Results depend on the values entered; check important figures before relying on them.',
    run: root => renderJellykitTool(root, spec.id)
  }));
}
export function jellykitSpecs() { return SPECS; }

function fieldHtml(field) {
  const id = esc(field.id), label = esc(field.label);
  if (field.type === 'check') return `<label class="jk-check"><input type="checkbox" name="${id}"${field.value ? ' checked' : ''}> <span>${label}</span></label>`;
  if (field.type === 'select') return `<label class="utility-field"><span>${label}</span><select name="${id}">${field.options.map(([value, text]) => `<option value="${esc(value)}"${String(value) === String(field.value) ? ' selected' : ''}>${esc(text)}</option>`).join('')}</select></label>`;
  if (field.type === 'textarea') return `<label class="utility-field jk-wide"><span>${label}</span><textarea name="${id}" placeholder="${esc(field.placeholder || '')}">${esc(value(field))}</textarea></label>`;
  const attrs = ['min', 'max', 'step'].filter(key => field[key] !== undefined).map(key => ` ${key}="${esc(field[key])}"`).join('');
  return `<label class="utility-field"><span>${label}</span><input type="${esc(field.type)}" name="${id}" value="${esc(value(field))}"${attrs}${field.placeholder ? ` placeholder="${esc(field.placeholder)}"` : ''}></label>`;
}
function value(field) { return typeof field.value === 'function' ? field.value() : field.value; }

export function renderJellykitTool(root, id) {
  const spec = byId.get(id);
  if (!spec) throw new Error(`No Jellykit tool registered as ${id}.`);
  const fields = spec.fields || [];
  root.innerHTML =
    (spec.intro ? `<p class="utility-hint">${esc(spec.intro)}</p>` : '') +
    `<form class="jk-form" data-jk-form><div class="jk-grid">${fields.map(fieldHtml).join('')}</div>` +
    `<div class="utility-actions">${spec.actions.map((action, index) => `<button type="button" data-jk-action="${index}">${esc(action.label)}</button>`).join('')}</div></form>` +
    (spec.preview ? '<div class="jk-preview" data-preview aria-hidden="true"></div>' : '') +
    `<div class="utility-output"><div class="utility-output-head"><strong>${esc(spec.outputLabel || 'Result')}</strong><button type="button" class="utility-copy" data-copy>Copy</button></div><pre data-output aria-live="polite"></pre></div>` +
    `<p class="utility-hint" data-status role="status" aria-live="polite">${esc(spec.note || 'Processed locally in this browser tab. Nothing is uploaded.')}</p>`;

  const form = root.querySelector('[data-jk-form]');
  const output = root.querySelector('[data-output]');
  const status = root.querySelector('[data-status]');
  const read = () => Object.fromEntries(fields.map(field => {
    const element = form.elements.namedItem(field.id);
    return [field.id, field.type === 'check' ? element.checked : element.value];
  }));
  const preview = () => {
    if (!spec.preview) return;
    try { spec.preview(read(), root.querySelector('[data-preview]')); }
    catch (error) { status.textContent = error.message; }
  };
  async function run(index) {
    const action = spec.actions[index];
    try {
      const result = await action.run(read());
      const isObject = result && typeof result === 'object';
      output.textContent = isObject ? result.output : result;
      status.textContent = (isObject && result.status) || 'Done locally in this browser tab.';
    } catch (error) {
      output.textContent = '';
      status.textContent = error?.message || 'That could not be done with these values.';
    }
  }

  root.addEventListener('click', event => {
    const button = event.target.closest('[data-jk-action]');
    if (button) run(Number(button.dataset.jkAction));
  });
  form.addEventListener('submit', event => { event.preventDefault(); run(0); });
  if (spec.live) form.addEventListener('input', () => run(0));
  if (spec.live || spec.preview) form.addEventListener('input', preview);
  if (spec.preview) preview();
  if (spec.autoRun || spec.live) run(0);
  if (spec.refreshEvery) {
    const timer = setInterval(() => {
      if (!root.isConnected) { clearInterval(timer); return; }
      if (!root.hidden) run(0);
    }, spec.refreshEvery);
  }
}
