/**
 * Hint and message lines for the campaign map. Classic global: CampaignHudCopy.
 * The hint describes the focused control. The message describes the mode.
 * element() is the short description shown while the pointer is on a picture.
 */
const CampaignHudCopy = {
  lines(campaign, tile, action, mode, detail) {
    return {
      hint: hintLine(campaign, tile, action),
      message: messageLine(campaign, tile, mode, detail)
    };
  },

  element(kind, data) {
    return elementLine(kind, data || {});
  },

  digConfirm(campaign, tile, action) {
    return digConfirmLine(campaign, tile, action);
  },

  newTurn(receipt) {
    return newTurnCopy(receipt || {});
  }
};

function hintLine(campaign, tile, action) {
  if (action && typeof action === 'object') {
    return action.enabled === true
      ? enabledHint(campaign, tile, action)
      : disabledHint(campaign, action);
  }
  if (tile) return tileHint(tile);
  return '';
}

function enabledHint(campaign, tile, action) {
  const rules = (campaign && campaign.rules) || {};
  if (action.id === 'attack') return attackHint(rules, tile);
  if (action.id === 'dig') return digHint(rules, tile, action);
  if (action.id === 'search') return costPhrase(pickCost(action, rules.searchCost));
  if (action.id === 'upgrade') return upgradeHint(rules, tile, action);
  if (action.id === 'end_turn') return 'End the turn';
  if (action.id === 'buy') return buyHint(action);
  if (action.id === 'play') return 'Play';
  if (action.id === 'autobattle') return 'Autobattle';
  if (action.id === 'cancel') return 'Cancel attack';
  return '';
}

function attackHint(rules, tile) {
  if (rules.battleEntry === 'wager') return 'Wagers the kit';
  const fee = rules.attackFee && rules.attackFee.copper;
  const length = CampaignLabels.rounds(tile && tile.rounds);
  if (typeof fee === 'number') {
    return length ? `${length} · ${fee} copper` : `${fee} copper`;
  }
  return length || 'Costs copper';
}

function digHint(rules, tile, action) {
  const cost = pickCost(action, rules.digCost);
  const income = tile && tile.income;
  const amount = typeof action.subscript === 'number'
    ? action.subscript
    : (income ? 2 * income.perTurn : '');
  const product = income ? CampaignLabels.word(income.product) : '';
  return `${costPhrase(cost)}, yields ${amount} ${product}`;
}

function digConfirmLine(campaign, tile, action) {
  const rules = (campaign && campaign.rules) || {};
  const offer = action || {};
  const cost = pickCost(offer, rules.digCost);
  const income = tile && tile.income;
  const amount = typeof offer.subscript === 'number'
    ? offer.subscript
    : (income && typeof income.perTurn === 'number' ? 2 * income.perTurn : null);
  const product = income && income.product ? CampaignLabels.word(income.product) : '';
  const price = typeof cost === 'number' ? `${cost} copper` : 'copper';
  const received = amount != null && product ? `${amount} ${product}` : "this mine's income";
  return `Dig this land. Pay ${price}. You receive ${received} now, two turns of this mine. Once this turn.`;
}

function upgradeHint(rules, tile, action) {
  const cost = pickCost(action, rules.increaseMinesCost);
  const mines = tile && typeof tile.mines === 'number' ? tile.mines : 0;
  return `${costPhrase(cost)}, ${mines} to ${mines + 1}`;
}

function buyHint(action) {
  const value = action.line || action.cost;
  return typeof value === 'number' ? `${value} copper` : 'Buy';
}

function pickCost(action, cost) {
  if (typeof action.cost === 'number') return action.cost;
  if (cost && typeof cost.copper === 'number') return cost.copper;
  return null;
}

function costPhrase(cost) {
  return typeof cost === 'number' ? `${cost} copper` : 'Costs copper';
}

function disabledHint(campaign, action) {
  const reason = action.reason;
  if (reason === 'attack_spent') return 'Attack already used';
  if (reason === 'cannot_afford') return needCopper(campaign, action);
  if (reason === 'need_kit') return 'Need the battle kit';
  if (reason === 'need_gesture') return 'Need a Stone, Scissors, or Paper';
  if (reason === 'already_used') return alreadyUsed(action.id);
  if (reason === 'inventory_full') return 'Inventory full';
  if (reason === 'mine_full') return 'Mine is full';
  if (reason === 'no_room') return 'Not enough room';
  if (reason === 'finished') return 'Chapter over';
  if (reason === 'battle_in_progress') return 'Battle in progress';
  return '';
}

function needCopper(campaign, action) {
  if (typeof action.cost === 'number') return `Need ${action.cost} copper`;
  if (action.id === 'attack') {
    const rules = campaign && campaign.rules;
    const fee = rules && rules.attackFee && rules.attackFee.copper;
    if (typeof fee === 'number') return `Need ${fee} copper`;
  }
  return 'Need copper';
}

function alreadyUsed(id) {
  if (id === 'dig') return 'Already dug';
  if (id === 'search') return 'Already searched';
  if (id === 'upgrade') return 'Already improved';
  return 'Already used';
}

function tileHint(tile) {
  if (tile.visibility === 'hidden') return 'Hidden';
  if (tile.visibility === 'blocked') return 'Unavailable';
  if (tile.visibility === 'seen') return 'Not beside your land';
  return '';
}

const ELEMENT = {
  back: 'Back to chapters',
  title: 'Chapter name',
  history: 'Turn history',
  turn: 'Current turn',
  market: 'Buy with copper',
  leave: 'Leave, no score',
  fog: 'Not yet seen',
  objective: 'Taking this wins',
  reload: 'Load the campaign again',
  dismiss: 'Close this',
  newTurnOk: 'Close this',
  feeHide: 'Hide this next time',
  attackBack: 'Do not attack',
  fewer: 'One fewer',
  more: 'One more',
  amount: 'Amount to buy',
  attack: 'Attack this land',
  dig: 'Dig this land',
  digOk: 'Dig this land',
  digCancel: 'Do not dig',
  search: 'Search this land',
  upgrade: 'Add a mine',
  end_turn: 'End the turn',
  play: 'Play the battle',
  autobattle: 'Resolve the battle',
  cancel: 'Cancel the attack',
  buy: 'Buy',
  close: 'Close',
  shopClear: 'Remove from this visit',
  logEmpty: 'No history yet',
  gold: 'Gold you hold',
  silver: 'Silver you hold',
  copper: 'Copper you hold'
};

const STACK = {
  stones: 'Stones you can throw',
  scissors: 'Scissors you can throw',
  papers: 'Papers you can throw',
  NA_effect_stone: 'Effect on a Stone throw',
  NA_effect_scissors: 'Effect on a Scissors throw',
  NA_effect_papers: 'Effect on a Paper throw',
  NT_effect: 'Effect on one throw'
};

const CLOSE = {
  shop: 'Close the shop',
  log: 'Close the log',
  score: 'Close the score',
  leave: 'Stay in the chapter'
};

function elementLine(kind, data) {
  if (kind === 'hex') return hexHover(data.tile, data);
  if (kind === 'stack') return stackHover(data);
  if (kind === 'action') return data.filled ? 'Action still available' : 'Action already used';
  if (kind === 'difficulty') return difficultyHover(data.value);
  if (kind === 'rounds') return CampaignLabels.rounds(data.value);
  if (kind === 'product') return productHover(data.key);
  if (kind === 'mines') return minesHover(data);
  if (kind === 'income') return incomeHover(data.perTurn);
  if (kind === 'price') return priceHover(data);
  if (kind === 'shopOk') return shopOkHover(data);
  if (kind === 'shopCancel') return shopCancelHover(data);
  if (kind === 'found') return foundHover(data);
  if (kind === 'log') return logHover(data);
  if (kind === 'close') return CLOSE[data.panel] || ELEMENT.close;
  if (Object.prototype.hasOwnProperty.call(ELEMENT, kind)) return ELEMENT[kind];
  return '';
}

function stackHover(data) {
  if (data.who === 'defender') {
    const word = data.key ? CampaignLabels.word(data.key) : '';
    return word ? `Defender's ${word}` : '';
  }
  const line = STACK[data.key] || '';
  if (!line) return '';
  return data.full ? `${line}, full` : line;
}

function difficultyHover(value) {
  if (value === 'easy') return 'Easy fight';
  if (value === 'normal') return 'Normal fight';
  if (value === 'hard') return 'Hard fight';
  return '';
}

function productHover(key) {
  const word = key ? CampaignLabels.word(key) : '';
  return word ? `Yields ${word}` : '';
}

function minesHover(data) {
  const mines = typeof data.mines === 'number' ? data.mines : 0;
  const max = typeof data.max === 'number' ? data.max : 0;
  return max > 0 ? `${mines} of ${max} mines` : 'Mines';
}

function incomeHover(perTurn) {
  return typeof perTurn === 'number' ? `${perTurn} each turn` : 'Income each turn';
}

function priceHover(data) {
  if (typeof data.line === 'number' && typeof data.each === 'number') {
    return `${data.line} copper, ${data.each} each`;
  }
  return typeof data.copper === 'number' ? `${data.copper} copper each` : 'Price in copper';
}

function shopOkHover(data) {
  return typeof data.total === 'number' && data.total > 0 ? `Pay ${data.total} copper` : 'Close';
}

function shopCancelHover(data) {
  return typeof data.total === 'number' && data.total > 0 ? 'Do not buy' : 'Close';
}

function foundHover(data) {
  const word = data.key ? CampaignLabels.word(data.key) : '';
  if (!word) return '';
  return typeof data.count === 'number' ? `Found ${data.count} ${word}` : `Found ${word}`;
}

function logHover(data) {
  const summary = data.summary != null ? String(data.summary) : '';
  const turn = data.turn != null && data.turn !== '' ? `Turn ${data.turn}` : '';
  if (turn && summary) return `${turn}: ${summary}`;
  return turn || summary || 'History';
}

function hexHover(tile, data) {
  if (!tile) return '';
  if (data.battle) return 'The open battle';
  if (tile.visibility === 'hidden') return 'Hidden land';
  if (tile.visibility === 'blocked') return 'Unavailable land';
  if (tile.visibility === 'owned') return ownedHex(tile);
  if (tile.visibility === 'seen') return seenHex(tile, data.attackable === true);
  return '';
}

function ownedHex(tile) {
  const product = tile.income && tile.income.product ? CampaignLabels.word(tile.income.product) : '';
  if (tile.objective) return product ? `Your objective, yields ${product}` : 'Your objective';
  return product ? `Your land, yields ${product}` : 'Your land';
}

function seenHex(tile, attackable) {
  const diff = CampaignLabels.difficulty(tile.difficulty);
  const length = CampaignLabels.rounds(tile.rounds);
  let line = tile.objective
    ? (diff ? `${diff} objective` : 'The objective')
    : (diff ? `${diff} land` : 'Seen land');
  if (length) line += `, ${length}`;
  if (!attackable) line += ', not beside yours';
  return line;
}

function newTurnCopy(receipt) {
  const turn = receipt && typeof receipt.turns === 'number' ? receipt.turns : null;
  const collected = (receipt && receipt.collected) || [];
  const lost = receipt && receipt.lost;
  const word = typeof CampaignLabels !== 'undefined' && CampaignLabels.word
    ? (key) => CampaignLabels.word(key)
    : (key) => String(key);
  return {
    title: 'New turn',
    turn: turn,
    chips: collected.map((entry) => ({
      key: entry.key,
      count: entry.count,
      gain: typeof entry.count === 'number' ? `+${entry.count}` : '',
      name: word(entry.key)
    })),
    empty: collected.length ? '' : 'Nothing collected',
    carry: typeof CampaignLabels !== 'undefined' && CampaignLabels.carryLine
      ? CampaignLabels.carryLine(lost)
      : ''
  };
}

function messageLine(campaign, tile, mode, detail) {
  if (mode === 'error') return String(detail || '');
  if (mode === 'finishing') return 'Finishing the battle';
  if (mode === 'battle-moved') return 'Play the battle';
  if (mode === 'battle') return 'Fight this battle';
  if (mode === 'finished' && campaign && campaign.finishReason === 'abandoned') return 'Left. No score.';
  if (mode === 'finished' && campaign && campaign.finishReason === 'external') return 'Ended. No score.';
  if (mode === 'play' && tile == null) return 'Select a tile';
  return '';
}

this.CampaignHudCopy = CampaignHudCopy;
