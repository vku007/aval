const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { runInNewContext } = require('node:vm');

function load() {
  const context = { console };
  const source = readFileSync(path.join(__dirname, 'itemAmount.js'), 'utf8');
  runInNewContext(source, context, { filename: 'itemAmount.js' });
  return context.CampaignItemAmount;
}

test('gesture tables use two rows and enough columns for the cap', () => {
  const amount = load();
  const full = amount.grid(24);
  assert.equal(full.columns, 12);
  assert.equal(full.rows, 2);
  assert.equal(full.maxAmount, 24);
  const six = amount.grid(6);
  assert.equal(six.columns, 3);
  assert.equal(six.rows, 2);
  assert.equal(six.maxAmount, 6);
  const odd = amount.grid(23);
  assert.equal(odd.rows, 2);
  assert.ok(odd.columns * odd.rows >= 23);
  assert.equal(amount.grid(100).maxAmount, 64);
  assert.equal(amount.grid(100).rows, 2);
});

test('effect tables use two columns and enough rows for the cap', () => {
  const amount = load();
  const stone = amount.grid(8, 'columns');
  assert.equal(stone.columns, 2);
  assert.equal(stone.rows, 4);
  assert.equal(stone.maxAmount, 8);
  const core = amount.grid(6, 'columns');
  assert.equal(core.columns, 2);
  assert.equal(core.rows, 3);
  assert.equal(core.maxAmount, 6);
  assert.equal(amount.grid(100, 'columns').maxAmount, 64);
  assert.equal(amount.grid(100, 'columns').columns, 2);
});

test('four effect tables fit the stock row without growing it', () => {
  const amount = load();
  const icon = 40;
  const numberWidth = 18;
  const count = 4;
  const rowHeight = 48;
  const box = amount.box(390, rowHeight, icon, numberWidth, count, rowHeight);
  const fixed = 4 + 4 + count * (icon + 2 + numberWidth + 3) + (count - 1) * 6;
  assert.ok(box.height <= rowHeight);
  assert.ok(box.height >= 14);
  assert.ok(fixed + count * box.width <= 390);
});

test('three item tables fit the phone stock row', () => {
  const amount = load();
  const icon = 40;
  const numberWidth = 24;
  const count = 3;
  const box = amount.box(390, 48, icon, numberWidth, count);
  const fixed = 4 + 4 + count * (icon + 2 + numberWidth + 3) + (count - 1) * 6;
  assert.equal(box.height, 22);
  assert.ok(box.width >= 48);
  assert.ok(fixed + count * box.width <= 390);
});
