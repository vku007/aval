const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { runInNewContext } = require('node:vm');

function loadHud() {
  const dir = __dirname;
  const context = { console };
  for (const file of ['labels.js', 'hudCopy.js']) {
    const source = readFileSync(path.join(dir, file), 'utf8');
    runInNewContext(source, context, { filename: file });
  }
  return context;
}

function lines(campaign, tile, action, mode, detail) {
  return loadHud().CampaignHudCopy.lines(campaign, tile, action, mode, detail);
}

test('enabled dig names the price and the copper yield', () => {
  const result = lines(
    { rules: { digCost: { copper: 4 } } },
    { visibility: 'owned', income: { product: 'copper', perTurn: 2 }, mines: 1 },
    { id: 'dig', enabled: true },
    'play'
  );
  assert.equal(result.hint, '4 copper, yields 4 Copper');
  assert.equal(result.message, '');
});

test('dig confirm names the price, the yield, and that the land is dug once this turn', () => {
  const hud = loadHud();
  const copper = hud.CampaignHudCopy.digConfirm(
    { rules: { digCost: { copper: 4 } } },
    { income: { product: 'copper', perTurn: 2 } },
    { id: 'dig', cost: 4, subscript: 4 }
  );
  assert.equal(
    copper,
    'Dig this land. Pay 4 copper. You receive 4 Copper now, two turns of this mine. Once this turn.'
  );
  const stones = hud.CampaignHudCopy.digConfirm(
    { rules: { digCost: { copper: 4 } } },
    { income: { product: 'stones', perTurn: 1 } },
    { id: 'dig' }
  );
  assert.equal(
    stones,
    'Dig this land. Pay 4 copper. You receive 2 Stone now, two turns of this mine. Once this turn.'
  );
  const unnamed = hud.CampaignHudCopy.digConfirm({}, {}, { id: 'dig' });
  assert.equal(
    unnamed,
    "Dig this land. Pay copper. You receive this mine's income now, two turns of this mine. Once this turn."
  );
});

test('dig prefers action cost and subscript', () => {
  const result = lines(
    { rules: { digCost: { copper: 4 } } },
    { income: { product: 'copper', perTurn: 2 } },
    { id: 'dig', enabled: true, cost: 9, subscript: 7 },
    'play'
  );
  assert.equal(result.hint, '9 copper, yields 7 Copper');
});

test('fee attack names the length and the fee', () => {
  const result = lines(
    { rules: { battleEntry: 'fee', attackFee: { copper: 10 } } },
    { visibility: 'seen', rounds: 'BO5' },
    { id: 'attack', enabled: true },
    'play'
  );
  assert.equal(result.hint, 'Best of 5 · 10 copper');
  assert.equal(result.message, '');
});

test('a missing attack fee is not filled in with 10', () => {
  const lengthOnly = lines(
    { rules: { battleEntry: 'fee', attackFee: {} } },
    { visibility: 'seen', rounds: 'BO5' },
    { id: 'attack', enabled: true },
    'play'
  );
  assert.equal(lengthOnly.hint, 'Best of 5');
  assert.equal(lengthOnly.hint.includes('10'), false);

  const noLength = lines(
    { rules: { battleEntry: 'fee' } },
    { visibility: 'seen' },
    { id: 'attack', enabled: true },
    'play'
  );
  assert.equal(noLength.hint, 'Costs copper');
  assert.equal(noLength.hint.includes('10'), false);
});

test('a fee with no length omits the separator', () => {
  const result = lines(
    { rules: { battleEntry: 'fee', attackFee: { copper: 10 } } },
    { visibility: 'seen' },
    { id: 'attack', enabled: true },
    'play'
  );
  assert.equal(result.hint, '10 copper');
});

test('wager attack names the kit', () => {
  const result = lines(
    { rules: { battleEntry: 'wager', attackFee: { copper: 10 } } },
    { rounds: 'BO5' },
    { id: 'attack', enabled: true },
    'play'
  );
  assert.equal(result.hint, 'Wagers the kit');
});

test('enabled search, upgrade, end turn, buy, and battle controls', () => {
  assert.equal(lines(
    { rules: { searchCost: { copper: 6 } } },
    { visibility: 'owned' },
    { id: 'search', enabled: true },
    'play'
  ).hint, '6 copper');

  assert.equal(lines(
    { rules: { increaseMinesCost: { copper: 6 } } },
    { mines: 1 },
    { id: 'upgrade', enabled: true },
    'play'
  ).hint, '6 copper, 1 to 2');

  const endTurn = lines(
    {},
    { income: { product: 'copper', perTurn: 2 } },
    { id: 'end_turn', enabled: true },
    'play'
  );
  assert.equal(endTurn.hint, 'End the turn');
  assert.equal(endTurn.message, '');
  assert.equal(endTurn.hint.includes('copper'), false);

  assert.equal(lines({}, null, { id: 'buy', enabled: true, line: 9 }, 'play').hint, '9 copper');
  assert.equal(lines({}, null, { id: 'buy', enabled: true, cost: 3 }, 'play').hint, '3 copper');
  assert.equal(lines({}, null, { id: 'buy', enabled: true }, 'play').hint, 'Buy');
  assert.equal(lines({}, null, { id: 'play', enabled: true }, 'battle').hint, 'Play');
  assert.equal(lines({}, null, { id: 'autobattle', enabled: true }, 'battle').hint, 'Autobattle');
  assert.equal(lines({}, null, { id: 'cancel', enabled: true }, 'battle').hint, 'Cancel attack');
});

test('every disabled reason, including the three already-used verbs', () => {
  const { CampaignHudCopy } = loadHud();
  const cases = [
    [{ id: 'attack', enabled: false, reason: 'attack_spent' }, 'Attack already used'],
    [{ id: 'dig', enabled: false, reason: 'cannot_afford', cost: 4 }, 'Need 4 copper'],
    [{ id: 'attack', enabled: false, reason: 'need_kit' }, 'Need the battle kit'],
    [{ id: 'attack', enabled: false, reason: 'need_gesture' }, 'Need a Stone, Scissors, or Paper'],
    [{ id: 'dig', enabled: false, reason: 'already_used' }, 'Already dug'],
    [{ id: 'search', enabled: false, reason: 'already_used' }, 'Already searched'],
    [{ id: 'upgrade', enabled: false, reason: 'already_used' }, 'Already improved'],
    [{ id: 'buy', enabled: false, reason: 'already_used' }, 'Already used'],
    [{ id: 'dig', enabled: false, reason: 'inventory_full' }, 'Inventory full'],
    [{ id: 'upgrade', enabled: false, reason: 'mine_full' }, 'Mine is full'],
    [{ id: 'buy', enabled: false, reason: 'no_room' }, 'Not enough room'],
    [{ id: 'buy', enabled: false, reason: 'finished' }, 'Chapter over'],
    [{ id: 'buy', enabled: false, reason: 'battle_in_progress' }, 'Battle in progress'],
    [{ id: 'dig', enabled: false, reason: 'other' }, '']
  ];
  cases.forEach(([action, hint]) => {
    assert.equal(CampaignHudCopy.lines({}, { visibility: 'seen' }, action, 'play').hint, hint);
  });

  assert.equal(CampaignHudCopy.lines(
    { rules: { attackFee: { copper: 10 } } },
    { rounds: 'BO5' },
    { id: 'attack', enabled: false, reason: 'cannot_afford' },
    'play'
  ).hint, 'Need 10 copper');

  assert.equal(CampaignHudCopy.lines(
    { rules: {} },
    {},
    { id: 'search', enabled: false, reason: 'cannot_afford' },
    'play'
  ).hint, 'Need copper');
});

test('a tile with no action uses the visibility line', () => {
  assert.equal(lines({}, { visibility: 'seen' }, null, 'play').hint, 'Not beside your land');
  assert.equal(lines({}, { visibility: 'hidden' }, null, 'play').hint, 'Hidden');
  assert.equal(lines({}, { visibility: 'blocked' }, null, 'play').hint, 'Unavailable');
  assert.equal(lines({}, { visibility: 'owned' }, null, 'play').hint, '');
  assert.equal(lines({}, null, null, 'play').hint, '');
});

test('message follows the mode and stays empty for a selected tile', () => {
  assert.equal(lines(null, null, null, 'finishing').message, 'Finishing the battle');
  assert.equal(lines(null, null, null, 'battle-moved').message, 'Play the battle');
  assert.equal(lines(null, null, null, 'battle').message, 'Fight this battle');
  assert.equal(lines({ finishReason: 'abandoned' }, null, null, 'finished').message, 'Left. No score.');
  assert.equal(lines({ finishReason: 'external' }, null, null, 'finished').message, 'Ended. No score.');
  assert.equal(lines({ finishReason: 'victory' }, null, null, 'finished').message, '');
  assert.equal(lines({}, null, null, 'play').message, 'Select a tile');
  assert.equal(lines({}, { visibility: 'owned' }, null, 'play').message, '');
  assert.equal(lines(
    {},
    { visibility: 'seen', rounds: 'BO5' },
    { id: 'attack', enabled: true },
    'play'
  ).message, '');
});

test('every picture on the map has a short hover description', () => {
  const { CampaignHudCopy } = loadHud();
  const element = (kind, data) => CampaignHudCopy.element(kind, data);
  assert.equal(element('back'), 'Back to chapters');
  assert.equal(element('title'), 'Chapter name');
  assert.equal(element('history'), 'Turn history');
  assert.equal(element('turn'), 'Current turn');
  assert.equal(element('action', { filled: true }), 'Action still available');
  assert.equal(element('action', { filled: false }), 'Action already used');
  assert.equal(element('gold'), 'Gold you hold');
  assert.equal(element('silver'), 'Silver you hold');
  assert.equal(element('copper'), 'Copper you hold');
  assert.equal(element('stack', { key: 'stones' }), 'Stones you can throw');
  assert.equal(element('stack', { key: 'scissors', full: true }), 'Scissors you can throw, full');
  assert.equal(element('stack', { key: 'papers' }), 'Papers you can throw');
  assert.equal(element('stack', { key: 'NA_effect_stone' }), 'Effect on a Stone throw');
  assert.equal(element('stack', { key: 'NA_effect_scissors' }), 'Effect on a Scissors throw');
  assert.equal(element('stack', { key: 'NA_effect_papers' }), 'Effect on a Paper throw');
  assert.equal(element('stack', { key: 'NT_effect' }), 'Effect on one throw');
  assert.equal(element('stack', { key: 'stones', who: 'defender' }), "Defender's Stone");
  assert.equal(element('stack', { key: 'copper', who: 'defender' }), "Defender's Copper");
  assert.equal(element('fog'), 'Not yet seen');
  assert.equal(element('difficulty', { value: 'easy' }), 'Easy fight');
  assert.equal(element('difficulty', { value: 'normal' }), 'Normal fight');
  assert.equal(element('difficulty', { value: 'hard' }), 'Hard fight');
  assert.equal(element('difficulty', { value: 'odd' }), '');
  assert.equal(element('rounds', { value: 'BO5' }), 'Best of 5');
  assert.equal(element('rounds', { value: 'BO7' }), 'Best of 7');
  assert.equal(element('objective'), 'Taking this wins');
  assert.equal(element('product', { key: 'copper' }), 'Yields Copper');
  assert.equal(element('mines', { mines: 2, max: 3 }), '2 of 3 mines');
  assert.equal(element('mines', {}), 'Mines');
  assert.equal(element('income', { perTurn: 4 }), '4 each turn');
  assert.equal(element('market'), 'Buy with copper');
  assert.equal(element('leave'), 'Leave, no score');
  assert.equal(element('end_turn'), 'End the turn');
  assert.equal(element('newTurnOk'), 'Close this');
  assert.equal(element('play'), 'Play the battle');
  assert.equal(element('autobattle'), 'Resolve the battle');
  assert.equal(element('cancel'), 'Cancel the attack');
  assert.equal(element('attack'), 'Attack this land');
  assert.equal(element('dig'), 'Dig this land');
  assert.equal(element('digOk'), 'Dig this land');
  assert.equal(element('digCancel'), 'Do not dig');
  assert.equal(element('search'), 'Search this land');
  assert.equal(element('upgrade'), 'Add a mine');
  assert.equal(element('close', { panel: 'shop' }), 'Close the shop');
  assert.equal(element('close', { panel: 'log' }), 'Close the log');
  assert.equal(element('close', { panel: 'score' }), 'Close the score');
  assert.equal(element('close', { panel: 'leave' }), 'Stay in the chapter');
  assert.equal(element('close', {}), 'Close');
  assert.equal(element('fewer'), 'One fewer');
  assert.equal(element('more'), 'One more');
  assert.equal(element('amount'), 'Amount to buy');
  assert.equal(element('price', { copper: 6 }), '6 copper each');
  assert.equal(element('price', {}), 'Price in copper');
  assert.equal(element('price', { line: 9, each: 3 }), '9 copper, 3 each');
  assert.equal(element('shopOk', { total: 9 }), 'Pay 9 copper');
  assert.equal(element('shopOk', {}), 'Close');
  assert.equal(element('shopOk', { total: 0 }), 'Close');
  assert.equal(element('shopCancel', { total: 9 }), 'Do not buy');
  assert.equal(element('shopCancel', {}), 'Close');
  assert.equal(element('shopCancel', { total: 0 }), 'Close');
  assert.equal(element('shopClear'), 'Remove from this visit');
  assert.equal(element('reload'), 'Load the campaign again');
  assert.equal(element('dismiss'), 'Close this');
  assert.equal(element('feeHide'), 'Hide this next time');
  assert.equal(element('attackBack'), 'Do not attack');
  assert.equal(element('found', { key: 'stones', count: 2 }), 'Found 2 Stone');
  assert.equal(element('log', { turn: 3, summary: 'Dug the camp' }), 'Turn 3: Dug the camp');
  assert.equal(element('log', {}), 'History');
  assert.equal(element('logEmpty'), 'No history yet');
  assert.equal(element('missing'), '');
});

test('a hex description names what the land is', () => {
  const { CampaignHudCopy } = loadHud();
  const element = (tile, extra) => CampaignHudCopy.element('hex', Object.assign({ tile: tile }, extra));
  assert.equal(element({ visibility: 'hidden' }), 'Hidden land');
  assert.equal(element({ visibility: 'blocked' }), 'Unavailable land');
  assert.equal(element({ visibility: 'owned' }), 'Your land');
  assert.equal(
    element({ visibility: 'owned', income: { product: 'copper' }, objective: true }),
    'Your objective, yields Copper'
  );
  assert.equal(
    element({ visibility: 'owned', income: { product: 'stones' } }),
    'Your land, yields Stone'
  );
  assert.equal(
    element({ visibility: 'seen', difficulty: 'easy', rounds: 'BO5' }, { attackable: true }),
    'Easy land, Best of 5'
  );
  assert.equal(
    element({ visibility: 'seen', difficulty: 'hard', rounds: 'BO7', objective: true }),
    'Hard objective, Best of 7, not beside yours'
  );
  assert.equal(
    element({ visibility: 'seen', difficulty: 'normal', rounds: 'BO5' }, { battle: true }),
    'The open battle'
  );
  assert.equal(element(null), '');
});

test('the new turn card names the turn, an empty payday, and overflow', () => {
  const copy = loadHud().CampaignHudCopy;
  assert.equal(typeof copy.newTurn, 'function');
  const paid = copy.newTurn({
    turns: 2,
    collected: [{ key: 'copper', count: 2 }],
    lost: null
  });
  assert.equal(paid.title, 'New turn');
  assert.equal(paid.turn, 2);
  assert.equal(paid.chips.length, 1);
  assert.equal(paid.chips[0].key, 'copper');
  assert.equal(paid.chips[0].count, 2);
  assert.equal(paid.chips[0].gain, '+2');
  assert.equal(paid.chips[0].name, 'Copper');
  assert.equal(paid.empty, '');
  assert.equal(paid.carry, '');
  const empty = copy.newTurn({ turns: 3, collected: [], lost: null });
  assert.equal(empty.turn, 3);
  assert.equal(empty.chips.length, 0);
  assert.equal(empty.empty, 'Nothing collected');
  const overflow = copy.newTurn({
    turns: 4,
    collected: [{ key: 'stones', count: 2 }],
    lost: { items: { stones: 3 } }
  });
  assert.equal(overflow.chips.length, 1);
  assert.equal(overflow.chips[0].key, 'stones');
  assert.equal(overflow.chips[0].gain, '+2');
  assert.equal(overflow.chips[0].name, 'Stone');
  assert.equal(overflow.carry, 'Could not carry 3 Stone');
});

test('an error uses the detail string and keeps the hint', () => {
  const result = lines(
    { rules: { digCost: { copper: 4 } } },
    { visibility: 'hidden', income: { product: 'copper', perTurn: 2 } },
    { id: 'dig', enabled: true },
    'error',
    'Server said no'
  );
  assert.equal(result.hint, '4 copper, yields 4 Copper');
  assert.equal(result.message, 'Server said no');
  assert.equal(lines({}, { visibility: 'hidden' }, null, 'error', '').message, '');
});
