import assert from 'node:assert/strict';
import { buildToolRegistry, validateToolRegistry } from '../src/library/tool-registry.js';
import { matchesToolSearch, searchToolRegistry } from '../src/library/tool-search.js';
import {
  cleanText, transformLines, parseCsv, csvToJson, jsonToCsv, compareLines, toSlug,
  unixTimestamp, dateDifference, generatePassword, markdownToHtml, calculateGST, compoundInterest, secureRandomIntegers
} from '../src/library/extended-tools.js';

const groups = [
  { id: 'files', name: 'Files & media', tools: [
    { id: 'video-compress', name: 'Compress video', description: 'Make video files smaller.', tags: 'video compress reduce', run() {} },
    { id: 'converter', name: 'Convert files', description: 'Convert documents.', tags: 'pdf word docx', workspace: 'converter', inputFormats: ['PDF'] }
  ] },
  { id: 'text', name: 'Text tools', tools: [
    { id: 'line-tools', name: 'Line sorter', description: 'Remove duplicate lines.', tags: 'text unique duplicate', run() {} }
  ] },
  { id: 'data', name: 'Data & tables', tools: [
    { id: 'csv-json', name: 'CSV to JSON converter', description: 'Convert CSV tables and JSON arrays.', tags: 'csv json spreadsheet', run() {} }
  ] },
  { id: 'security', name: 'Security', tools: [
    { id: 'password-generator', name: 'Password generator', description: 'Generate random passwords.', tags: 'password secure random', run() {} }
  ] }
];
const registry = buildToolRegistry(groups);
assert.equal(validateToolRegistry(registry), true);
assert.equal(registry.length, 5);
assert.equal(registry[0].categoryName, 'Files & media');
assert.equal(registry[0].processing, 'browser-local');
assert.deepEqual(registry[0].inputFormats, []);
assert.equal(searchToolRegistry(registry, 'make this video smaller')[0].id, 'video-compress');
assert.equal(searchToolRegistry(registry, 'turn PDF into Word')[0].id, 'converter');
assert.equal(searchToolRegistry(registry, 'remove duplicate lines')[0].id, 'line-tools');
assert.equal(searchToolRegistry(registry, 'CSV to JSON')[0].id, 'csv-json');
assert.equal(searchToolRegistry(registry, 'generate a strong password')[0].id, 'password-generator');
assert.equal(matchesToolSearch(registry[1], { name: 'Files & media' }, ['pdf', 'word']), true);
assert.throws(() => buildToolRegistry([{ id: 'x', name: 'X', tools: [{ id: 'same', name: 'A', description: 'a', run() {} }, { id: 'same', name: 'B', description: 'b', run() {} }] }]), /Duplicate/);
assert.throws(() => buildToolRegistry([{ id: 'x', name: 'X', tools: [{ id: 'x', name: 'X', description: 'x' }] }]), /implementation/);

assert.equal(cleanText('  one  \n\n two \n', 'trim'), 'one\n\ntwo');
assert.equal(cleanText('a\n\nb\n', 'blank'), 'a\nb');
assert.equal(cleanText('x\nx\ny', 'duplicates'), 'x\ny');
assert.equal(transformLines('b\na\na', 'sort'), 'a\na\nb');
assert.equal(transformLines('b\na\nb', 'unique'), 'b\na');
assert.deepEqual(parseCsv('name,note\nAda,"hello, world"\n"Bob ""B""",ok'), [['name', 'note'], ['Ada', 'hello, world'], ['Bob "B"', 'ok']]);
assert.equal(csvToJson('name,note\nAda,"hello, world"'), '[\n  {\n    "name": "Ada",\n    "note": "hello, world"\n  }\n]');
assert.equal(jsonToCsv('[{"a":"x,y","b":2},{"a":"say \\"hi\\"","c":true}]'), 'a,b,c\n"x,y",2,\n"say ""hi""",,true');
assert.throws(() => parseCsv('a,"unclosed'), /unclosed/);
assert.throws(() => csvToJson('a,a\n1,2'), /unique/);
assert.deepEqual(compareLines('one\ntwo\nfour', 'one\nthree\nfour'), [
  { type: 'same', text: 'one' }, { type: 'removed', text: 'two' }, { type: 'added', text: 'three' }, { type: 'same', text: 'four' }
]);
assert.equal(toSlug('Crème brûlée — Hello, World!'), 'creme-brulee-hello-world');
assert.deepEqual(unixTimestamp('0'), { seconds: 0, milliseconds: 0, iso: '1970-01-01T00:00:00.000Z', utc: 'Thu, 01 Jan 1970 00:00:00 GMT' });
assert.equal(dateDifference('2024-02-28', '2024-03-01'), 2);
assert.throws(() => dateDifference('2023-02-29', '2023-03-01'), /valid calendar/);
const password = generatePassword(32, { symbols: true });
assert.equal(password.length, 32);
assert.match(password, /[a-z]/);
assert.match(password, /[A-Z]/);
assert.match(password, /[2-9]/);
assert.match(password, /[!#$%&()*+,-./:;=?@\[\]^_{|}~]/);
assert.throws(() => generatePassword(12, { lower: false, upper: false, numbers: false }), /at least one/);
assert.deepEqual(calculateGST(100, 10, 'exclusive'), { net: 100, tax: 10, total: 110, rate: 10 });
assert.deepEqual(calculateGST(110, 10, 'inclusive'), { net: 100, tax: 10, total: 110, rate: 10 });
assert.throws(() => calculateGST(100, 101), /tax rate/);
assert.deepEqual(compoundInterest(100, 10, 2, 1), { principal: 100, final: 121, interest: 21 });
assert.throws(() => compoundInterest(100, 5, 2, 3), /valid values/);
const randoms = secureRandomIntegers(-4, 4, 9, true);
assert.equal(new Set(randoms).size, 9);
assert.ok(randoms.every(value => value >= -4 && value <= 4));
assert.throws(() => secureRandomIntegers(1, 2, 3, true), /Unique quantity/);
const markdown = markdownToHtml('# Safe\n\n<script>alert(1)</script> **bold** [link](https://example.com) [bad](javascript:alert(1))');
assert.match(markdown, /&lt;script&gt;/);
assert.match(markdown, /<strong>bold<\/strong>/);
assert.match(markdown, /href="https:\/\/example.com"/);
assert.doesNotMatch(markdown, /href="javascript:/);
console.log('Tool registry, search, text/data transforms, date/time, crypto-random and Markdown safety checks passed.');
