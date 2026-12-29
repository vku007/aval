const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { runInNewContext } = require('node:vm');

function loadLayout() {
  const dir = __dirname;
  const context = { console };
  for (const file of ['hex.js', 'layout.js']) {
    const source = readFileSync(path.join(dir, file), 'utf8');
    runInNewContext(source, context, { filename: file });
  }
  return context;
}

function bandHeights(bands) {
  return ['title', 'status', 'stock', 'map', 'dock', 'garrison', 'hint', 'message', 'session']
    .reduce((sum, name) => sum + bands[name].h, 0);
}

test('bands stack the phone frame and leave the map between stock and dock', () => {
  const { CampaignLayout } = loadLayout();
  const open = CampaignLayout.bands(390, 844, { dock: false });
  assert.equal(open.title.h, 36);
  assert.equal(open.status.h, 48);
  assert.equal(open.stock.h, 96);
  assert.equal(open.dock.h, 0);
  assert.equal(open.garrison.h, 0);
  assert.equal(open.hint.h, 22);
  assert.equal(open.message.h, 22);
  assert.equal(open.session.h, 56);
  assert.equal(bandHeights(open), 844);
  assert.equal(open.map.y, open.stock.y + open.stock.h);
  assert.equal(open.dock.y, open.map.y + open.map.h);
  assert.equal(open.map.h, 844 - (36 + 48 + 96 + 22 + 22 + 56));

  ['title', 'status', 'stock', 'map', 'dock', 'garrison', 'hint', 'message', 'session'].forEach((name) => {
    assert.equal(open[name].x, 0);
    assert.equal(open[name].w, 390);
  });

  let y = 0;
  ['title', 'status', 'stock', 'map', 'dock', 'garrison', 'hint', 'message', 'session'].forEach((name) => {
    assert.equal(open[name].y, y);
    y += open[name].h;
  });
  assert.equal(y, 844);
});

test('dock and garrison shorten only the map', () => {
  const { CampaignLayout } = loadLayout();
  const open = CampaignLayout.bands(390, 844, { dock: false });
  const full = CampaignLayout.bands(390, 844, { dock: true, garrison: true });
  assert.equal(full.dock.h, 64);
  assert.equal(full.garrison.h, 40);
  assert.equal(full.map.h, open.map.h - 104);
  assert.equal(bandHeights(full), 844);
  assert.equal(full.dock.y, full.map.y + full.map.h);
  assert.equal(full.garrison.y, full.dock.y + full.dock.h);

  const battle = CampaignLayout.bands(390, 844, { dock: false, battle: true });
  assert.deepEqual(battle, open);

  const dockOnly = CampaignLayout.bands(390, 844, { dock: true, garrison: false });
  assert.equal(dockOnly.dock.h, 64);
  assert.equal(dockOnly.garrison.h, 0);
  assert.equal(dockOnly.map.h, open.map.h - 64);
});

test('the hex field stays on the undocked map when a tile dock opens', () => {
  const { CampaignLayout, CampaignHex } = loadLayout();
  const field = CampaignLayout.hexField(390, 844);
  const open = CampaignLayout.bands(390, 844, { dock: false }).map;
  const docked = CampaignLayout.bands(390, 844, { dock: true, garrison: false }).map;
  const full = CampaignLayout.bands(390, 844, { dock: true, garrison: true }).map;
  assert.deepEqual(field, open);
  assert.ok(field.h > docked.h);
  assert.ok(field.h > full.h);

  const tiles = [];
  for (let q = -CampaignHex.RADIUS; q <= CampaignHex.RADIUS; q += 1) {
    for (let r = -CampaignHex.RADIUS; r <= CampaignHex.RADIUS; r += 1) {
      if (CampaignHex.onMap(q, r)) tiles.push({ q, r });
    }
  }
  const originY = (rect) => {
    const layout = CampaignHex.layout(tiles, rect.w, rect.h);
    return rect.y + (rect.h - layout.height) / 2 - layout.minY;
  };
  assert.equal(originY(field), originY(open));
  assert.ok(originY(docked) < originY(field));
  assert.ok(originY(full) < originY(docked));
});

test('a short or unusable frame does not throw and does not overlap bands', () => {
  const { CampaignLayout } = loadLayout();
  const tiny = CampaignLayout.bands(390, 100, { dock: true, garrison: true });
  assert.equal(tiny.map.h, 0);
  let y = 0;
  ['title', 'status', 'stock', 'map', 'dock', 'garrison', 'hint', 'message', 'session'].forEach((name) => {
    assert.equal(tiny[name].y, y);
    y += tiny[name].h;
  });

  assert.doesNotThrow(() => CampaignLayout.bands(undefined, undefined));
  const unusable = CampaignLayout.bands(-10, 0, { dock: true });
  ['title', 'status', 'stock', 'map', 'dock', 'garrison', 'hint', 'message', 'session'].forEach((name) => {
    assert.equal(unusable[name].h, 0);
    assert.equal(unusable[name].w, 0);
  });
});

function centeredRadius2(CampaignHex, map, size) {
  const centers = [];
  for (let q = -CampaignHex.RADIUS; q <= CampaignHex.RADIUS; q += 1) {
    for (let r = -CampaignHex.RADIUS; r <= CampaignHex.RADIUS; r += 1) {
      if (CampaignHex.onMap(q, r)) centers.push(CampaignHex.center(q, r, size));
    }
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  centers.forEach((center) => {
    const local = CampaignHex.localPoints(size);
    for (let i = 0; i < local.length; i += 2) {
      const x = center.x + local[i];
      const y = center.y + local[i + 1];
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  });
  const dx = (map.x + map.w / 2) - ((minX + maxX) / 2);
  const dy = (map.y + map.h / 2) - ((minY + maxY) / 2);
  return {
    hexes: centers.map((center) => ({ x: center.x + dx, y: center.y + dy })),
    paddingX: (map.w - (maxX - minX)) / 2,
    paddingY: (map.h - (maxY - minY)) / 2
  };
}

test('leave sits in the gutter of a centered radius-2 map and yields the corner when a hex occupies it', () => {
  const { CampaignLayout, CampaignHex } = loadLayout();
  const map = { x: 0, y: 0, w: 374, h: 480 };
  const fitted = centeredRadius2(CampaignHex, map, 20);
  assert.ok(fitted.paddingX > 44);
  assert.ok(fitted.paddingY > 44);
  assert.equal(fitted.hexes.length, 19);

  const slot = CampaignLayout.leaveSlot(map, fitted.hexes, 20);
  assert.equal(slot.place, 'gutter');
  assert.equal(slot.rect.x, 330);
  assert.equal(slot.rect.y, 0);
  assert.equal(slot.rect.w, 44);
  assert.equal(slot.rect.h, 44);

  const occupied = fitted.hexes.concat([{ x: slot.rect.x + 22, y: slot.rect.y + 22 }]);
  assert.equal(CampaignLayout.leaveSlot(map, occupied, 20).place, 'session');
  assert.equal(CampaignLayout.leaveSlot({ x: 0, y: 0, w: 40, h: 40 }, fitted.hexes, 20).place, 'session');
});

test('the 12px clearance and an empty map keep their thresholds', () => {
  const { CampaignLayout } = loadLayout();
  const map = { x: 0, y: 0, w: 374, h: 480 };
  assert.equal(CampaignLayout.leaveSlot(map, [], 20).place, 'gutter');

  const clear = CampaignLayout.leaveSlot(map, [{ x: 298, y: 22 }], 20);
  assert.equal(clear.place, 'gutter');

  const tight = CampaignLayout.leaveSlot(map, [{ x: 299, y: 22 }], 20);
  assert.equal(tight.place, 'session');
});

test('leave clearance uses the drawn hex, so a smaller plate can free the gutter', () => {
  const { CampaignLayout, CampaignHex } = loadLayout();
  const map = { x: 0, y: 0, w: 374, h: 480 };
  const layoutSize = 20;
  const drawn = CampaignHex.drawSize(layoutSize);
  const tight = CampaignLayout.leaveSlot(map, [{ x: 299, y: 22 }], layoutSize);
  const clear = CampaignLayout.leaveSlot(map, [{ x: 299, y: 22 }], drawn);
  assert.equal(tight.place, 'session');
  assert.equal(clear.place, 'gutter');
});
