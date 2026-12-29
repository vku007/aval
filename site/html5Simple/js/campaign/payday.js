/**
 * End-turn payday for the campaign map. Classic global: CampaignPayday.
 * Reads paysThisTurn from the view. Does not infer payday from perTurn alone.
 */
const CampaignPayday = {
  MINE_ORDER: ['stones', 'scissors', 'papers', 'copper'],

  flyUps(campaign) {
    const tiles = (campaign && campaign.tiles) || [];
    const out = [];
    tiles.forEach((tile) => {
      if (!tile || tile.visibility !== 'owned' || tile.paysThisTurn !== true) return;
      const income = tile.income;
      const product = income && income.product;
      const amount = income && income.perTurn;
      if (!product || typeof amount !== 'number' || !(amount > 0)) return;
      out.push({ q: tile.q, r: tile.r, product: product, amount: amount });
    });
    return out;
  },

  produced(campaign) {
    const sums = { stones: 0, scissors: 0, papers: 0, copper: 0 };
    this.flyUps(campaign).forEach((row) => {
      if (Object.prototype.hasOwnProperty.call(sums, row.product)) {
        sums[row.product] += row.amount;
      }
    });
    return sums;
  },

  countOf(campaign, key) {
    const inventory = campaign && campaign.inventory;
    if (!inventory) return 0;
    if (key === 'gold' || key === 'silver' || key === 'copper') {
      const currencies = inventory.currencies || {};
      return typeof currencies[key] === 'number' ? currencies[key] : 0;
    }
    const items = inventory.items || {};
    return typeof items[key] === 'number' ? items[key] : 0;
  },

  collected(before, after) {
    const out = [];
    this.MINE_ORDER.forEach((key) => {
      const delta = this.countOf(after, key) - this.countOf(before, key);
      if (delta > 0) out.push({ key: key, count: delta });
    });
    return out;
  },

  lost(before, after) {
    const produced = this.produced(before);
    const items = {};
    ['stones', 'scissors', 'papers'].forEach((key) => {
      const landed = Math.max(0, this.countOf(after, key) - this.countOf(before, key));
      const drop = produced[key] - landed;
      if (drop > 0) items[key] = drop;
    });
    return Object.keys(items).length ? { items: items } : null;
  },

  receipt(before, after) {
    return {
      turns: after && typeof after.turns === 'number' ? after.turns : null,
      collected: this.collected(before, after),
      lost: this.lost(before, after)
    };
  }
};

this.CampaignPayday = CampaignPayday;
