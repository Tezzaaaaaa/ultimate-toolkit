// Unit checks for the Jellykit-parity utilities: known answers for the logic,
// registry integrity, and a run of every tool's default actions.
import assert from 'node:assert/strict';
import * as L from '../src/library/jellykit-logic.js';
import { jellykitSpecs, jellykitToolsFor } from '../src/library/jellykit-tools.js';
import { buildToolRegistry, validateToolRegistry } from '../src/library/tool-registry.js';

// Text
assert.equal(L.codeCase('hello WORLD-foo_bar', 'camel'), 'helloWorldFooBar');
assert.equal(L.codeCase('helloWorldFoo', 'constant'), 'HELLO_WORLD_FOO');
assert.equal(L.codeCase('user profile image', 'pascal'), 'UserProfileImage');
assert.throws(() => L.codeCase('!!!', 'camel'), /letters or digits/);
assert.equal(L.findAndReplace('a.b a.b', 'a.b', 'x').output, 'x x');
assert.equal(L.findAndReplace('Fox fox', 'fox', 'cat', { matchCase: true }).output, 'Fox cat');
assert.equal(L.findAndReplace('a1 b22', '\\d+', '#', { regex: true }).output, 'a# b#');
assert.equal(L.findAndReplace('price $5', '$5', '$$').output, 'price $$', 'plain find must not expand $ patterns');
assert.throws(() => L.findAndReplace('x', '(', 'y', { regex: true }), /Invalid regular expression/);
assert.equal(L.fancyText('Hi 2', 'bold'), '𝐇𝐢 𝟐');
assert.equal(L.fancyText('Be h', 'script'), 'ℬℯ 𝒽');
assert.equal(L.fancyText('Hello', 'upsideDown'), 'ollǝɥ');
assert.equal(L.fancyText('ab', 'strikethrough'), 'a\u0336b\u0336');
assert.equal(L.fancyToPlain(L.fancyText('Bold Text', 'bold')), 'Bold Text');
assert.equal(L.convertTextCodec('Hello', 'base32', 'encode'), 'JBSWY3DP');
assert.equal(L.convertTextCodec('JBSWY3DPEBLW64TMMQ======', 'base32', 'decode'), 'Hello World');
assert.equal(L.convertTextCodec('Hi', 'binary', 'encode'), '01001000 01101001');
assert.equal(L.convertTextCodec('01001000 01101001', 'binary', 'decode'), 'Hi');
assert.equal(L.convertTextCodec('é', 'hex', 'encode'), 'c3 a9');
assert.equal(L.convertTextCodec('c3 a9', 'hex', 'decode'), 'é');
assert.equal(L.convertTextCodec('Hi', 'decimal', 'encode'), '72 105');
assert.equal(L.convertTextCodec('Hi', 'octal', 'encode'), '110 151');
assert.equal(L.convertTextCodec('SOS HI', 'morse', 'encode'), '... --- ... / .... ..');
assert.equal(L.convertTextCodec('... --- ... / .... ..', 'morse', 'decode'), 'SOS HI');
assert.equal(L.convertTextCodec('Abc', 'rot13', 'encode'), 'Nop');
assert.equal(L.convertTextCodec('Nop', 'rot13', 'decode'), 'Abc');
assert.equal(L.convertTextCodec('a😀', 'unicode', 'encode'), '\\u0061\\u{1f600}');
assert.equal(L.convertTextCodec('\\u0041\\u{1F600}', 'unicode', 'decode'), 'A😀');
assert.equal(L.convertTextCodec('é', 'codepoints', 'encode'), 'U+00E9');
assert.equal(L.convertTextCodec('U+0041 U+00E9', 'codepoints', 'decode'), 'Aé');
assert.throws(() => L.convertTextCodec('ff 300', 'hex', 'decode'), /hex byte/);
assert.throws(() => L.convertTextCodec('zz', 'morse', 'decode'), /Unknown Morse/);

const redacted = L.redactText('mail a@b.co, card 4111 1111 1111 1111 call +61 412 345 678');
assert.equal(redacted.output, 'mail [EMAIL], card [CARD] call [PHONE]');
assert.deepEqual(redacted.counts, { emails: 1, phones: 1, cards: 1 });
assert.equal(L.redactText('1234 5678 9012 3456').counts.cards, 0, 'Luhn-invalid numbers are not card numbers');

assert.match(L.loremIpsum(1, 'paragraphs'), /^Lorem ipsum dolor sit amet, consectetur adipiscing elit\./);
assert.equal(L.loremIpsum(4, 'words').split(' ').length, 4);
assert.equal(L.loremIpsum(2, 'paragraphs').split('\n\n').length, 2);
assert.throws(() => L.loremIpsum(0), /1 to 200/);

assert.deepEqual(L.extractItems('see https://x.com/a. and me@x.org #Tag @bob', 'urls').items, ['https://x.com/a']);
assert.deepEqual(L.extractItems('a@b.co a@b.co c@d.io', 'emails').items, ['a@b.co', 'c@d.io']);
assert.deepEqual(L.extractItems('a #Tag #tag', 'hashtags').items, ['#Tag', '#tag']);
assert.equal(L.extractItems('nothing', 'numbers').output, 'Nothing found.');

assert.equal(L.fixText('<p>Tom &amp; Jerry&nbsp;&#39;hi&#39;</p><p>x</p>', 'strip-html'), "Tom & Jerry 'hi'\nx");
assert.equal(L.fixText('<script>x()</script><b>ok</b>', 'strip-html'), 'ok');
assert.equal(L.fixText('“hi” it’s', 'smart-quotes'), '"hi" it\'s');
assert.equal(L.fixText('a   b \t c  \n d', 'extra-spaces'), 'a b c\nd');
assert.equal(L.numberLines('a\nb', 'add', 9), ' 9. a\n10. b');
assert.equal(L.numberLines('1. a\n2) b', 'remove'), 'a\nb');

assert.equal(L.socialCount('héllo', 'x').length, 5);
assert.equal(L.socialCount('x'.repeat(300), 'x').over, true);
const posts = L.splitThread('word '.repeat(80).trim(), 100);
assert.ok(posts.length > 1 && posts.every(post => post.length <= 100), 'posts respect the limit');
assert.match(posts.at(-1), new RegExp(`${posts.length}/${posts.length}$`));
assert.equal(L.hashtagsFrom('hello world, ai tools hello'), '#Hello #World #Ai #Tools');

// Numbers
assert.deepEqual(L.numberBase('ff', 16), { decimal: '255', binary: '11111111', octal: '377', hex: 'FF', base36: '73' });
assert.throws(() => L.numberBase('2', 2), /not valid in base 2/);
assert.deepEqual(L.primeInfo(360), { isPrime: false, factors: [2, 2, 2, 3, 3, 5], nextPrime: 367 });
assert.deepEqual(L.gcdLcm(12, 18), { gcd: '6', lcm: '36' });
assert.equal(L.factorial(10), '3628800');
assert.equal(L.factorial(25), '15511210043330985984000000');
assert.equal(L.solveQuadratic(1, -3, 2).kind, 'two real roots');
assert.deepEqual(L.solveQuadratic(1, -3, 2).roots, ['2', '1']);
assert.equal(L.solveQuadratic(1, 0, 1).kind, 'complex roots');
assert.equal(L.toRoman(1994), 'MCMXCIV');
assert.equal(L.fromRoman('MMMCMXCIX'), 3999);
assert.throws(() => L.fromRoman('IIII'), /valid Roman/);
assert.throws(() => L.toRoman(4000), /1 to 3999/);
assert.equal(L.numberToWords(1234567), 'one million two hundred and thirty-four thousand five hundred and sixty-seven');
assert.equal(L.numberToWords(-105), 'minus one hundred and five');
assert.equal(L.numberToWords(1000000000000), 'one trillion');
assert.equal(L.amountInWords(1234.5), 'One thousand two hundred and thirty-four dollars and 50/100 only');
const stats = L.describeNumbers('1 2 2 3 4 10');
assert.equal(stats.count, 6);
assert.equal(stats.median, 2.5);
assert.deepEqual(stats.modes, [2]);
assert.equal(stats.q3, 3.75);
assert.equal(L.describeNumbers('5').varianceSample, null);

// Calculators
const loan = L.loanSchedule(300000, 6, 30);
assert.equal(loan.payment, 1798.65);
assert.equal(loan.months, 360);
assert.equal(L.loanSchedule(1200, 0, 1).payment, 100);
assert.ok(Math.abs(L.loanSchedule(300000, 6, 30).schedule.at(-1).balance) < 0.01, 'loan is fully repaid');
assert.deepEqual(L.bmi(70, 175), { bmi: 22.86, category: 'Healthy weight' });
assert.equal(L.bmiImperial(154, 69).category, 'Healthy weight');
assert.deepEqual(L.ageBetween('1990-05-15', '2026-12-25'), { years: 36, months: 7, days: 10, totalDays: 13373, nextBirthdayInDays: 141 });
assert.equal(L.ageBetween('2000-02-29', '2001-02-28').days, 30);
assert.throws(() => L.ageBetween('2030-01-01', '2026-01-01'), /after/);
assert.deepEqual(L.tipSplit(100, 15, 3), { tip: 15, total: 115, perPerson: 38.33, tipPerPerson: 5 });
assert.deepEqual(L.discount(120, 25), { saved: 30, final: 90 });
assert.equal(L.businessMetric('margin', 60, 100).value, '40%');
assert.equal(L.businessMetric('markup', 50, 40).value, '70');
assert.equal(L.businessMetric('breakeven', 1000, 20, 10).value, '100');
assert.equal(L.businessMetric('roi', 1000, 1250).value, '25%');
assert.equal(L.businessMetric('roas', 5000, 1000).value, '5×');
assert.equal(L.businessMetric('ctr', 20000, 450).value, '2.25%');
assert.equal(L.businessMetric('cpc', 300, 600).value, '0.50');
assert.equal(L.businessMetric('cpm', 300, 150000).value, '2.00');
assert.equal(L.businessMetric('conversion', 4000, 120).value, '3%');
assert.throws(() => L.businessMetric('breakeven', 100, 5, 9), /higher than the variable/);

// Dates
assert.equal(L.addDays('2026-12-25', -30), '2026-11-25');
assert.deepEqual(L.isoWeek('2026-12-28'), { week: 53, isoYear: 2026, dayOfYear: 362 });
assert.deepEqual(L.isoWeek('2027-01-01'), { week: 53, isoYear: 2026, dayOfYear: 1 });
assert.equal(L.workingDays('2026-12-21', '2027-01-01', ['2026-12-25']).count, 9);
assert.equal(L.workingDays('2026-12-26', '2026-12-27').count, 0);
const tz = L.convertTimeZone('2026-12-25T10:00', 'Australia/Melbourne', 'UTC');
assert.equal(tz.utc, '2026-12-24T23:00:00.000Z');
assert.equal(L.convertTimeZone('2026-07-01T12:00', 'UTC', 'America/New_York').utc, '2026-07-01T12:00:00.000Z');
assert.throws(() => L.convertTimeZone('2026-01-01T00:00', 'Mars/Base', 'UTC'), /Unknown time zone/);

// Developer
assert.equal(L.jsonTool('{"b":1,"a":{"d":2,"c":3}}', 'sort'), JSON.stringify({ a: { c: 3, d: 2 }, b: 1 }, null, 2));
assert.deepEqual(JSON.parse(L.jsonTool('{"a":{"b":[1,{"c":2}]},"e":{}}', 'flatten')), { 'a.b.0': 1, 'a.b.1.c': 2, e: {} });
assert.deepEqual(JSON.parse(L.jsonTool('{"a.b.0":1,"a.b.1.c":2,"x":"y"}', 'unflatten')), { a: { b: [1, { c: 2 }] }, x: 'y' });
assert.equal(L.jsonTool('{ "a" : [1, 2] }', 'minify'), '{"a":[1,2]}');
assert.equal(L.jsonTool('a "b"\nc', 'escape'), '"a \\"b\\"\\nc"');
assert.equal(L.jsonTool('"a\\nb"', 'unescape'), 'a\nb');
assert.throws(() => L.jsonTool('{bad', 'sort'));

assert.equal(L.cleanUrl('https://shop.com/p?id=3&utm_source=x&gclid=abc').url, 'https://shop.com/p?id=3');
assert.deepEqual(L.cleanUrl('https://shop.com/p?utm_source=x&gclid=abc').removed, ['utm_source', 'gclid']);
assert.equal(L.buildUtmUrl({ url: 'shop.com', source: 'news letter', medium: 'email', campaign: 'xmas' }), 'https://shop.com/?utm_source=news+letter&utm_medium=email&utm_campaign=xmas');
assert.throws(() => L.buildUtmUrl({ url: 'shop.com', source: '', medium: 'x', campaign: 'y' }), /required/);
assert.deepEqual(L.parseQuery('https://a.com/?q=hello+world&x=%20y'), [{ key: 'q', value: 'hello world' }, { key: 'x', value: ' y' }]);
assert.equal(L.buildQueryString('q=hello world\nlang=en'), '?q=hello%20world&lang=en');
assert.equal(L.parseUrl('example.com:8080/a?b=1#c').port, '(default)', 'a bare host is parsed as https');

const jwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
assert.equal(L.decodeJwt(jwt).payload.name, 'John Doe');
assert.equal(await L.verifyJwt(jwt, 'your-256-bit-secret'), true);
assert.equal(await L.verifyJwt(jwt, 'wrong'), false);
assert.throws(() => L.decodeJwt('a.b'), /three/);

const xml = L.xmlFormat('<root><a>1</a><b><c>x</c></b><d/></root>');
assert.equal(xml, '<root>\n  <a>1</a>\n  <b>\n    <c>x</c>\n  </b>\n  <d/>\n</root>');
assert.equal(L.xmlFormat('<a>\n  <b>x</b>\n</a>', 'minify'), '<a><b>x</b></a>');
assert.equal(L.xmlWellFormed('<a x="1"><b/>text</a>').valid, true);
assert.match(L.xmlWellFormed('<a><b></a>').message, /does not match/);
assert.match(L.xmlWellFormed('<a></a><b></b>').message, /more than one root/);
assert.match(L.xmlWellFormed('<a>Tom & Jerry</a>').message, /&amp;/);
assert.match(L.xmlWellFormed('<a>').message, /never closed/);
assert.equal(L.chmodFromOctal('755').symbolic, 'rwxr-xr-x');
assert.equal(L.chmodFromOctal('640').symbolic, 'rw-r-----');
assert.equal(L.octalFromBits([{ read: true, write: true, execute: false }, { read: true, write: false, execute: false }, { read: false, write: false, execute: false }]), '640');
assert.equal(L.compareSemver(L.parseSemver('1.0.0-alpha.1'), L.parseSemver('1.0.0')), -1);
assert.equal(L.compareSemver(L.parseSemver('1.0.0-alpha.10'), L.parseSemver('1.0.0-alpha.2')), 1);
assert.equal(L.bumpSemver('1.2.3', 'minor'), '1.3.0');
assert.equal(L.bumpSemver('1.2.3', 'major'), '2.0.0');
assert.throws(() => L.parseSemver('1.2'), /such as/);
const subnet = L.subnetInfo('192.168.1.77/26');
assert.equal(subnet.network, '192.168.1.64');
assert.equal(subnet.broadcast, '192.168.1.127');
assert.equal(subnet.hosts, 62);
assert.equal(L.subnetInfo('10.0.0.1/32').hosts, 1);
assert.equal(L.subnetInfo('0.0.0.0/0').mask, '0.0.0.0');
assert.equal(L.subnetInfo('0.0.0.0/0').hosts, 4294967294);
assert.throws(() => L.subnetInfo('300.1.1.1/24'), /0–255/);
assert.equal(L.contrastCheck('#ffffff', '#777777').ratio, 4.48);
assert.equal(L.contrastCheck('#000', '#fff').aaaNormal, true);
assert.equal(L.gradientCss({ type: 'linear', angle: 45, stops: [{ color: '#6744ed', pos: 0 }, { color: '#ff0000', pos: 100 }] }), 'linear-gradient(45deg, #6744ed 0%, #ff0000 100%)');
assert.throws(() => L.gradientCss({ stops: [{ color: 'red', pos: 0 }, { color: '#fff', pos: 100 }] }), /valid hex/);
assert.equal(L.boxShadowCss([{ x: 0, y: 4, blur: 6, spread: -1, color: '#000000', alpha: 0.1 }]), '0px 4px 6px -1px rgba(0, 0, 0, 0.1)');
assert.equal(L.clampCss({ minSize: 16, maxSize: 24, minViewport: 320, maxViewport: 1280 }), 'clamp(1rem, 0.8333rem + 0.8333vw, 1.5rem)');
assert.equal(L.pxRem(24, 'toRem'), 1.5);
assert.equal(L.pxRem(1.5, 'toPx'), 24);

// Security
assert.equal(L.base32Encode(new TextEncoder().encode('12345678901234567890')), 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
assert.equal((await L.totp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', { time: 59000, digits: 8 })).code, '94287082');
assert.equal((await L.totp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', { time: 59000 })).code, '287082');
await assert.rejects(L.totp('!!!'), /Base32|A–Z/);
const token = await L.encryptText('secret message', 'correct horse');
assert.equal(await L.decryptText(token, 'correct horse'), 'secret message');
await assert.rejects(L.decryptText(token, 'wrong password'), /Wrong password/);
await assert.rejects(L.encryptText('x', 'short'), /at least 8/);
assert.equal(L.randomFrom('0123456789', 6).length, 6);
assert.equal(L.bytesHex(L.randomBytes(4)).length, 8);
assert.equal(L.shuffled([1, 2, 3, 4]).sort().join(), '1,2,3,4');

// Registry integrity
const specs = jellykitSpecs();
assert.equal(new Set(specs.map(spec => spec.id)).size, specs.length, 'tool ids are unique');
for (const spec of specs) {
  assert.ok(spec.name && spec.description && spec.tags && spec.icon && spec.tone, `${spec.id} has complete metadata`);
  assert.ok(spec.actions.length >= 1, `${spec.id} has an action`);
}
const groupsUnderTest = ['text', 'web', 'encoding', 'everyday'].map(id => ({ id, name: id, tools: jellykitToolsFor(id) }));
const registry = buildToolRegistry(groupsUnderTest);
assert.equal(validateToolRegistry(registry), true);
assert.equal(registry.length, specs.length);

// Every tool's default actions must run without throwing on the values it ships with.
const defaults = spec => Object.fromEntries((spec.fields || []).map(field => [field.id, typeof field.value === 'function' ? field.value() : field.value]));
for (const spec of specs) {
  const values = defaults(spec);
  for (const action of spec.actions) {
    const result = await action.run(values);
    const out = typeof result === 'object' ? result.output : result;
    assert.ok(typeof out === 'string' && out.length > 0, `${spec.id} "${action.label}" produced output`);
  }
}

console.log(`Jellykit-parity utilities: ${specs.length} tools, all logic checks passed.`);
