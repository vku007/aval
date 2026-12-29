const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { runInNewContext } = require('node:vm');

function loadCampaign() {
  const dir = __dirname;
  const context = {
    console,
    window: {},
    APIError: class APIError extends Error {
      constructor(message, statusCode, data = null) {
        super(message);
        this.name = 'APIError';
        this.statusCode = statusCode;
        this.data = data;
      }
    },
    gameAPI: {
      token: 'token-1',
      baseUrl: 'http://127.0.0.1:3000/apiv2/external'
    },
    fetchCalls: []
  };
  context.fetch = async (url, options) => {
    context.fetchCalls.push({ url, options });
    return context.fetchImpl(url, options);
  };
  for (const file of ['labels.js', 'hex.js', 'scoreLines.js', 'offers.js', 'glyphs.js', 'hudCopy.js', 'layout.js', 'payday.js', 'campaignClient.js']) {
    const source = readFileSync(path.join(dir, file), 'utf8');
    runInNewContext(source, context, { filename: file });
  }
  return context;
}

function same(actual, expected) {
  assert.deepEqual(JSON.parse(JSON.stringify(actual)), expected);
}

function jsonResponse(status, body, etag) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get(name) {
        const key = String(name).toLowerCase();
        if (key === 'content-type') return 'application/json';
        if (key === 'etag') return etag || null;
        return null;
      }
    },
    json: async () => body
  };
}

function campTile(extra) {
  return {
    q: 0,
    r: 0,
    visibility: 'owned',
    owner: 'player',
    income: { product: 'copper', perTurn: 2 },
    paysThisTurn: true,
    mines: 1,
    maxMines: 3,
    dugThisTurn: false,
    searchedThisTurn: false,
    increasedThisTurn: false,
    searchAvailable: false,
    ...extra
  };
}

function seenTile(q, r, extra) {
  return {
    q,
    r,
    visibility: 'seen',
    owner: 'neutral',
    difficulty: 'easy',
    rounds: 'BO5',
    objective: false,
    ...extra
  };
}

function chapterView(extra) {
  const neighbors = [
    seenTile(1, -1),
    seenTile(0, -1, { difficulty: 'normal' }),
    seenTile(-1, 0),
    seenTile(-1, 1),
    seenTile(0, 1),
    seenTile(1, 0)
  ];
  return {
    id: 'run-1',
    status: 'started',
    turns: 1,
    actionPoints: 1,
    activeBattle: null,
    blockedReasons: [],
    inventory: {
      items: { stones: 14, scissors: 10, papers: 14, NA_effect_stone: 2, NA_effect_scissors: 2, NA_effect_papers: 2, NT_effect: 2 },
      currencies: { gold: 0, silver: 0, copper: 16 }
    },
    rules: {
      digCost: { copper: 4 },
      searchCost: { copper: 6 },
      increaseMinesCost: { copper: 6 },
      battleEntry: 'fee',
      attackFee: { copper: 10 },
      marketplace: {
        stones: 3,
        papers: 3,
        scissors: 4,
        NA_effect_stone: 8,
        NA_effect_scissors: 8,
        NA_effect_papers: 8,
        NT_effect: 12
      },
      scoreWeights: { base: 200, perTurn: 50, perVictory: 20, perSilver: 20, perCopper: 1 }
    },
    tiles: [campTile(), ...neighbors, { q: 0, r: -2, visibility: 'hidden' }, seenTile(2, -2)],
    ...extra
  };
}

test('hex placement, neighbors, radius, and cell marks', () => {
  const { CampaignHex } = loadCampaign();
  const size = 10;
  assert.ok(CampaignHex.center(0, -2, size).y < CampaignHex.center(0, 0, size).y);
  same(CampaignHex.NEIGHBORS, [
    { q: 1, r: -1 },
    { q: 0, r: -1 },
    { q: -1, r: 0 },
    { q: -1, r: 1 },
    { q: 0, r: 1 },
    { q: 1, r: 0 }
  ]);
  assert.equal(CampaignHex.onMap(3, 0), false);
  assert.equal(CampaignHex.onMap(0, -2), true);
  assert.equal(CampaignHex.isNeighbor({ q: 0, r: 0 }, { q: 0, r: -1 }), true);
  assert.equal(CampaignHex.isNeighbor({ q: 0, r: 0 }, { q: 0, r: -2 }), false);
  assert.equal(CampaignHex.mark({ visibility: 'seen', difficulty: 'easy' }), 'E');
  assert.equal(CampaignHex.mark({ visibility: 'seen', difficulty: 'normal' }), 'N');
  assert.equal(CampaignHex.mark({ visibility: 'seen', difficulty: 'hard', objective: true }), 'H*');
  assert.equal(CampaignHex.mark({
    visibility: 'owned',
    income: { product: 'copper', perTurn: 2 },
    mines: 1,
    maxMines: 3
  }), 'C 1/3');
  assert.equal(CampaignHex.mark({ visibility: 'hidden' }), '');
  assert.equal(CampaignHex.mark({ visibility: 'blocked' }), '');
});

test('drawn hexes leave a 4px gap and keep the layout hit size', () => {
  const { CampaignHex } = loadCampaign();
  const layoutSize = 48.75;
  const drawn = CampaignHex.drawSize(layoutSize);
  const gap = layoutSize * Math.sqrt(3) - drawn * Math.sqrt(3);
  assert.equal(CampaignHex.GAP, 4);
  assert.ok(Math.abs(gap - 4) < 1e-9);
  assert.ok(drawn < layoutSize);
  assert.ok(layoutSize >= 48);
  assert.equal(CampaignHex.drawSize(0), 0);
  assert.equal(CampaignHex.drawSize(-2), 0);
});

test('an unavailable cell offers no attack', () => {
  const { CampaignOffers, CampaignHex } = loadCampaign();
  const view = chapterView();
  const wall = { q: 1, r: -1, visibility: 'blocked' };
  const sheet = CampaignOffers.tileSheet(view, wall);
  same(sheet, { lines: ['Unavailable'], actions: [], garrison: null });
  assert.equal(CampaignHex.adjacentToOwned(wall, view.tiles), false);
});

test('camp on turn 1 offers dig, upgrade, neighbor attacks, and a bare end turn', () => {
  const { CampaignOffers } = loadCampaign();
  const view = chapterView();
  const camp = view.tiles[0];
  const sheet = CampaignOffers.tileSheet(view, camp);
  const dig = sheet.actions.find((action) => action.id === 'dig');
  const upgrade = sheet.actions.find((action) => action.id === 'upgrade');
  assert.equal(dig.label, 'Dig · 4 copper for 4 Copper');
  assert.equal(dig.label.includes('[object Object]'), false);
  assert.equal(dig.send, true);
  assert.equal(camp.income.perTurn, 2);
  assert.equal(dig.subscript, 4);
  assert.equal(dig.reason, null);
  assert.equal(dig.glyph, 'dig');
  assert.equal(dig.cost, 4);
  same(dig.body, { type: 'dig', q: 0, r: 0 });
  assert.equal(sheet.actions.some((action) => action.id === 'search'), false);
  assert.equal(upgrade.label, 'Upgrade · 6 copper · 1 to 2 of 3');
  assert.equal(upgrade.send, true);
  assert.equal(upgrade.glyph, 'mine');
  assert.equal(upgrade.reason, null);
  assert.equal(upgrade.subscript, null);
  assert.equal(upgrade.cost, 6);

  view.tiles.filter((tile) => tile.visibility === 'seen' && CampaignOffers.attack(view, tile)).forEach((tile) => {
    const attack = CampaignOffers.attack(view, tile);
    assert.equal(attack.send, true);
    assert.equal(attack.enabled, true);
    assert.equal(attack.glyph, 'attack');
    assert.equal(attack.reason, null);
    assert.equal(attack.subscript, null);
    assert.equal(attack.cost, 10);
    same(Object.keys(attack.body).sort(), ['q', 'r', 'type']);
    assert.equal(attack.body.type, 'attack');
    assert.equal(attack.label.includes('Best of 5'), true);
    assert.equal(attack.label.includes('10 copper'), true);
    assert.equal(attack.label.includes('Stone'), false);
    assert.equal(attack.confirm, 'fee');
  });
  assert.equal(CampaignOffers.attackFeeLine(view), 'This attack costs 10 copper.');
  const unnamed = chapterView();
  delete unnamed.rules.attackFee;
  assert.equal(CampaignOffers.attackFeeLine(unnamed), 'This attack costs copper.');
  assert.equal(CampaignOffers.hidesAttackFeeNotice({ settings: { hideAttackFeeNotice: true } }), true);
  assert.equal(CampaignOffers.hidesAttackFeeNotice({ settings: { hideAttackFeeNotice: false } }), false);
  assert.equal(CampaignOffers.hidesAttackFeeNotice({ settings: {} }), false);
  assert.equal(CampaignOffers.hidesAttackFeeNotice(null), false);
  assert.equal(CampaignOffers.hidesAttackFeeNotice({ settings: { hideAttackFeeNotice: 'true' } }), false);
  const quiet = view.tiles.find((tile) => tile.q === 0 && tile.r === -1);
  assert.equal(CampaignOffers.tileSheet(view, quiet).garrison, null);
  const scouted = {
    ...quiet,
    garrison: { npcAlgorithmId: 'npc-v1', inventory: { items: { stones: 2, papers: 1 }, currencies: { copper: 3 } } }
  };
  const scoutedSheet = CampaignOffers.tileSheet(view, scouted);
  assert.equal(scoutedSheet.lines.some((line) => line.startsWith('Defender')), false);
  assert.equal(scoutedSheet.garrison.title, 'Garrison');
  assert.equal(scoutedSheet.garrison.lines.some((line) => /Gold|Silver|Copper/.test(line)), false);
  assert.equal(scoutedSheet.garrison.lines[0].includes('Stone 2'), true);
  assert.equal(scoutedSheet.garrison.lines[0].includes('Paper 1'), true);
  assert.equal(scoutedSheet.garrison.lines[0].includes('Scissors 0'), true);
  assert.equal(scoutedSheet.garrison.lines[1].includes('Stone NA 0'), true);
  assert.equal(scoutedSheet.garrison.lines[2], 'Core 0');
  const emptyGarrison = { ...quiet, garrison: { npcAlgorithmId: 'npc-v1', inventory: { items: {}, currencies: {} } } };
  const emptySheet = CampaignOffers.tileSheet(view, emptyGarrison);
  assert.equal(emptySheet.garrison.lines[0].includes('Stone 0'), true);
  assert.equal(emptySheet.lines.some((line) => line.startsWith('Defender')), false);
  const offered = view.tiles.filter((tile) => CampaignOffers.attack(view, tile));
  assert.equal(offered.length, 6);
  assert.equal(CampaignOffers.attack(view, view.tiles.find((tile) => tile.visibility === 'hidden')), null);
  assert.equal(CampaignOffers.attack(view, view.tiles.find((tile) => tile.q === 2 && tile.r === -2)), null);

  const end = CampaignOffers.endTurn(view);
  assert.equal(end.label, 'End turn');
  assert.equal(/\d/.test(end.label), false);
  assert.equal(end.glyph, 'nextTurn');
  assert.equal(end.reason, null);
  assert.equal(end.subscript, null);
  same(end.body, { type: 'end_turn' });

  const richer = chapterView();
  richer.tiles.push(campTile({ q: 1, r: -1, visibility: 'owned', income: { product: 'stones', perTurn: 9 } }));
  assert.equal(CampaignOffers.endTurn(richer).label, 'End turn');
  assert.equal(/\d/.test(CampaignOffers.endTurn(richer).label), false);
});

test('spent actions and a short wallet are not sent', () => {
  const { CampaignOffers, CampaignLabels } = loadCampaign();
  assert.equal(CampaignLabels.copper({ copper: 4 }), '4');
  assert.equal(CampaignLabels.copper({ copper: 4 }).includes('[object Object]'), false);

  const spent = chapterView();
  spent.tiles[0] = campTile({ dugThisTurn: true, searchedThisTurn: true, searchAvailable: true, increasedThisTurn: true });
  const actions = CampaignOffers.tileSheet(spent, spent.tiles[0]).actions;
  same(actions.map((action) => action.label), ['Already dug', 'Already searched', 'Already improved']);
  same(actions.map((action) => action.reason), ['already_used', 'already_used', 'already_used']);
  actions.forEach((action) => {
    assert.equal(action.enabled, false);
    assert.equal(action.send, false);
    assert.equal(action.body, null);
  });

  const poor = chapterView();
  poor.inventory.currencies.copper = 3;
  const dig = CampaignOffers.tileSheet(poor, poor.tiles[0]).actions.find((action) => action.id === 'dig');
  assert.equal(dig.label, 'Need 4 copper');
  assert.equal(dig.label.includes('Dig ·'), false);
  assert.equal(dig.enabled, false);
  assert.equal(dig.reason, 'cannot_afford');
  assert.equal(dig.send, false);
  assert.equal(dig.body, null);

  const packed = chapterView();
  packed.inventory.items.stones = 23;
  packed.tiles[0] = campTile({ income: { product: 'stones', perTurn: 1 }, mines: 1 });
  const blockedDig = CampaignOffers.tileSheet(packed, packed.tiles[0]).actions.find((action) => action.id === 'dig');
  assert.equal(blockedDig.label, 'Inventory full');
  assert.equal(blockedDig.reason, 'inventory_full');
  assert.equal(blockedDig.send, false);
  assert.equal(blockedDig.body, null);
});

test('shop buy uses item keys and the copper line', () => {
  const { CampaignOffers } = loadCampaign();
  const view = chapterView();
  const rows = CampaignOffers.shopRows(view);
  same(rows.map((row) => row.item), [
    'stones', 'papers', 'scissors', 'NA_effect_stone', 'NA_effect_scissors', 'NA_effect_papers', 'NT_effect'
  ]);
  const stones = rows[0];
  assert.equal(stones.label, 'Stone');
  assert.equal(stones.amount, 0);
  assert.equal(stones.line, 3);
  assert.equal(stones.price, 3);
  assert.equal(stones.canAdd, true);
  assert.equal(stones.cap, 5);
  assert.equal(stones.reason, null);
  assert.equal(stones.body, null);
  rows.forEach((row) => {
    assert.equal(row.glyph, row.item);
    assert.equal(row.cost, row.line);
    assert.equal(row.line, row.price);
    assert.equal(row.reason, null);
    assert.equal(row.addReason, null);
    assert.equal(row.canAdd, true);
    assert.equal(row.enabled, true);
    assert.equal(row.send, false);
    assert.equal(row.body, null);
  });
  const stagedStones = CampaignOffers.shopBasket.stage({}, 'stones', 2);
  assert.equal(CampaignOffers.shopBasket.total(view, stagedStones), 6);
  const heldRows = CampaignOffers.shopRows(view, stagedStones);
  const heldStones = heldRows.find((row) => row.item === 'stones');
  const heldPapers = heldRows.find((row) => row.item === 'papers');
  assert.equal(heldStones.amount, 2);
  assert.equal(heldStones.line, 3);
  assert.equal(heldStones.canAdd, true);
  assert.equal(heldStones.body, null);
  assert.equal(heldPapers.line, 3);
  assert.equal(heldPapers.canAdd, true);
  assert.equal(heldPapers.cap, 3);
  assert.equal(heldPapers.reason, null);
  assert.equal(heldPapers.body, null);
  const over = CampaignOffers.shopRows(view, CampaignOffers.shopBasket.stage({}, 'stones', 6))[0];
  assert.equal(over.amount, 6);
  assert.equal(over.canAdd, false);

  const piled = { stones: 2 };
  const replaced = CampaignOffers.shopBasket.stage(piled, 'stones', 1);
  assert.equal(piled.stones, 2);
  assert.equal(replaced.stones, 1);
  assert.equal(CampaignOffers.shopBasket.total(view, replaced), 3);
  same(CampaignOffers.shopBasket.commitBody(view, replaced), {
    type: 'buy_cart',
    lines: [{ item: 'stones', amount: 1 }]
  });
  const removed = CampaignOffers.shopBasket.stage(replaced, 'stones', 0);
  assert.equal(Object.prototype.hasOwnProperty.call(removed, 'stones'), false);
  assert.equal(CampaignOffers.shopBasket.commitBody(view, removed), null);
  assert.equal(CampaignOffers.shopBasket.commitBody(view, {}), null);
  const source = { stones: 2, papers: 1 };
  const kept = CampaignOffers.shopBasket.clearLine(source, 'stones');
  same(kept, { papers: 1 });
  same(source, { stones: 2, papers: 1 });
  let cart = CampaignOffers.shopBasket.stage({}, 'scissors', 1);
  cart = CampaignOffers.shopBasket.stage(cart, 'NT_effect', 1);
  cart = CampaignOffers.shopBasket.stage(cart, 'stones', 2);
  cart = CampaignOffers.shopBasket.stage(cart, 'not_for_sale', 4);
  cart = CampaignOffers.shopBasket.stage(cart, 'papers', 0);
  same(CampaignOffers.shopBasket.commitBody(view, cart), {
    type: 'buy_cart',
    lines: [
      { item: 'stones', amount: 2 },
      { item: 'scissors', amount: 1 },
      { item: 'NT_effect', amount: 1 }
    ]
  });
  assert.equal(CampaignOffers.shopBasket.total(view, cart), 22);
  assert.equal(CampaignOffers.shopBasket.total(view, { not_for_sale: 9 }), 0);

  const sideBySide = CampaignOffers.shopBasket.coinRun(3, 120, 22);
  assert.equal(sideBySide.count, 3);
  assert.equal(sideBySide.stride, 22);
  assert.equal(sideBySide.diameter, 22);
  assert.equal(sideBySide.diameter + sideBySide.stride * (sideBySide.count - 1), 66);
  const overlapped = CampaignOffers.shopBasket.coinRun(8, 120, 22);
  assert.equal(overlapped.count, 8);
  assert.equal(overlapped.diameter, 22);
  assert.equal(overlapped.stride, (120 - 22) / 7);
  assert.equal(overlapped.diameter + overlapped.stride * (overlapped.count - 1), 120);
  const dense = CampaignOffers.shopBasket.coinRun(72, 80, 22);
  assert.equal(dense.count, 72);
  assert.equal(dense.diameter, 22);
  assert.equal(dense.stride, (80 - 22) / 71);
  const shrunk = CampaignOffers.shopBasket.coinRun(4, 10, 22);
  assert.equal(shrunk.diameter, 10);
  assert.equal(shrunk.count, 4);
  assert.equal(shrunk.stride, 0);
  const single = CampaignOffers.shopBasket.coinRun(1, 120, 22);
  assert.equal(single.count, 1);
  assert.equal(single.stride, 0);
  assert.equal(single.diameter, 22);
  same(CampaignOffers.shopBasket.coinRun(0, 120, 22), { diameter: 0, stride: 0, count: 0 });
  same(CampaignOffers.shopBasket.coinRun(3, 0, 22), { diameter: 0, stride: 0, count: 0 });
  same(CampaignOffers.shopBasket.coinRun(3, 120, 0), { diameter: 0, stride: 0, count: 0 });

  view.inventory.currencies.copper = 5;
  const openPoor = CampaignOffers.shopRows(view)[0];
  assert.equal(openPoor.canAdd, true);
  assert.equal(openPoor.cap, 1);
  const blocked = CampaignOffers.shopRows(view, { stones: 1 })[0];
  assert.equal(blocked.canAdd, false);
  assert.equal(blocked.enabled, false);
  assert.equal(blocked.body, null);
  assert.equal(blocked.reason, 'cannot_afford');
  assert.equal(blocked.send, false);
  assert.equal(blocked.cost, 3);
  assert.equal(blocked.cap, 1);

  view.inventory.items.stones = 23;
  const cramped = CampaignOffers.shopRows(view)[0];
  assert.equal(cramped.amount, 0);
  assert.equal(cramped.cap, 1);
  assert.equal(cramped.canAdd, true);
  assert.equal(cramped.body, null);
  const crampedHeld = CampaignOffers.shopRows(view, { stones: 1 })[0];
  assert.equal(crampedHeld.canAdd, false);
  assert.equal(crampedHeld.reason, 'no_room');
  view.inventory.items.stones = 24;
  const full = CampaignOffers.shopRows(view)[0];
  assert.equal(full.amount, 0);
  assert.equal(full.cap, 0);
  assert.equal(full.canAdd, false);
  assert.equal(full.enabled, false);
  assert.equal(full.body, null);
  assert.equal(full.reason, 'no_room');
  view.inventory.items.stones = 14;

  view.status = 'finished';
  const finishedRow = CampaignOffers.shopRows(view)[0];
  assert.equal(finishedRow.canAdd, false);
  assert.equal(finishedRow.enabled, false);
  assert.equal(finishedRow.reason, 'finished');
  assert.equal(finishedRow.body, null);
  assert.equal(finishedRow.send, false);
  assert.equal(CampaignOffers.shopBasket.commitBody(view, {}), null);
  assert.equal(CampaignOffers.shopBasket.commitBody(view), null);
  assert.equal(CampaignOffers.chrome(view).leave, false);
  assert.equal(CampaignOffers.chrome(view).log, true);

  const fighting = chapterView({ activeBattle: { gameId: 'game-1', q: 0, r: -1 } });
  const battleRow = CampaignOffers.shopRows(fighting)[0];
  assert.equal(battleRow.reason, 'battle_in_progress');
  assert.equal(battleRow.canAdd, false);
  assert.equal(battleRow.enabled, false);
  assert.equal(battleRow.body, null);
});

test('stall lines stay hidden while a battle is open', () => {
  const { CampaignOffers } = loadCampaign();
  const view = chapterView({
    activeBattle: { gameId: 'game-1', q: 0, r: -1 },
    blockedReasons: ['cannot_afford_battle', 'battle_in_progress']
  });
  same(CampaignOffers.stallLines(view), []);
  assert.equal(CampaignOffers.endTurn(view), null);
  assert.equal(CampaignOffers.chrome(view).endTurn, false);
  assert.equal(CampaignOffers.chrome(view).leave, false);
  same(
    CampaignOffers.stallLines(chapterView({ blockedReasons: ['cannot_afford_battle', 'no_attack_target'] })),
    [
      'You need 10 copper to attack.',
      'No neighboring tile to attack.'
    ]
  );
  const wagerView = chapterView({
    rules: {
      ...chapterView().rules,
      battleEntry: 'wager',
      battleKit: { stones: 8, scissors: 5, papers: 8 }
    }
  });
  delete wagerView.rules.attackFee;
  const wagerAttack = CampaignOffers.attack(wagerView, wagerView.tiles.find((tile) => tile.q === 0 && tile.r === -1));
  assert.equal(wagerAttack.label.includes('8 Stone'), true);
  assert.equal(wagerAttack.label.includes('5 Scissors'), true);
  assert.equal(wagerAttack.confirm, undefined);
  assert.equal(wagerAttack.cost, null);
  assert.equal(wagerAttack.reason, null);
  assert.equal(wagerAttack.glyph, 'attack');
  assert.equal(wagerAttack.subscript, null);
  assert.equal(wagerAttack.send, true);
  const legacy = chapterView();
  delete legacy.rules.battleEntry;
  assert.equal(CampaignOffers.attack(legacy, legacy.tiles.find((tile) => tile.q === 0 && tile.r === -1)).confirm, undefined);
  same(
    CampaignOffers.stallLines(chapterView({
      rules: wagerView.rules,
      blockedReasons: ['cannot_afford_battle']
    })),
    ['You need the battle kit before you can attack.']
  );
  const bare = chapterView();
  bare.inventory.items = {
    stones: 0,
    scissors: 0,
    papers: 0,
    NA_effect_stone: 9,
    NA_effect_scissors: 9,
    NA_effect_papers: 9,
    NT_effect: 9
  };
  const neighbor = bare.tiles.find((tile) => tile.q === 0 && tile.r === -1);
  const gestureAttack = CampaignOffers.attack(bare, neighbor);
  assert.equal(gestureAttack.enabled, false);
  assert.equal(gestureAttack.send, false);
  assert.equal(gestureAttack.body, null);
  assert.equal(gestureAttack.reason, 'need_gesture');
  const gestureSheet = CampaignOffers.tileSheet(bare, neighbor);
  assert.equal(gestureSheet.actions.length, 1);
  assert.equal(gestureSheet.actions[0].reason, 'need_gesture');
  assert.equal(gestureSheet.actions[0].send, false);
  assert.equal(gestureSheet.actions[0].body, null);
  same(CampaignOffers.stallLines(bare), [
    'You need a Stone, Scissors, or Paper to attack.'
  ]);
  bare.inventory.items.stones = 1;
  assert.equal(CampaignOffers.attack(bare, neighbor).send, true);
  same(CampaignOffers.stallLines(bare), []);
  bare.inventory.items.stones = 0;
  bare.inventory.items.papers = 1;
  assert.equal(CampaignOffers.attack(bare, neighbor).send, true);
  bare.inventory.items.papers = 0;
  bare.inventory.items.scissors = 1;
  assert.equal(CampaignOffers.attack(bare, neighbor).send, true);
  bare.inventory.items.scissors = 0;
  bare.blockedReasons = ['cannot_afford_battle'];
  same(CampaignOffers.stallLines(bare), [
    'You need 10 copper to attack.',
    'You need a Stone, Scissors, or Paper to attack.'
  ]);
  const nowhere = chapterView({ blockedReasons: ['no_attack_target'] });
  nowhere.inventory.items = { stones: 0, scissors: 0, papers: 0, NT_effect: 4 };
  same(CampaignOffers.stallLines(nowhere), ['No neighboring tile to attack.']);

  const openBattle = CampaignOffers.battle(view, false);
  assert.equal(openBattle.actions.map((action) => action.id).join(','), 'play,autobattle,cancel');
  assert.equal(openBattle.actions.find((action) => action.id === 'cancel').body.type, 'cancel_attack');
  assert.equal(openBattle.actions.find((action) => action.id === 'play').glyph, 'play');
  assert.equal(openBattle.actions.find((action) => action.id === 'play').send, false);
  assert.equal(openBattle.actions.find((action) => action.id === 'autobattle').glyph, 'autobattle');
  assert.equal(openBattle.actions.find((action) => action.id === 'cancel').glyph, 'cancelAttack');
  openBattle.actions.forEach((action) => {
    assert.equal(action.reason, null);
    assert.equal(action.subscript, null);
  });
  same(CampaignOffers.battle(view, true).actions.map((action) => action.id), ['play']);
  assert.equal(CampaignOffers.battle(chapterView({ activeBattle: { gameId: null, q: 0, r: -1 } }), false).mode, 'finishing');
});

test('disabled tile actions stay listed until the tile cannot show them', () => {
  const { CampaignOffers } = loadCampaign();
  const view = chapterView();
  const camp = view.tiles[0];
  const hidden = view.tiles.find((tile) => tile.visibility === 'hidden');
  const far = view.tiles.find((tile) => tile.q === 2 && tile.r === -2);
  const neighborOf = (campaign) => campaign.tiles.find((tile) => tile.q === 0 && tile.r === -1);

  assert.equal(CampaignOffers.attack(view, camp), null);
  assert.equal(CampaignOffers.attack(view, hidden), null);
  assert.equal(CampaignOffers.attack(view, far), null);
  assert.equal(CampaignOffers.attack(view, { q: 1, r: -1, visibility: 'blocked' }), null);
  assert.equal(CampaignOffers.tileSheet(view, far).actions.length, 0);
  assert.equal(CampaignOffers.tileSheet(view, camp).actions.some((action) => action.id === 'search'), false);

  const noGesture = chapterView();
  noGesture.inventory.items = {
    stones: 0,
    scissors: 0,
    papers: 0,
    NA_effect_stone: 4,
    NA_effect_scissors: 4,
    NA_effect_papers: 4,
    NT_effect: 4
  };
  const needGesture = CampaignOffers.attack(noGesture, neighborOf(noGesture));
  assert.equal(needGesture.enabled, false);
  assert.equal(needGesture.send, false);
  assert.equal(needGesture.body, null);
  assert.equal(needGesture.reason, 'need_gesture');
  assert.equal(needGesture.label, 'Need a Stone, Scissors, or Paper');
  assert.equal(needGesture.glyph, 'attack');
  assert.equal(needGesture.subscript, null);
  assert.equal(needGesture.cost, 10);

  const broke = chapterView({ blockedReasons: ['cannot_afford_battle'] });
  broke.inventory.items.stones = 0;
  broke.inventory.items.scissors = 0;
  broke.inventory.items.papers = 0;
  const cannot = CampaignOffers.attack(broke, neighborOf(broke));
  assert.equal(cannot.reason, 'cannot_afford');
  assert.equal(cannot.label, 'Need 10 copper');
  assert.equal(cannot.enabled, false);
  assert.equal(cannot.send, false);
  assert.equal(cannot.body, null);
  assert.equal(cannot.cost, 10);

  const noFee = chapterView({ blockedReasons: ['cannot_afford_battle'] });
  delete noFee.rules.attackFee;
  const missingFee = CampaignOffers.attack(noFee, neighborOf(noFee));
  assert.equal(missingFee.reason, 'cannot_afford');
  assert.equal(missingFee.label, 'Need copper');
  assert.equal(missingFee.cost, null);
  assert.equal(missingFee.send, false);

  const wagerBroke = chapterView({
    blockedReasons: ['cannot_afford_battle'],
    rules: {
      ...chapterView().rules,
      battleEntry: 'wager',
      battleKit: { stones: 8, scissors: 5, papers: 8 },
      attackFee: { copper: 10 }
    }
  });
  const kit = CampaignOffers.attack(wagerBroke, neighborOf(wagerBroke));
  assert.equal(kit.reason, 'need_kit');
  assert.equal(kit.label, 'Need the battle kit');
  assert.equal(kit.cost, null);
  assert.equal(kit.enabled, false);
  assert.equal(kit.send, false);
  assert.equal(kit.body, null);

  const spentPip = chapterView({ actionPoints: 0 });
  const spentAttack = CampaignOffers.attack(spentPip, neighborOf(spentPip));
  assert.equal(spentAttack.reason, 'attack_spent');
  assert.equal(spentAttack.label, 'Attack already used');
  assert.equal(spentAttack.enabled, false);
  assert.equal(spentAttack.send, false);
  assert.equal(spentAttack.body, null);
  assert.equal(spentAttack.glyph, 'attack');
  assert.equal(spentAttack.subscript, null);
  assert.equal(spentAttack.cost, 10);
  assert.equal(CampaignOffers.tileSheet(spentPip, neighborOf(spentPip)).actions.length, 1);

  const spentFirst = chapterView({
    actionPoints: 0,
    blockedReasons: ['cannot_afford_battle']
  });
  spentFirst.inventory.items.stones = 0;
  spentFirst.inventory.items.scissors = 0;
  spentFirst.inventory.items.papers = 0;
  assert.equal(CampaignOffers.attack(spentFirst, neighborOf(spentFirst)).reason, 'attack_spent');

  const dig = CampaignOffers.tileSheet(view, camp).actions.find((action) => action.id === 'dig');
  assert.equal(dig.subscript, 2 * camp.income.perTurn);

  const copperFull = chapterView();
  copperFull.inventory.items.stones = 24;
  const copperDig = CampaignOffers.tileSheet(copperFull, copperFull.tiles[0]).actions.find((action) => action.id === 'dig');
  assert.equal(copperDig.enabled, true);
  assert.equal(copperDig.reason, null);
  assert.equal(copperDig.send, true);
  assert.equal(copperDig.label, 'Dig · 4 copper for 4 Copper');
  assert.equal(copperDig.subscript, 4);

  const exactFit = chapterView();
  exactFit.inventory.items.stones = 22;
  exactFit.tiles[0] = campTile({ income: { product: 'stones', perTurn: 1 }, mines: 1 });
  const exactDig = CampaignOffers.tileSheet(exactFit, exactFit.tiles[0]).actions.find((action) => action.id === 'dig');
  assert.equal(exactDig.enabled, true);
  assert.equal(exactDig.reason, null);
  assert.equal(exactDig.subscript, 2);
  assert.equal(exactDig.label, 'Dig · 4 copper for 2 Stone');

  const noMine = chapterView();
  noMine.tiles[0] = campTile({ mines: 0, dugThisTurn: false });
  assert.equal(CampaignOffers.tileSheet(noMine, noMine.tiles[0]).actions.some((action) => action.id === 'dig'), false);

  const fullMine = chapterView();
  fullMine.inventory.currencies.copper = 0;
  fullMine.tiles[0] = campTile({ mines: 3, maxMines: 3, increasedThisTurn: false });
  const fullUpgrade = CampaignOffers.tileSheet(fullMine, fullMine.tiles[0]).actions.find((action) => action.id === 'upgrade');
  assert.equal(fullUpgrade.reason, 'mine_full');
  assert.equal(fullUpgrade.label, 'Mine is full');
  assert.equal(fullUpgrade.enabled, false);
  assert.equal(fullUpgrade.send, false);
  assert.equal(fullUpgrade.body, null);
  assert.equal(fullUpgrade.glyph, 'mine');
  assert.equal(fullUpgrade.subscript, null);
  assert.equal(fullUpgrade.cost, 6);

  const justMaxed = chapterView();
  justMaxed.inventory.currencies.copper = 0;
  justMaxed.tiles[0] = campTile({ mines: 3, maxMines: 3, increasedThisTurn: true });
  const just = CampaignOffers.tileSheet(justMaxed, justMaxed.tiles[0]).actions.find((action) => action.id === 'upgrade');
  assert.equal(just.reason, 'already_used');
  assert.equal(just.label, 'Already improved');
  assert.equal(just.send, false);
  assert.equal(just.body, null);
  assert.equal(just.glyph, 'mine');

  const noSearch = chapterView();
  noSearch.tiles[0] = campTile({ searchAvailable: false, searchedThisTurn: false });
  assert.equal(CampaignOffers.tileSheet(noSearch, noSearch.tiles[0]).actions.some((action) => action.id === 'search'), false);

  const searchable = chapterView();
  searchable.tiles[0] = campTile({ searchAvailable: true });
  const search = CampaignOffers.tileSheet(searchable, searchable.tiles[0]).actions.find((action) => action.id === 'search');
  assert.equal(search.enabled, true);
  assert.equal(search.reason, null);
  assert.equal(search.send, true);
  assert.equal(search.glyph, 'search');
  assert.equal(search.subscript, null);
  assert.equal(search.cost, 6);
  assert.equal(search.label.startsWith('Search'), true);
  assert.equal(search.label.includes('6'), true);
  same(search.body, { type: 'search', q: 0, r: 0 });
  searchable.inventory.currencies.copper = 5;
  const poorSearch = CampaignOffers.tileSheet(searchable, searchable.tiles[0]).actions.find((action) => action.id === 'search');
  assert.equal(poorSearch.reason, 'cannot_afford');
  assert.equal(poorSearch.label, 'Need 6 copper');
  assert.equal(poorSearch.enabled, false);
  assert.equal(poorSearch.body, null);
  assert.equal(poorSearch.subscript, null);

  const omitted = chapterView();
  delete omitted.rules.attackFee;
  delete omitted.rules.digCost;
  delete omitted.rules.searchCost;
  delete omitted.rules.increaseMinesCost;
  omitted.tiles[0] = campTile({ searchAvailable: true });
  const omittedSheet = CampaignOffers.tileSheet(omitted, omitted.tiles[0]);
  const omittedDig = omittedSheet.actions.find((action) => action.id === 'dig');
  const omittedSearch = omittedSheet.actions.find((action) => action.id === 'search');
  const omittedUpgrade = omittedSheet.actions.find((action) => action.id === 'upgrade');
  const omittedAttack = CampaignOffers.attack(omitted, neighborOf(omitted));
  assert.equal(omittedDig.cost, null);
  assert.equal(omittedSearch.cost, null);
  assert.equal(omittedUpgrade.cost, null);
  assert.equal(omittedAttack.cost, null);
  assert.equal(omittedDig.label.includes('4 copper'), false);
  assert.equal(omittedSearch.label.includes('6'), false);
  assert.equal(omittedUpgrade.label.includes('6'), false);
  assert.equal(omittedAttack.label.includes('10'), false);
});

test('score lines use the stored total and skip a missing score', () => {
  const { CampaignScoreLines, CampaignLabels } = loadCampaign();
  const weights = { base: 200, perTurn: 50, perVictory: 20, perSilver: 20, perCopper: 1 };
  const lines = CampaignScoreLines.lines(
    { total: 117, turns: 3, victories: 1, silver: 2, copper: 10 },
    weights
  );
  assert.equal(lines.find((line) => line.key === 'turns').op, 'subtract');
  assert.equal(lines.find((line) => line.key === 'turns').text, 'Turns 3 × 50');
  assert.equal(lines.find((line) => line.key === 'base').op, 'add');
  assert.equal(lines.find((line) => line.key === 'victories').op, 'add');
  assert.equal(lines[lines.length - 1].value, 117);
  assert.equal(lines[lines.length - 1].text, 'Total 117');
  const pace = CampaignScoreLines.lines(
    { total: 1000, turns: 16, victories: 8, silver: 0, copper: 0 },
    { perVictory: 125, turnsPerVictory: 2, perExtraTurn: 50, perSilver: 25, perCopper: 1 }
  );
  assert.equal(pace.find((line) => line.key === 'victories').text, 'Victories 8 × 125');
  assert.equal(pace.find((line) => line.key === 'turns').text, 'Turns 16, pace 16, extra 0 × 50');
  assert.equal(pace.find((line) => line.key === 'turns').op, 'subtract');
  assert.equal(pace[pace.length - 1].value, 1000);
  same(CampaignScoreLines.lines(null, weights), []);
  same(CampaignScoreLines.lines(undefined, weights), []);
  assert.equal(CampaignLabels.historyLabel({ finishReason: 'victory', score: null }), 'Victory');
  assert.equal(CampaignLabels.historyLabel({ finishReason: 'victory', score: { total: 228 } }), '228');
  same(
    CampaignLabels.visibleHistory([
      { instanceId: 'left-1', finishReason: 'abandoned' },
      { instanceId: 'win', finishReason: 'victory', score: { total: 10 } },
      { instanceId: 'left-2', finishReason: 'abandoned' },
      { instanceId: 'ended', finishReason: 'external' }
    ]).map((row) => row.instanceId),
    ['win', 'ended']
  );
  assert.equal(CampaignLabels.historyLabel({ finishReason: 'abandoned', score: null }), 'Left');
  assert.equal(CampaignLabels.historyLabel({ finishReason: 'external', score: null }), 'Ended');
  const played = {
    finishedAt: Date.UTC(2026, 11, 13),
    finishReason: 'victory',
    score: { total: 1613, silver: 5, copper: 2 },
    coins: { gold: 1, silver: 5 },
    medal: true,
    mastery: [{ madeOf: 'Gold', metric: 'time', threshold: 14 }]
  };
  same(CampaignLabels.historyLines(played), {
    title: '13 Dec 2026 · 1613',
    detail: '1 gold · 5 silver · 2 copper · Silver medal · Gold mastery'
  });
  same(CampaignLabels.historyView(played), {
    date: '13 Dec 2026',
    scoreText: '1613',
    parts: [
      { count: 1, resource: 'gold' },
      { count: 5, resource: 'silver' },
      { count: 2, resource: 'copper' },
      { resource: 'silver', role: 'medal', word: 'Silver' },
      { resource: 'gold', role: 'mastery', word: 'Gold' }
    ]
  });
  same(CampaignLabels.historyLines({
    finishedAt: Date.UTC(2026, 11, 13),
    finishReason: 'external',
    score: null
  }), { title: '13 Dec 2026 · Ended', detail: '' });
  same(CampaignLabels.finishLines({ finishReason: 'abandoned' }), ['Left. No score.']);
  same(CampaignLabels.foundLines({ items: { scissors: 4 }, currencies: { silver: 2, copper: 6 } }), [
    'Found',
    '4 Scissors, 2 Silver, 6 Copper'
  ]);
  same(CampaignLabels.foundLines(
    { items: { scissors: 4 }, currencies: { silver: 2 } },
    { items: { scissors: 3 } }
  ), [
    'Found',
    '4 Scissors, 2 Silver',
    'Could not carry 3 Scissors'
  ]);
  same(CampaignLabels.inventoryLines({
    items: { stones: 6, scissors: 0, papers: 0, NA_effect_stone: 0, NA_effect_scissors: 0, NA_effect_papers: 0, NT_effect: 0 },
    currencies: { gold: 0, silver: 0, copper: 10 }
  }), [
    'Gold 0  Silver 0  Copper 10',
    'Stone 6/24  Scissors 0/24  Paper 0/24',
    'Stone NA 0/8  Scissors NA 0/8  Paper NA 0/8  Core 0/6'
  ]);
  same(CampaignLabels.outcomeLines({
    result: 'victory',
    playerRoundWins: 3,
    npcRoundWins: 0,
    captured: true,
    reward: { items: {}, currencies: {} },
    lost: { items: { stones: 4 } },
    spent: { items: {} }
  }).filter((line) => line.startsWith('Could not carry')), ['Could not carry 4 Stone']);
  const outcome = CampaignLabels.outcomeLines({
    result: 'defeat',
    playerRoundWins: 1,
    npcRoundWins: 3,
    captured: false,
    reward: { items: { stones: 3 } },
    spent: { items: { stones: 2 } }
  });
  assert.equal(outcome[0], 'Defeat');
  assert.equal(outcome[1], 'Rounds 1–3');
  assert.equal(outcome[2], 'Held');
  assert.equal(outcome.some((line) => line.startsWith('Gained')), false);
  assert.equal(outcome.some((line) => line === 'Spent 2 Stone'), true);
  assert.equal(outcome.some((line) => line.startsWith('Defender')), false);
  const revealed = CampaignLabels.outcomeLines({
    result: 'defeat',
    playerRoundWins: 1,
    npcRoundWins: 3,
    captured: false,
    garrison: { inventory: { items: { stones: 4 }, currencies: { copper: 1 } } },
    spent: { items: {} }
  });
  assert.equal(revealed.includes('Defender left 4 Stone'), true);
  assert.equal(revealed.some((line) => line.includes('Copper')), false);
  const bare = CampaignLabels.outcomeLines({
    result: 'defeat',
    playerRoundWins: 0,
    npcRoundWins: 3,
    captured: false,
    garrison: { inventory: { items: {}, currencies: {} } }
  });
  assert.equal(bare.includes('Defender has nothing left'), true);
  same(CampaignLabels.resultLines({
    result: 'victory',
    reward: { items: { stones: 3, scissors: 1 }, currencies: { silver: 1, copper: 4 } },
    spent: { items: { stones: 2, papers: 1 } }
  }), ['Victory', 'Spent 2 Stone, 1 Paper', 'Gained 3 Stone, 1 Scissors, 1 Silver, 4 Copper']);
  same(CampaignLabels.resultLines({
    result: 'defeat',
    reward: { items: { stones: 3 } },
    spent: { items: { stones: 2 } }
  }), ['Defeat', 'Spent 2 Stone']);
  same(CampaignLabels.resultLines({
    result: 'victory',
    reward: { items: {}, currencies: {} },
    spent: { items: {} }
  }), ['Victory']);
  assert.equal(CampaignLabels.battleSceneKey({ result: 'victory' }), 'CampaignBattleResultScene');
  assert.equal(CampaignLabels.battleSceneKey({ result: 'defeat' }), 'CampaignBattleLooseScene');
  assert.equal(CampaignLabels.battleSceneKey({ result: 'broken' }), 'CampaignBattleResultScene');
  assert.equal(CampaignLabels.battleSceneKey(null), 'CampaignBattleResultScene');
});

test('campaign client returns the etag and does not invent one', async () => {
  const context = loadCampaign();
  context.fetchImpl = async () => jsonResponse(200, { definitions: [] }, '"user-etag"');
  const catalog = await context.campaignClient.catalog();
  assert.equal(catalog.etag, '"user-etag"');
  assert.equal(context.fetchCalls[0].url, 'http://127.0.0.1:3000/apiv2/external/campaigns');
  assert.equal(context.fetchCalls[0].options.headers.Authorization, 'Bearer token-1');
  assert.equal(context.fetchCalls[0].options.headers['If-Match'], undefined);

  context.fetchImpl = async () => jsonResponse(200, { campaign: { id: 'run-1' } }, '"next"');
  await context.campaignClient.start('chapter-i', '"user-etag"');
  const start = context.fetchCalls[1];
  assert.equal(start.options.method, 'POST');
  assert.equal(start.options.headers['If-Match'], '"user-etag"');
  assert.deepEqual(JSON.parse(start.options.body), { definitionId: 'chapter-i' });

  await context.campaignClient.act('run 1', { type: 'attack', q: 0, r: -1 }, '"next"');
  const action = context.fetchCalls[2];
  assert.equal(action.url.endsWith('/campaigns/run%201/actions'), true);
  assert.equal(action.options.headers['If-Match'], '"next"');
  assert.deepEqual(JSON.parse(action.options.body), { type: 'attack', q: 0, r: -1 });
  assert.equal(Object.prototype.hasOwnProperty.call(JSON.parse(action.options.body), 'from'), false);

  context.fetchImpl = async () => jsonResponse(200, { campaign: { id: 'run-1' } }, null);
  await assert.rejects(
    () => context.campaignClient.get('run-1'),
    (error) => error.message === 'Could not read the campaign' && error.statusCode === 0
  );

  context.fetchImpl = async () => jsonResponse(409, { detail: 'A battle is already open', gameId: 'game-9' }, null);
  await assert.rejects(
    () => context.campaignClient.act('run-1', { type: 'end_turn' }, '"next"'),
    (error) => error.statusCode === 409 && error.data.detail === 'A battle is already open' && error.data.gameId === 'game-9'
  );
});

test('log rows name the action and split resource names out of the line', () => {
  const context = { console };
  const source = readFileSync(path.join(__dirname, 'labels.js'), 'utf8');
  runInNewContext(source, context, { filename: 'labels.js' });
  const labels = context.CampaignLabels;
  assert.equal(labels.logAction('income'), 'Income');
  assert.equal(labels.logAction('dig'), 'Dig');
  assert.equal(labels.logAction('search'), 'Search');
  assert.equal(labels.logAction('purchase'), 'Buy');
  assert.equal(labels.logAction('attack'), 'Attack');
  assert.equal(labels.logAction('battle_won'), 'Won');
  assert.equal(labels.logAction('battle_lost'), 'Lost');
  assert.equal(labels.logAction('battle_refunded'), 'Refund');
  assert.equal(labels.logAction('mines_increased'), 'Upgrade');
  assert.equal(labels.logAction('left'), 'Left');
  assert.equal(labels.logAction('victory'), 'Victory');
  assert.equal(labels.logAction('nope'), '');
  same(labels.logParts('2 copper'), [{ text: '2 ' }, { resource: 'copper' }]);
  same(labels.logParts('2 stones, 1 papers'), [
    { text: '2 ' },
    { resource: 'stones' },
    { text: ', 1 ' },
    { resource: 'papers' }
  ]);
  same(labels.logParts('2 stones (1 papers lost)'), [
    { text: '2 ' },
    { resource: 'stones' },
    { text: ' (1 ' },
    { resource: 'papers' },
    { text: ' lost)' }
  ]);
  same(labels.logParts('(0,1)'), [{ text: '(0,1)' }]);
  same(labels.logParts('Camp mines 2'), [{ text: 'Camp mines 2' }]);
  same(labels.logParts('nothing'), [{ text: 'nothing' }]);
  same(labels.logParts('fee returned'), [{ text: 'fee returned' }]);
  same(labels.logParts('NA_effect_stone'), [{ resource: 'NA_effect_stone' }]);
  same(labels.logParts('stonesx'), [{ text: 'stonesx' }]);
  same(labels.logParts(''), []);
  same(labels.logParts(null), []);
});

test('campaign match-over includes broken and the lobby check does not', () => {
  const utilPath = path.join(__dirname, '../utils/SimpleGameSceneUtil.js');
  const source = readFileSync(utilPath, 'utf8');
  const context = { console };
  runInNewContext(`${source}\nthis.SimpleGameSceneUtil = SimpleGameSceneUtil;\n`, context, { filename: 'SimpleGameSceneUtil.js' });
  const finished = { payload: { gameContext: { status: 'finished' } } };
  const broken = { payload: { gameContext: { status: 'broken' } } };
  const started = { payload: { gameContext: { status: 'started' } } };
  assert.equal(context.SimpleGameSceneUtil.isGameFinished(broken), false);
  assert.equal(context.SimpleGameSceneUtil.isGameFinished(finished), true);
  assert.equal(context.SimpleGameSceneUtil.isCampaignMatchOver(broken), true);
  assert.equal(context.SimpleGameSceneUtil.isCampaignMatchOver(finished), true);
  assert.equal(context.SimpleGameSceneUtil.isCampaignMatchOver(started), false);
  assert.equal(context.SimpleGameSceneUtil.isCampaignMatchOver({ payload: { gameContext: { status: 'created' } } }), false);
});

test('npc stock lines keep zeros and skip coins', () => {
  const { CampaignLabels } = loadCampaign();
  same(CampaignLabels.npcStockLines({
    items: {
      stones: 21,
      scissors: 12,
      papers: 12,
      NA_effect_stone: 3,
      NA_effect_scissors: 2,
      NA_effect_papers: 5,
      NT_effect: 3
    },
    currencies: { gold: 1000, silver: 1000, copper: 1000 }
  }), [
    'Stone 21  Scissors 12  Paper 12',
    'Stone NA 3  Scissors NA 2  Paper NA 5',
    'Core 3'
  ]);
  same(CampaignLabels.npcStockLines({
    items: { stones: 0, scissors: 4, papers: 1 }
  }), [
    'Stone 0  Scissors 4  Paper 1',
    'Stone NA 0  Scissors NA 0  Paper NA 0',
    'Core 0'
  ]);
  same(CampaignLabels.npcStockLines({}), [
    'Stone 0  Scissors 0  Paper 0',
    'Stone NA 0  Scissors NA 0  Paper NA 0',
    'Core 0'
  ]);
});

test('end turn payday lists paying hexes and the landed receipt', () => {
  const { CampaignPayday, CampaignHudCopy } = loadCampaign();
  const start = chapterView();
  same(CampaignPayday.flyUps(start), [{ q: 0, r: 0, product: 'copper', amount: 2 }]);

  const captured = chapterView();
  captured.tiles.push(campTile({
    q: 1,
    r: -1,
    income: { product: 'stones', perTurn: 2 },
    paysThisTurn: false
  }));
  same(CampaignPayday.flyUps(captured), [{ q: 0, r: 0, product: 'copper', amount: 2 }]);

  const emptyMine = chapterView();
  emptyMine.tiles[0] = campTile({
    income: { product: 'copper', perTurn: 0 },
    paysThisTurn: false,
    mines: 0
  });
  same(CampaignPayday.flyUps(emptyMine), []);
  same(CampaignPayday.receipt(emptyMine, { ...emptyMine, turns: 2 }), {
    turns: 2,
    collected: [],
    lost: null
  });
  same(CampaignHudCopy.newTurn(CampaignPayday.receipt(emptyMine, { ...emptyMine, turns: 2 })), {
    title: 'New turn',
    turn: 2,
    chips: [],
    empty: 'Nothing collected',
    carry: ''
  });

  const beforeCopper = chapterView();
  beforeCopper.inventory.currencies.copper = 10;
  const afterCopper = chapterView();
  afterCopper.turns = 2;
  afterCopper.inventory.currencies.copper = 12;
  same(CampaignPayday.collected(beforeCopper, afterCopper), [{ key: 'copper', count: 2 }]);

  const beforeStones = chapterView();
  beforeStones.inventory.items.stones = 22;
  beforeStones.tiles[0] = campTile({
    income: { product: 'stones', perTurn: 5 },
    paysThisTurn: true
  });
  const afterStones = chapterView();
  afterStones.turns = 2;
  afterStones.inventory.items.stones = 24;
  const overflow = CampaignPayday.receipt(beforeStones, afterStones);
  same(overflow.collected, [{ key: 'stones', count: 2 }]);
  same(overflow.lost, { items: { stones: 3 } });
  assert.equal(CampaignHudCopy.newTurn(overflow).carry, 'Could not carry 3 Stone');
  assert.equal(CampaignHudCopy.newTurn(overflow).empty, '');
});
