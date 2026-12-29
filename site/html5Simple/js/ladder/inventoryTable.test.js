const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { runInNewContext } = require('node:vm');

function loadTable() {
  const context = { console };
  const source = readFileSync(path.join(__dirname, 'inventoryTable.js'), 'utf8');
  runInNewContext(source, context, { filename: 'inventoryTable.js' });
  return context;
}

test('the medal table defaults to 6 columns and 3 rows', () => {
  const table = loadTable();
  const page = table.inventoryMedalPage(0);
  assert.equal(table.INVENTORY_MEDAL_COLUMNS, 6);
  assert.equal(table.INVENTORY_MEDAL_ROWS, 3);
  assert.equal(page.columns, 6);
  assert.equal(page.rows, 3);
  assert.equal(page.pageSize, 18);
  assert.equal(page.pages, 1);
  assert.equal(page.start, 0);
  assert.equal(page.end, 0);
});

test('a full page is columns times rows, and the next page keeps the remainder', () => {
  const { inventoryMedalPage } = loadTable();
  const first = inventoryMedalPage(25, 8, 3, 0);
  assert.equal(first.pages, 2);
  assert.equal(first.start, 0);
  assert.equal(first.end, 24);
  const second = inventoryMedalPage(25, 8, 3, 1);
  assert.equal(second.start, 24);
  assert.equal(second.end, 25);
  const wide = inventoryMedalPage(10, 4, 2, 0);
  assert.equal(wide.pageSize, 8);
  assert.equal(wide.pages, 2);
  assert.equal(wide.end, 8);
});

test('a page past either end clamps, and a bad axis uses the default', () => {
  const { inventoryMedalPage } = loadTable();
  const high = inventoryMedalPage(3, 8, 3, 9);
  assert.equal(high.page, 0);
  assert.equal(high.end, 3);
  const low = inventoryMedalPage(30, 8, 3, -4);
  assert.equal(low.page, 0);
  const fallback = inventoryMedalPage(1, 0, -2, 0);
  assert.equal(fallback.columns, 6);
  assert.equal(fallback.rows, 3);
});

test('medal keys follow the melt id or the stack, and copper uses the bar glyph', () => {
  const { inventoryMedalKey, inventoryMedalGlyph } = loadTable();
  assert.equal(inventoryMedalKey({ melt: { medalId: 'medal-1' } }, 4), 'id:medal-1');
  assert.equal(inventoryMedalKey({ melt: { stack: 'match:copper', count: 3 } }, 1), 'stack:match:copper');
  assert.equal(inventoryMedalKey({}, 2), 'index:2');
  assert.equal(inventoryMedalGlyph('Gold'), 'ribbon');
  assert.equal(inventoryMedalGlyph('Silver'), 'ribbon');
  assert.equal(inventoryMedalGlyph('Copper'), 'bar');
  assert.equal(inventoryMedalGlyph(''), 'ribbon');
});
