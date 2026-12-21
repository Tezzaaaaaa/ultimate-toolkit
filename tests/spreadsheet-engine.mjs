import assert from 'node:assert/strict';
import * as XLSX from '@e965/xlsx';

const workbook = XLSX.utils.book_new();
const source = XLSX.utils.aoa_to_sheet([
  ['Name', 'Count', 'Active'],
  ['Alpha', 3, true],
  ['Beta', 0, false]
]);
XLSX.utils.book_append_sheet(workbook, source, 'Inventory');
const bytes = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
assert.ok(bytes.byteLength > 0);
const reopened = XLSX.read(bytes, { type: 'array' });
assert.deepEqual(reopened.SheetNames, ['Inventory']);
assert.deepEqual(XLSX.utils.sheet_to_json(reopened.Sheets.Inventory, { header: 1 }), [
  ['Name', 'Count', 'Active'],
  ['Alpha', 3, true],
  ['Beta', 0, false]
]);
assert.equal(XLSX.utils.sheet_to_csv(reopened.Sheets.Inventory).trim(), 'Name,Count,Active\nAlpha,3,TRUE\nBeta,0,FALSE');

const hostileHeader = XLSX.utils.aoa_to_sheet([['__proto__'], ['polluted']]);
XLSX.utils.sheet_to_json(hostileHeader);
assert.equal(Object.prototype.polluted, undefined, 'parsing hostile sheet headers must not pollute Object.prototype');
console.log('Spreadsheet package read/write round trip and prototype-pollution regression passed.');
