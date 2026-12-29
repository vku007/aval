/**
 * Medal table for the inventory list layout.
 * Page size is columns times rows. Both axes are settings.
 * Classic globals: inventoryMedalPage, inventoryMedalKey, inventoryMedalGlyph.
 */

const INVENTORY_MEDAL_COLUMNS = 6;
const INVENTORY_MEDAL_ROWS = 3;

function inventoryMedalPage(count, columns, rows, page) {
  const cols = inventoryMedalAxis(columns, INVENTORY_MEDAL_COLUMNS);
  const rws = inventoryMedalAxis(rows, INVENTORY_MEDAL_ROWS);
  const pageSize = cols * rws;
  const total = Math.max(0, Number(count) || 0);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  let index = Number(page);
  if (!Number.isFinite(index)) index = 0;
  index = Math.floor(index);
  if (index < 0) index = 0;
  if (index > pages - 1) index = pages - 1;
  const start = index * pageSize;
  return {
    columns: cols,
    rows: rws,
    pageSize: pageSize,
    pages: pages,
    page: index,
    start: start,
    end: Math.min(total, start + pageSize)
  };
}

function inventoryMedalAxis(value, fallback) {
  const n = Number(value);
  if (Number.isFinite(n) && n >= 1) return Math.floor(n);
  const base = Number(fallback);
  if (Number.isFinite(base) && base >= 1) return Math.floor(base);
  return 1;
}

function inventoryMedalKey(row, index) {
  const melt = row && row.melt;
  if (melt && melt.medalId) return `id:${melt.medalId}`;
  if (melt && melt.stack) return `stack:${melt.stack}`;
  return `index:${Number(index) || 0}`;
}

function inventoryMedalGlyph(madeOf) {
  return String(madeOf || '').toLowerCase() === 'copper' ? 'bar' : 'ribbon';
}

this.INVENTORY_MEDAL_COLUMNS = INVENTORY_MEDAL_COLUMNS;
this.INVENTORY_MEDAL_ROWS = INVENTORY_MEDAL_ROWS;
this.inventoryMedalPage = inventoryMedalPage;
this.inventoryMedalKey = inventoryMedalKey;
this.inventoryMedalGlyph = inventoryMedalGlyph;
