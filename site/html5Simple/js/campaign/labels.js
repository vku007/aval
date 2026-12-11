/**
 * Display words for campaign inventory keys. Payload keys stay the keys.
 * Classic global: CampaignLabels.
 */
const CampaignLabels = {
  WORDS: {
    stones: 'Stone',
    scissors: 'Scissors',
    papers: 'Paper',
    NA_effect_stone: 'Stone NA',
    NA_effect_scissors: 'Scissors NA',
    NA_effect_papers: 'Paper NA',
    NT_effect: 'Core',
    gold: 'Gold',
    silver: 'Silver',
    copper: 'Copper'
  },

  ITEM_ORDER: [
    'stones',
    'scissors',
    'papers',
    'NA_effect_stone',
    'NA_effect_scissors',
    'NA_effect_papers',
    'NT_effect'
  ],

  CURRENCY_ORDER: ['gold', 'silver', 'copper'],

  INVENTORY_CAP_DEFAULTS: {
    stones: 24,
    scissors: 24,
    papers: 24,
    NA_effect_stone: 8,
    NA_effect_scissors: 8,
    NA_effect_papers: 8,
    NT_effect: 6
  },

  SHOP_ORDER: [
    'stones',
    'papers',
    'scissors',
    'NA_effect_stone',
    'NA_effect_scissors',
    'NA_effect_papers',
    'NT_effect'
  ],

  word(key) {
    return this.WORDS[key] || String(key);
  },

  copper(cost) {
    if (!cost || typeof cost !== 'object' || typeof cost.copper !== 'number') {
      return '';
    }
    return String(cost.copper);
  },

  difficulty(value) {
    if (value === 'easy') return 'Easy';
    if (value === 'normal') return 'Normal';
    if (value === 'hard') return 'Hard';
    return value ? String(value) : '';
  },

  rounds(value) {
    if (value === 'BO5') return 'Best of 5';
    if (value === 'BO7') return 'Best of 7';
    return value ? String(value) : '';
  },

  inventoryCaps(rules) {
    const stored = rules && rules.inventoryCaps;
    const caps = {};
    this.ITEM_ORDER.forEach((key) => {
      const value = stored && stored[key];
      caps[key] = Number.isInteger(value) && value >= 0 ? value : this.INVENTORY_CAP_DEFAULTS[key];
    });
    return caps;
  },

  stackPhrase(bag) {
    if (!bag || typeof bag !== 'object') return '';
    const items = bag.items || bag.currencies ? bag.items : bag;
    const currencies = bag.items || bag.currencies ? bag.currencies : null;
    const parts = [];
    this.ITEM_ORDER.forEach((key) => {
      const count = items && items[key];
      if (typeof count === 'number' && count > 0) {
        parts.push(`${count} ${this.word(key)}`);
      }
    });
    this.CURRENCY_ORDER.forEach((key) => {
      const count = currencies && currencies[key];
      if (typeof count === 'number' && count > 0) {
        parts.push(`${count} ${this.word(key)}`);
      }
    });
    return parts.join(', ');
  },

  inventoryLines(inventory, rules) {
    const currencies = (inventory && inventory.currencies) || {};
    const items = (inventory && inventory.items) || {};
    const caps = this.inventoryCaps(rules);
    const coins = (keys, source) => keys.map((key) => `${this.word(key)} ${source[key] ?? 0}`).join('  ');
    const stacks = (keys) => keys.map((key) => `${this.word(key)} ${items[key] ?? 0}/${caps[key]}`).join('  ');
    return [
      coins(this.CURRENCY_ORDER, currencies),
      stacks(['stones', 'scissors', 'papers']),
      stacks(['NA_effect_stone', 'NA_effect_scissors', 'NA_effect_papers', 'NT_effect'])
    ];
  },

  carryLine(lost) {
    const phrase = this.stackPhrase(lost);
    return phrase ? `Could not carry ${phrase}` : '';
  },

  /**
   * NPC item stacks for the advanced enemy panel. Zeros stay.
   * Coins are omitted; they do not change a throw.
   */
  npcStockLines(inventory) {
    const items = (inventory && inventory.items) || {};
    const line = (keys) => keys.map((key) => `${this.word(key)} ${items[key] ?? 0}`).join('  ');
    return [
      line(['stones', 'scissors', 'papers']),
      line(['NA_effect_stone', 'NA_effect_scissors', 'NA_effect_papers']),
      `${this.word('NT_effect')} ${items.NT_effect ?? 0}`
    ];
  },

  /**
   * Item counts for a garrison the player can already see.
   * Coins stay off this panel; they do not change a throw.
   * Core stays on its own row so a number is not wrapped away from its name.
   */
  garrisonLines(inventory) {
    const items = (inventory && inventory.items) || {};
    const line = (keys) => keys.map((key) => `${this.word(key)} ${items[key] ?? 0}`).join('  ');
    return [
      line(['stones', 'scissors', 'papers']),
      line(['NA_effect_stone', 'NA_effect_scissors', 'NA_effect_papers']),
      `Core ${items.NT_effect ?? 0}`
    ];
  },

  visibleHistory(rows) {
    if (!Array.isArray(rows)) return [];
    return rows.filter((row) => row && row.finishReason !== 'abandoned');
  },

  historyLabel(row) {
    if (!row) return '';
    const total = row.score && typeof row.score === 'object' && typeof row.score.total === 'number'
      ? row.score.total
      : null;
    if (row.finishReason === 'victory') {
      return total === null ? 'Victory' : String(total);
    }
    const word = row.finishReason === 'abandoned'
      ? 'Left'
      : row.finishReason === 'external'
        ? 'Ended'
        : (row.finishReason || '');
    return total === null ? word : `${word} ${total}`;
  },

  foundLines(found, lost) {
    const phrase = this.stackPhrase(found);
    const lines = phrase ? ['Found', phrase] : ['Found'];
    const carry = this.carryLine(lost);
    if (carry) lines.push(carry);
    return lines;
  },

  resultLines(outcome) {
    if (!outcome) return [];
    const lines = [];
    if (outcome.result === 'victory') lines.push('Victory');
    else if (outcome.result === 'defeat') lines.push('Defeat');
    else if (outcome.result) lines.push(String(outcome.result));
    const spent = outcome.spent && outcome.spent.items
      ? this.stackPhrase({ items: outcome.spent.items })
      : '';
    if (spent) lines.push(`Spent ${spent}`);
    if (outcome.result === 'victory') {
      const gained = this.stackPhrase(outcome.reward);
      if (gained) lines.push(`Gained ${gained}`);
    }
    const carry = this.carryLine(outcome.lost);
    if (carry) lines.push(carry);
    return lines;
  },

  outcomeLines(outcome) {
    if (!outcome) return [];
    const lines = [];
    if (outcome.result === 'victory') lines.push('Victory');
    else if (outcome.result === 'defeat') lines.push('Defeat');
    else if (outcome.result) lines.push(String(outcome.result));
    lines.push(`Rounds ${outcome.playerRoundWins}–${outcome.npcRoundWins}`);
    lines.push(outcome.captured ? 'Captured' : 'Held');
    if (outcome.result === 'defeat' && outcome.garrison) {
      const inventory = outcome.garrison.inventory || {};
      const left = this.stackPhrase({ items: inventory.items || {} });
      lines.push(left ? `Defender left ${left}` : 'Defender has nothing left');
    }
    if (outcome.result !== 'defeat') {
      const gained = this.stackPhrase(outcome.reward);
      if (gained) lines.push(`Gained ${gained}`);
    }
    const spent = outcome.spent && outcome.spent.items
      ? this.stackPhrase({ items: outcome.spent.items })
      : '';
    if (spent) lines.push(`Spent ${spent}`);
    const carry = this.carryLine(outcome.lost);
    if (carry) lines.push(carry);
    return lines;
  },

  battleSceneKey(outcome) {
    if (outcome && outcome.result === 'defeat') return 'CampaignBattleLooseScene';
    return 'CampaignBattleResultScene';
  },

  finishLines(campaign) {
    if (!campaign || campaign.score) return [];
    if (campaign.finishReason === 'abandoned') return ['Left. No score.'];
    if (campaign.finishReason === 'external') return ['Ended. No score.'];
    if (campaign.finishReason === 'victory') return ['Victory'];
    return [];
  }
};

this.CampaignLabels = CampaignLabels;
