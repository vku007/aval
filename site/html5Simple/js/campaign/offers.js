/**
 * Which commands the current campaign view may send. Classic global: CampaignOffers.
 * Display only. The server checks again.
 */
const CampaignOffers = {
  stallLines(campaign) {
    const reasons = (campaign && campaign.blockedReasons) || [];
    if (reasons.indexOf('battle_in_progress') !== -1) return [];
    const lines = [];
    if (reasons.indexOf('cannot_afford_battle') !== -1) {
      const rules = campaign.rules || {};
      if (rules.battleEntry === 'fee') {
        const copper = rules.attackFee && rules.attackFee.copper;
        lines.push(`You need ${copper} copper to attack.`);
      } else {
        lines.push('You need the battle kit before you can attack.');
      }
    }
    if (
      reasons.indexOf('no_attack_target') === -1
      && this.playable(campaign)
      && !this.hasAttackItem(campaign)
    ) {
      lines.push('You need a Stone, Scissors, or Paper to attack.');
    }
    if (reasons.indexOf('no_attack_target') !== -1) {
      lines.push('No neighboring tile to attack.');
    }
    return lines;
  },

  /**
   * A throwable gesture. NA effects and Core do not count.
   */
  hasAttackItem(campaign) {
    const items = campaign && campaign.inventory && campaign.inventory.items;
    if (!items) return false;
    return ['stones', 'scissors', 'papers'].some((key) => {
      const count = items[key];
      return typeof count === 'number' && count >= 1;
    });
  },

  playable(campaign) {
    return !!campaign && campaign.status === 'started' && !campaign.activeBattle;
  },

  priceCopper(cost) {
    const value = cost && cost.copper;
    return Number.isFinite(value) ? value : null;
  },

  walletCopper(campaign) {
    return campaign && campaign.inventory && campaign.inventory.currencies
      ? campaign.inventory.currencies.copper || 0
      : 0;
  },

  /**
   * On-screen command. Hidden actions are never built.
   * Disabled: send false, body null, one reason. Enabled: reason null.
   */
  offer(spec) {
    const enabled = spec.enabled === true;
    const send = enabled && spec.send === true;
    const action = {
      id: spec.id,
      glyph: spec.glyph,
      label: spec.label,
      enabled,
      send,
      reason: enabled ? null : spec.reason,
      body: send ? spec.body : null,
      subscript: Number.isFinite(spec.subscript) ? spec.subscript : null
    };
    if (Object.prototype.hasOwnProperty.call(spec, 'cost')) {
      action.cost = Number.isFinite(spec.cost) ? spec.cost : null;
    }
    if (enabled && spec.confirm) action.confirm = spec.confirm;
    return action;
  },

  chrome(campaign) {
    const playable = this.playable(campaign);
    const finished = !!campaign && campaign.status === 'finished';
    return {
      endTurn: playable,
      shop: playable || finished,
      log: true,
      leave: playable,
      back: true
    };
  },

  endTurn(campaign) {
    if (!this.playable(campaign)) return null;
    return this.offer({
      id: 'end_turn',
      glyph: 'nextTurn',
      label: 'End turn',
      enabled: true,
      send: true,
      body: { type: 'end_turn' },
      subscript: null
    });
  },

  garrisonPanel(tile) {
    if (!tile || !tile.garrison || !tile.garrison.inventory) return null;
    return {
      title: 'Garrison',
      lines: CampaignLabels.garrisonLines(tile.garrison.inventory)
    };
  },

  tileSheet(campaign, tile) {
    if (!tile) return { lines: [], actions: [], garrison: null };
    if (tile.visibility === 'hidden') return { lines: ['Hidden'], actions: [], garrison: null };
    if (tile.visibility === 'blocked') return { lines: ['Unavailable'], actions: [], garrison: null };
    if (tile.visibility === 'seen') {
      const lines = [];
      const difficulty = CampaignLabels.difficulty(tile.difficulty);
      const rounds = CampaignLabels.rounds(tile.rounds);
      if (difficulty) lines.push(difficulty);
      if (rounds) lines.push(rounds);
      if (tile.objective) lines.push('Objective');
      const attack = this.attack(campaign, tile);
      return { lines, actions: attack ? [attack] : [], garrison: this.garrisonPanel(tile) };
    }
    if (tile.visibility === 'owned') {
      const product = tile.income && tile.income.product;
      const lines = [];
      if (product) lines.push(CampaignLabels.word(product));
      if (typeof tile.mines === 'number') lines.push(`${tile.mines}/${tile.maxMines}`);
      if (tile.income && typeof tile.income.perTurn === 'number') {
        lines.push(`${tile.income.perTurn} ${CampaignLabels.word(product)} per turn`);
      }
      return { lines, actions: this.ownedActions(campaign, tile), garrison: null };
    }
    return { lines: [], actions: [], garrison: null };
  },

  attack(campaign, tile) {
    if (!this.playable(campaign) || !tile || tile.visibility !== 'seen') return null;
    if (!CampaignHex.adjacentToOwned(tile, campaign.tiles)) return null;
    const rules = campaign.rules || {};
    const fee = this.priceCopper(rules.attackFee);
    const shared = {
      id: 'attack',
      glyph: 'attack',
      subscript: null,
      cost: rules.battleEntry === 'fee' ? fee : null
    };
    if (!(campaign.actionPoints >= 1)) {
      return this.offer({
        ...shared,
        label: 'Attack already used',
        enabled: false,
        reason: 'attack_spent'
      });
    }
    const reasons = campaign.blockedReasons || [];
    if (reasons.indexOf('cannot_afford_battle') !== -1) {
      if (rules.battleEntry === 'fee') {
        return this.offer({
          ...shared,
          label: Number.isFinite(fee) ? `Need ${fee} copper` : 'Need copper',
          enabled: false,
          reason: 'cannot_afford'
        });
      }
      return this.offer({
        ...shared,
        label: 'Need the battle kit',
        enabled: false,
        reason: 'need_kit'
      });
    }
    if (!this.hasAttackItem(campaign)) {
      return this.offer({
        ...shared,
        label: 'Need a Stone, Scissors, or Paper',
        enabled: false,
        reason: 'need_gesture'
      });
    }
    const price = rules.battleEntry === 'fee'
      ? `${rules.attackFee && rules.attackFee.copper} copper`
      : CampaignLabels.stackPhrase(rules.battleKit);
    const length = CampaignLabels.rounds(tile.rounds);
    return this.offer({
      ...shared,
      label: ['Attack', length, price].filter(Boolean).join(' · '),
      enabled: true,
      send: true,
      body: { type: 'attack', q: tile.q, r: tile.r },
      confirm: rules.battleEntry === 'fee' ? 'fee' : null
    });
  },

  hidesAttackFeeNotice(user) {
    return !!(user && user.settings && user.settings.hideAttackFeeNotice === true);
  },

  attackFeeLine(campaign) {
    const rules = (campaign && campaign.rules) || {};
    const copper = rules.attackFee && rules.attackFee.copper;
    if (typeof copper !== 'number') return 'This attack costs copper.';
    return `This attack costs ${copper} copper.`;
  },

  ownedActions(campaign, tile) {
    if (!this.playable(campaign) || !tile || tile.visibility !== 'owned') return [];
    return [this.dig(campaign, tile), this.search(campaign, tile), this.upgrade(campaign, tile)]
      .filter(Boolean);
  },

  dig(campaign, tile) {
    if (!tile.dugThisTurn && !(tile.mines >= 1)) return null;
    const rules = campaign.rules || {};
    const cost = this.priceCopper(rules.digCost);
    const income = tile.income;
    const productKey = income && income.product;
    const perTurn = income && typeof income.perTurn === 'number' ? income.perTurn : null;
    const yieldAmount = perTurn === null ? null : 2 * perTurn;
    const shared = {
      id: 'dig',
      glyph: 'dig',
      subscript: yieldAmount,
      cost
    };
    if (tile.dugThisTurn) {
      return this.offer({
        ...shared,
        label: 'Already dug',
        enabled: false,
        reason: 'already_used'
      });
    }
    if (productKey !== 'copper' && yieldAmount !== null && this.roomFor(campaign, productKey) < yieldAmount) {
      return this.offer({
        ...shared,
        label: 'Inventory full',
        enabled: false,
        reason: 'inventory_full'
      });
    }
    if (Number.isFinite(cost) && this.walletCopper(campaign) < cost) {
      return this.offer({
        ...shared,
        label: `Need ${cost} copper`,
        enabled: false,
        reason: 'cannot_afford'
      });
    }
    return this.offer({
      ...shared,
      label: `Dig · ${CampaignLabels.copper(rules.digCost)} copper for ${yieldAmount} ${CampaignLabels.word(productKey)}`,
      enabled: true,
      send: true,
      body: { type: 'dig', q: tile.q, r: tile.r }
    });
  },

  search(campaign, tile) {
    if (!tile.searchedThisTurn && !tile.searchAvailable) return null;
    const rules = campaign.rules || {};
    const cost = this.priceCopper(rules.searchCost);
    const shared = {
      id: 'search',
      glyph: 'search',
      subscript: null,
      cost
    };
    if (tile.searchedThisTurn) {
      return this.offer({
        ...shared,
        label: 'Already searched',
        enabled: false,
        reason: 'already_used'
      });
    }
    if (Number.isFinite(cost) && this.walletCopper(campaign) < cost) {
      return this.offer({
        ...shared,
        label: `Need ${cost} copper`,
        enabled: false,
        reason: 'cannot_afford'
      });
    }
    return this.offer({
      ...shared,
      label: `Search · ${CampaignLabels.copper(rules.searchCost)} copper`,
      enabled: true,
      send: true,
      body: { type: 'search', q: tile.q, r: tile.r }
    });
  },

  upgrade(campaign, tile) {
    const rules = campaign.rules || {};
    const cost = this.priceCopper(rules.increaseMinesCost);
    const shared = {
      id: 'upgrade',
      glyph: 'mine',
      subscript: null,
      cost
    };
    if (tile.increasedThisTurn) {
      return this.offer({
        ...shared,
        label: 'Already improved',
        enabled: false,
        reason: 'already_used'
      });
    }
    if (tile.mines >= tile.maxMines) {
      return this.offer({
        ...shared,
        label: 'Mine is full',
        enabled: false,
        reason: 'mine_full'
      });
    }
    if (Number.isFinite(cost) && this.walletCopper(campaign) < cost) {
      return this.offer({
        ...shared,
        label: `Need ${cost} copper`,
        enabled: false,
        reason: 'cannot_afford'
      });
    }
    return this.offer({
      ...shared,
      label: `Upgrade · ${CampaignLabels.copper(rules.increaseMinesCost)} copper · ${tile.mines} to ${tile.mines + 1} of ${tile.maxMines}`,
      enabled: true,
      send: true,
      body: { type: 'increase_mines', q: tile.q, r: tile.r }
    });
  },

  /**
   * The basket is the order. Other lines reserve copper; this line's amount
   * is released before the next unit is judged. body is never a post.
   */
  shopRows(campaign, basket) {
    const market = (campaign && campaign.rules && campaign.rules.marketplace) || {};
    const wallet = this.walletCopper(campaign);
    const open = this.playable(campaign);
    const finished = !!campaign && campaign.status === 'finished';
    const inBattle = !!(campaign && campaign.activeBattle);
    const held = basket && typeof basket === 'object' ? basket : {};
    const reserved = this.shopBasket.total(campaign, held);
    return CampaignLabels.SHOP_ORDER.filter((key) => Object.prototype.hasOwnProperty.call(market, key)).map((key) => {
      const price = market[key];
      const room = this.roomFor(campaign, key);
      const staged = held[key];
      const amount = typeof staged === 'number' && staged >= 1 ? staged : 0;
      const own = amount >= 1 && typeof price === 'number' ? price * amount : 0;
      const remainingCopper = wallet - reserved + own;
      const affordable = typeof price === 'number' && price > 0 ? Math.floor(remainingCopper / price) : 0;
      const cap = !open || room < 1 || affordable < 1 ? 0 : Math.min(room, affordable);
      const canAdd = !!(open && amount < cap);
      let reason = null;
      if (!canAdd) {
        if (finished) reason = 'finished';
        else if (inBattle) reason = 'battle_in_progress';
        else if (room < 1 || amount >= room) reason = 'no_room';
        else reason = 'cannot_afford';
      }
      return {
        item: key,
        id: key,
        glyph: key,
        label: CampaignLabels.word(key),
        price,
        amount,
        line: price,
        cost: price,
        cap,
        canAdd,
        addReason: reason,
        enabled: canAdd,
        send: false,
        reason,
        body: null,
        subscript: null
      };
    });
  },

  shopBasket: {
    stage(basket, item, amount) {
      const next = Object.assign({}, basket && typeof basket === 'object' ? basket : {});
      if (typeof amount === 'number' && amount >= 1) next[item] = amount;
      else delete next[item];
      return next;
    },

    clearLine(basket, item) {
      const next = Object.assign({}, basket && typeof basket === 'object' ? basket : {});
      delete next[item];
      return next;
    },

    total(campaign, basket) {
      const market = (campaign && campaign.rules && campaign.rules.marketplace) || {};
      const held = basket && typeof basket === 'object' ? basket : {};
      let sum = 0;
      Object.keys(held).forEach((key) => {
        if (!Object.prototype.hasOwnProperty.call(market, key)) return;
        const amount = held[key];
        const price = market[key];
        if (typeof amount !== 'number' || amount < 1 || typeof price !== 'number') return;
        sum += price * amount;
      });
      return sum;
    },

    commitBody(campaign, basket) {
      const market = (campaign && campaign.rules && campaign.rules.marketplace) || {};
      const held = basket && typeof basket === 'object' ? basket : {};
      const lines = CampaignLabels.SHOP_ORDER.filter((key) => {
        if (!Object.prototype.hasOwnProperty.call(market, key)) return false;
        const amount = held[key];
        return typeof amount === 'number' && amount >= 1;
      }).map((key) => ({ item: key, amount: held[key] }));
      if (!lines.length) return null;
      return { type: 'buy_cart', lines };
    },

    coinRun(count, slot, diameter) {
      if (
        typeof count !== 'number' || typeof slot !== 'number' || typeof diameter !== 'number'
        || !(count >= 1) || !(slot > 0) || !(diameter > 0)
      ) {
        return { diameter: 0, stride: 0, count: 0 };
      }
      const size = diameter > slot ? slot : diameter;
      let stride = 0;
      if (count === 1) stride = 0;
      else if (count * size <= slot) stride = size;
      else stride = (slot - size) / (count - 1);
      return { diameter: size, stride, count };
    }
  },

  roomFor(campaign, key) {
    const caps = CampaignLabels.inventoryCaps(campaign && campaign.rules);
    const items = campaign && campaign.inventory && campaign.inventory.items;
    const have = items && typeof items[key] === 'number' ? items[key] : 0;
    const cap = caps[key];
    if (typeof cap !== 'number') return 0;
    return Math.max(0, cap - have);
  },

  battle(campaign, moveAlreadyPlayed) {
    const active = campaign && campaign.activeBattle;
    if (!active) return { mode: 'none', actions: [] };
    if (!active.gameId) return { mode: 'finishing', actions: [] };
    const actions = [this.offer({
      id: 'play',
      glyph: 'play',
      label: 'PLAY',
      enabled: true,
      send: false,
      subscript: null
    })];
    if (!moveAlreadyPlayed) {
      actions.push(this.offer({
        id: 'autobattle',
        glyph: 'autobattle',
        label: 'AUTOBATTLE',
        enabled: true,
        send: true,
        body: { type: 'autobattle' },
        subscript: null
      }));
      actions.push(this.offer({
        id: 'cancel',
        glyph: 'cancelAttack',
        label: 'BACK',
        enabled: true,
        send: true,
        body: { type: 'cancel_attack' },
        subscript: null
      }));
    }
    return { mode: 'open', actions };
  }
};

this.CampaignOffers = CampaignOffers;
