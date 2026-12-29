import { describe, expect, it } from 'vitest';
import { Campaign } from './Campaign.js';
import { CampaignInventory } from './CampaignInventory.js';
import { INVENTORY_CAP_DEFAULTS } from './Tile.js';
import { CHAPTER_I } from './ChapterI.js';
import { campaignScore } from './CampaignScore.js';
import { toCampaignView } from './CampaignView.js';
import { ConflictError, ValidationError } from '../../shared/errors/index.js';

const NOW = 1_700_000_000_000;

describe('Campaign score', () => {
  const weights = CHAPTER_I.rules.scoreWeights;

  it('scores eight victories in sixteen turns at 1000', () => {
    expect(campaignScore({ turns: 16, victories: 8, silver: 0, copper: 0, weights }).total).toBe(1000);
  });

  it('matches the pace rows', () => {
    expect(campaignScore({ turns: 17, victories: 8, silver: 0, copper: 0, weights }).total).toBe(1000);
    expect(campaignScore({ turns: 15, victories: 8, silver: 0, copper: 0, weights }).total).toBe(1000);
    expect(campaignScore({ turns: 17, victories: 8, silver: 2, copper: 0, weights }).total).toBe(1050);
    expect(campaignScore({ turns: 16, victories: 8, silver: 5, copper: 10, weights }).total).toBe(1135);
    expect(campaignScore({ turns: 2, victories: 2, silver: 3, copper: 0, weights }).total).toBe(325);
    expect(campaignScore({ turns: 3, victories: 3, silver: 5, copper: 0, weights }).total).toBe(500);
    expect(campaignScore({ turns: 4, victories: 4, silver: 5, copper: 0, weights }).total).toBe(625);
    expect(campaignScore({ turns: 3, victories: 2, silver: 3, copper: 0, weights }).total).toBe(325);
    expect(campaignScore({ turns: 5, victories: 2, silver: 3, copper: 0, weights }).total).toBe(325);
  });

  it('floors a long camp at 0', () => {
    expect(campaignScore({ turns: 40, victories: 2, silver: 0, copper: 0, weights }).total).toBe(100);
  });

  it('keeps the ruleset 1 formula when the weights still name a per-turn cost', () => {
    const linear = { base: 200, perTurn: 50, perVictory: 20, perSilver: 20, perCopper: 1 };
    expect(campaignScore({ turns: 2, victories: 2, silver: 3, copper: 14, weights: linear }).total).toBe(214);
    expect(campaignScore({ turns: 3, victories: 3, silver: 5, copper: 18, weights: linear }).total).toBe(228);
    expect(campaignScore({ turns: 4, victories: 4, silver: 5, copper: 22, weights: linear }).total).toBe(202);
    expect(campaignScore({ turns: 3, victories: 2, silver: 3, copper: 16, weights: linear }).total).toBe(166);
  });
});

describe('Chapter I instance', () => {
  function fresh(): Campaign {
    return Campaign.start(CHAPTER_I, NOW, 'campaign-1');
  }

  it('UC-2 and UC-4: copies the fresh map into views', () => {
    const campaign = fresh();
    const view = toCampaignView(campaign);
    expect(view.turnNumber).toBe(0);
    expect(view.turns).toBe(1);
    expect(view.actionPoints).toBe(1);
    expect(view.inventory).toMatchObject({ currencies: { copper: 10, silver: 0, gold: 0 } });
    const tiles = view.tiles as Array<Record<string, unknown>>;
    expect(tiles).toHaveLength(19);
    expect(tiles.filter(tile => tile.visibility === 'hidden')).toHaveLength(15);
    const opening = tiles.find(tile => tile.q === 0 && tile.r === 1);
    expect(opening).toMatchObject({ visibility: 'seen', difficulty: 'normal', rounds: 'BO5', objective: false });
    expect(opening).not.toHaveProperty('income');
    expect(opening).not.toHaveProperty('mines');
    expect(opening).not.toHaveProperty('paysThisTurn');
    expect(opening).not.toHaveProperty('garrison');
    const start = tiles.find(tile => tile.q === 0 && tile.r === 2);
    expect(start).toMatchObject({
      visibility: 'owned',
      income: { product: 'copper', perTurn: 2 },
      paysThisTurn: true,
      mines: 1,
      maxMines: 3,
      dugThisTurn: false,
      searchedThisTurn: false,
      increasedThisTurn: false,
      searchAvailable: false
    });
    const citadel = tiles.find(tile => tile.q === 0 && tile.r === -2);
    expect(citadel).toEqual({ q: 0, r: -2, visibility: 'hidden' });
    const gate = tiles.find(tile => tile.q === 0 && tile.r === -1);
    expect(gate).toEqual({ q: 0, r: -1, visibility: 'hidden' });
    expect(view.rules).not.toHaveProperty('economyConsumesActionPoint');
    expect(view.rules).toMatchObject({
      battleEntry: 'fee',
      attackFee: { copper: 10 },
      maxStonePerTurn: 4,
      maxScissorsPerTurn: 4,
      maxPaperPerTurn: 4
    });
    expect(view.rules).not.toHaveProperty('battleKit');
    expect(view).not.toHaveProperty('npcAlgorithmId');
    expect((campaign.toJSON() as { rules: { economyConsumesActionPoint: boolean } }).rules.economyConsumesActionPoint).toBe(false);
    expect(campaign.toJSON()).not.toHaveProperty('npcAlgorithmId');
    expect(campaign.tiles.find(tile => tile.q === 0 && tile.r === 2)?.garrison).toBeNull();
    expect(campaign.tiles.find(tile => tile.q === 0 && tile.r === 1)?.garrison).toMatchObject({
      npcAlgorithmId: 'npc-greed-v1',
      known: false
    });
    expect(campaign.tiles.find(tile => tile.q === 0 && tile.r === 1)?.garrison?.inventory.items.stones).toBe(4);
    expect(campaign.tiles.find(tile => tile.q === 1 && tile.r === 0)?.garrison?.inventory.items.stones).toBe(10);
    expect(campaign.tiles.find(tile => tile.q === 0 && tile.r === -1)?.garrison?.inventory.items.stones).toBe(9);
    expect(campaign.tiles.find(tile => tile.q === 0 && tile.r === -2)?.garrison?.inventory.items).toMatchObject({
      stones: 9,
      scissors: 4,
      papers: 7,
      NA_effect_stone: 1
    });
  });

  it('publishes the default turn caps when a stored run omits them', () => {
    const raw = fresh().toJSON() as { rules: Record<string, unknown> };
    delete raw.rules.maxStonePerTurn;
    delete raw.rules.maxScissorsPerTurn;
    delete raw.rules.maxPaperPerTurn;
    expect(toCampaignView(Campaign.fromJSON(raw)).rules).toMatchObject({
      maxStonePerTurn: 9,
      maxScissorsPerTurn: 4,
      maxPaperPerTurn: 7
    });
  });

  it('keeps stored rules when the definition object is edited after start', () => {
    const definition = structuredClone(CHAPTER_I);
    const campaign = Campaign.start(definition, NOW, 'campaign-1');
    definition.rules.digCost = 99;
    definition.tiles[0].mines = 9;
    expect(campaign.rules.digCost).toBe(4);
    expect(campaign.tiles[0].mines).toBe(0);
  });

  it('marks paysThisTurn on the start hex, skips a capture until the next end turn, and skips a 0-mine hex', () => {
    const startView = (campaign: Campaign) =>
      (toCampaignView(campaign).tiles as Array<Record<string, unknown>>).find(tile => tile.q === 0 && tile.r === 2);
    const takenView = (campaign: Campaign) =>
      (toCampaignView(campaign).tiles as Array<Record<string, unknown>>).find(tile => tile.q === 0 && tile.r === 1);

    expect(startView(fresh())).toMatchObject({ visibility: 'owned', paysThisTurn: true });

    const taken = captureOpening(fresh());
    expect(startView(taken)).toMatchObject({ visibility: 'owned', paysThisTurn: true });
    expect(takenView(taken)).toMatchObject({
      visibility: 'owned',
      income: { product: 'stones', perTurn: 1 },
      paysThisTurn: false
    });

    const paid = taken.endTurn(NOW + 1);
    expect(takenView(paid)).toMatchObject({ visibility: 'owned', paysThisTurn: true });

    const raw = fresh().toJSON() as { tiles: Array<{ q: number; r: number; mines: number }> };
    const start = raw.tiles.find(tile => tile.q === 0 && tile.r === 2);
    if (start) start.mines = 0;
    expect(startView(Campaign.fromJSON(raw))).toMatchObject({
      visibility: 'owned',
      income: { product: 'copper', perTurn: 0 },
      paysThisTurn: false
    });
  });

  it('UC-9: the first payday is 2 copper, and an unspent point is allowed', () => {
    const paid = fresh().endTurn(NOW + 1);
    expect(paid.turnNumber).toBe(1);
    expect(paid.turns).toBe(2);
    expect(paid.actionPoints).toBe(1);
    expect(paid.inventory.currencies.copper).toBe(12);
    expect(paid.log[0]).toMatchObject({ type: 'income', summary: '2 copper', turn: 2 });
  });

  it('UC-14: illegal attacks change nothing', () => {
    const campaign = fresh();
    const before = campaign.toJSON();
    const reject = (run: () => void) => {
      expect(run).toThrow(ValidationError);
      expect(campaign.toJSON()).toEqual(before);
    };
    reject(() => campaign.beginAttack(0, 0, undefined, 'a', 1, NOW));
    reject(() => campaign.beginAttack(2, 2, undefined, 'a', 1, NOW));
    reject(() => campaign.beginAttack(0, -2, undefined, 'a', 1, NOW));
    reject(() => campaign.beginAttack(3, 0, undefined, 'a', 1, NOW));
    reject(() => campaign.beginAttack(0, -1, { q: 1, r: 0 }, 'a', 1, NOW));
    const broke = campaign.beginAttack(0, 1, { q: 0, r: 2 }, 'a', 1, NOW);
    expect(() => broke.beginAttack(1, 0, undefined, 'b', 2, NOW)).toThrow(ConflictError);
    const poor = Campaign.fromJSON({
      ...campaign.toJSON(),
      inventory: {
        items: { ...campaign.inventory.items },
        currencies: { ...campaign.inventory.toJSON().currencies, copper: 9 }
      }
    });
    expect(() => poor.beginAttack(0, 1, { q: 0, r: 2 }, 'a', 1, NOW)).toThrow(/copper/);
    expect(poor.blockedReasons()).toContain('cannot_afford_battle');
    const lost = broke.attachGame('game-1', NOW).applyBattle({
      attackId: 'a',
      gameId: 'game-1',
      kind: 'loss',
      leftovers: { items: { ...stake(broke) }, currencies: {} },
      playerRoundWins: 0,
      npcRoundWins: 3
    }, NOW).campaign;
    expect(() => lost.beginAttack(0, 1, { q: 0, r: 2 }, 'b', 2, NOW)).toThrow(/No action point/);
  });

  it('UC-10: dig, upgrade, search, and the next income', () => {
    const dug = fresh().dig(0, 2, NOW);
    expect(dug.inventory.currencies.copper).toBe(10);
    expect(dug.tiles.find(tile => tile.q === 0 && tile.r === 2)?.dugThisTurn).toBe(true);
    expect(() => dug.dig(0, 2, NOW)).toThrow(ValidationError);
    expect(() => dug.search(0, 2, NOW)).toThrow(/no stash/);

    const upgraded = dug.increaseMines(0, 2, NOW);
    expect(upgraded.tiles.find(tile => tile.q === 0 && tile.r === 2)?.mines).toBe(2);
    expect(upgraded.inventory.currencies.copper).toBe(4);
    const paid = upgraded.endTurn(NOW);
    expect(paid.inventory.currencies.copper).toBe(8);

    const opened = captureOpening(fresh());
    const afterCapture = opened.endTurn(NOW);
    expect(afterCapture.inventory.items.stones).toBe(opened.inventory.items.stones);
    expect(afterCapture.inventory.currencies.copper).toBe(opened.inventory.currencies.copper + 2);
    const tileDug = afterCapture.dig(0, 1, NOW);
    expect(tileDug.inventory.items.stones).toBe(afterCapture.inventory.items.stones + 2);
    expect(tileDug.inventory.currencies.copper).toBe(afterCapture.inventory.currencies.copper - 4);
    const next = tileDug.endTurn(NOW);
    expect(next.inventory.items.stones).toBe(tileDug.inventory.items.stones + 1);

    const south = opened.endTurn(NOW).endTurn(NOW);
    const searched = south.search(0, 1, NOW);
    expect(searched.found).toEqual({ items: { scissors: 4 }, currencies: { silver: 2, copper: 6 } });
    expect(searched.campaign.inventory.currencies.silver).toBe(south.inventory.currencies.silver + 2);
    expect(toCampaignView(searched.campaign).tiles).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ q: 0, r: 1, searchAvailable: false, searchedThisTurn: true })
      ])
    );
  });

  it('searches stashes in template order and rejects a second search the same turn', () => {
    const raw = fresh().toJSON() as { tiles: Array<{ q: number; r: number; owner: string; revealed: boolean; stashes: unknown[] }> };
    const south = raw.tiles.find(tile => tile.q === 0 && tile.r === 1);
    if (!south) {
      throw new Error('south tile missing');
    }
    south.owner = 'player';
    south.revealed = true;
    south.stashes.push({ id: 'second', items: { stones: 1 }, currencies: {}, found: false });
    const campaign = Campaign.fromJSON(raw);
    const first = campaign.search(0, 1, NOW);
    expect(first.found.currencies.silver).toBe(2);
    expect(() => first.campaign.search(0, 1, NOW)).toThrow(ValidationError);
    const later = first.campaign.endTurn(NOW).search(0, 1, NOW);
    expect(later.found.items.stones).toBe(1);
  });

  it('UC-10b: buy spends copper for the whole order', () => {
    const bought = fresh().buy('stones', 2, NOW);
    expect(bought.inventory.items.stones).toBe(8);
    expect(bought.inventory.currencies.copper).toBe(4);
    expect(() => fresh().buy('NT_effect', 1, NOW)).toThrow(ValidationError);
    expect(() => fresh().buy('stones', 6, NOW)).toThrow(ValidationError);
    expect(() => fresh().buy('silver', 1, NOW)).toThrow(ValidationError);
    expect(() => fresh().buy('gold', 1, NOW)).toThrow(ValidationError);
    const open = fresh().beginAttack(0, 1, { q: 0, r: 2 }, 'attack-1', 1, NOW);
    expect(() => open.buy('stones', 1, NOW)).toThrow(ConflictError);
  });

  it('buys a cart in one branch and spends one economy point', () => {
    const lines = [
      { item: 'stones', amount: 2 },
      { item: 'papers', amount: 1 }
    ];
    const campaign = fresh();
    const before = JSON.stringify(campaign.toJSON());
    const bought = campaign.buyCart(lines, NOW);
    expect(JSON.stringify(campaign.toJSON())).toBe(before);
    expect(bought.inventory.currencies.copper).toBe(1);
    expect(bought.inventory.items.stones).toBe(8);
    expect(bought.inventory.items.papers).toBe(1);
    expect(bought.log.map(row => ({ type: row.type, summary: row.summary }))).toEqual([
      { type: 'purchase', summary: '2 stones' },
      { type: 'purchase', summary: '1 papers' }
    ]);
    expect(bought.actionPoints).toBe(campaign.actionPoints);

    const raw = fresh().toJSON() as { rules: { economyConsumesActionPoint: boolean }; actionPoints: number };
    raw.rules.economyConsumesActionPoint = true;
    raw.actionPoints = 1;
    const spent = Campaign.fromJSON(raw).buyCart(lines, NOW);
    expect(spent.actionPoints).toBe(0);
    expect(spent.inventory.currencies.copper).toBe(1);
    expect(spent.inventory.items.stones).toBe(8);
    expect(spent.inventory.items.papers).toBe(1);

    raw.actionPoints = 0;
    const empty = Campaign.fromJSON(raw);
    const emptyBefore = JSON.stringify(empty.toJSON());
    expect(() => empty.buyCart(lines, NOW)).toThrow(/No action point/);
    expect(JSON.stringify(empty.toJSON())).toBe(emptyBefore);
  });

  it('refuses a cart whose second line overdraws copper', () => {
    const campaign = fresh();
    const before = JSON.stringify(campaign.toJSON());
    expect(() => campaign.buyCart([
      { item: 'stones', amount: 2 },
      { item: 'papers', amount: 2 }
    ], NOW)).toThrow(/Not enough copper/);
    expect(JSON.stringify(campaign.toJSON())).toBe(before);
  });

  it('refuses a cart that lists an item twice', () => {
    const campaign = fresh();
    const before = JSON.stringify(campaign.toJSON());
    expect(() => campaign.buyCart([
      { item: 'stones', amount: 1 },
      { item: 'stones', amount: 1 }
    ], NOW)).toThrow(/Duplicate item 'stones'/);
    expect(JSON.stringify(campaign.toJSON())).toBe(before);
  });

  it('refuses a cart when the second line does not fit', () => {
    const raw = fresh().toJSON() as { inventory: { items: { papers: number } } };
    raw.inventory.items.papers = 24;
    const campaign = Campaign.fromJSON(raw);
    const before = JSON.stringify(campaign.toJSON());
    expect(() => campaign.buyCart([
      { item: 'stones', amount: 2 },
      { item: 'papers', amount: 1 }
    ], NOW)).toThrow(/Not enough room for papers/);
    expect(JSON.stringify(campaign.toJSON())).toBe(before);
    expect(campaign.inventory.items.stones).toBe(6);
    expect(campaign.inventory.items.papers).toBe(24);
    expect(campaign.inventory.currencies.copper).toBe(10);
  });

  it('spends an action point on the economy only when the stored flag says so', () => {
    const raw = fresh().toJSON() as { rules: { economyConsumesActionPoint: boolean }; actionPoints: number };
    raw.rules.economyConsumesActionPoint = true;
    raw.actionPoints = 0;
    const empty = Campaign.fromJSON(raw);
    expect(() => empty.dig(0, 2, NOW)).toThrow(/No action point/);
    raw.actionPoints = 1;
    const spent = Campaign.fromJSON(raw).dig(0, 2, NOW);
    expect(spent.actionPoints).toBe(0);
  });

  it('UC-6, UC-7, UC-8, and a second delivery: resolution is idempotent', () => {
    const opened = fresh().beginAttack(0, 1, { q: 0, r: 2 }, 'attack-1', 7, NOW).attachGame('game-1', NOW);
    const won = opened.applyBattle(facts('win', opened), NOW + 1);
    expect(won.outcome?.captured).toBe(true);
    expect(won.outcome?.result).toBe('victory');
    expect(won.campaign.activeBattle).toBeNull();
    expect(won.campaign.tiles.find(tile => tile.q === 0 && tile.r === 1)?.owner).toBe('player');
    expect(won.campaign.tiles.find(tile => tile.q === 0 && tile.r === 1)?.garrison).toBeNull();
    expect(won.outcome).not.toHaveProperty('garrison');
    expect(won.campaign.tiles.find(tile => tile.q === 1 && tile.r === 0)?.revealed).toBe(true);
    expect(won.campaign.tiles.find(tile => tile.q === 0 && tile.r === 0)?.revealed).toBe(true);
    expect(won.campaign.tiles.find(tile => tile.q === -1 && tile.r === 1)?.revealed).toBe(true);
    expect(won.campaign.tiles.find(tile => tile.q === 0 && tile.r === -2)?.revealed).toBe(false);
    expect(won.campaign.actionPoints).toBe(0);
    const npcWouldHaveAdded = 4;
    expect(won.campaign.inventory.items.stones).toBe(6 + 2);
    expect(won.campaign.inventory.items.stones).not.toBe(6 + 2 + npcWouldHaveAdded);
    expect(won.campaign.inventory.currencies.copper).toBe(2);
    expect(won.campaign.lastBattleOutcome).toEqual(won.outcome);
    const stored = Campaign.fromJSON(won.campaign.toJSON());
    expect(stored.lastBattleOutcome?.result).toBe('victory');
    expect(stored.lastBattleOutcome?.reward?.items.stones).toBe(2);
    expect(won.campaign.endTurn(NOW + 2).lastBattleOutcome).toBeNull();
    const again = won.campaign.applyBattle(facts('win', opened), NOW + 2);
    expect(again.outcome).toBeNull();
    expect(again.campaign.inventory.items.stones).toBe(won.campaign.inventory.items.stones);

    const lost = opened.applyBattle(facts('loss', opened), NOW + 1);
    expect(lost.outcome?.result).toBe('defeat');
    expect(lost.outcome?.captured).toBe(false);
    expect(lost.campaign.tiles.find(tile => tile.q === 0 && tile.r === 1)?.owner).toBe('neutral');
    expect(lost.campaign.tiles.find(tile => tile.q === 0 && tile.r === 1)?.garrison?.known).toBe(true);
    expect(lost.campaign.tiles.find(tile => tile.q === 0 && tile.r === 1)?.garrison?.inventory.items.stones).toBe(4);
    expect(lost.outcome?.garrison?.inventory.items.stones).toBe(4);
    expect(lost.outcome?.garrison).not.toHaveProperty('known');
    const lostFight = (toCampaignView(lost.campaign).tiles as Array<Record<string, unknown>>)
      .find(tile => tile.q === 0 && tile.r === 1);
    expect(lostFight?.garrison).toMatchObject({ npcAlgorithmId: 'npc-greed-v1' });
    expect(lostFight?.garrison).not.toHaveProperty('known');
    expect(lost.campaign.inventory.items.stones).toBe(6);
    expect(lost.campaign.inventory.currencies.copper).toBe(0);
    expect(lost.campaign.actionPoints).toBe(0);
    expect(lost.campaign.lastBattleOutcome?.result).toBe('defeat');
    expect(lost.campaign.lastBattleOutcome?.reward).toBeNull();
    let funded = lost.campaign;
    for (let turn = 0; turn < 5; turn += 1) funded = funded.endTurn(NOW + 2 + turn);
    const worn = funded.beginAttack(0, 1, { q: 0, r: 2 }, 'b', 2, NOW + 8);
    expect(worn.tiles.find(tile => tile.q === 0 && tile.r === 1)?.garrison?.inventory.items.stones).toBe(4);
    const emptied = worn.attachGame('game-2', NOW + 3).applyBattle({
      attackId: 'b',
      gameId: 'game-2',
      kind: 'loss',
      leftovers: { items: { ...stake(worn) }, currencies: {} },
      npcLeftovers: { items: {}, currencies: {} },
      playerRoundWins: 0,
      npcRoundWins: 3
    }, NOW + 4);
    expect(emptied.campaign.tiles.find(tile => tile.q === 0 && tile.r === 1)?.garrison?.inventory.items.stones).toBe(0);
    expect(emptied.outcome?.garrison?.npcAlgorithmId).toBe('npc-greed-v1');

    const broken = opened.applyBattle({ ...facts('broken', opened), leftovers: { items: { stones: 1 }, currencies: {} } }, NOW + 1);
    expect(broken.campaign.inventory.items.stones).toBe(6);
    expect(broken.campaign.inventory.currencies.copper).toBe(10);
    expect(broken.campaign.actionPoints).toBe(1);
    expect(broken.campaign.activeBattle).toBeNull();
    expect(broken.campaign.lastBattleOutcome).toBeNull();
    expect(Campaign.fromJSON(fresh().toJSON()).lastBattleOutcome).toBeNull();
    expect(broken.campaign.tiles.find(tile => tile.q === 0 && tile.r === 1)?.garrison?.known).toBe(false);
    expect(broken.campaign.tiles.find(tile => tile.q === 0 && tile.r === 1)?.garrison?.inventory.items.stones).toBe(4);
    const hiddenFight = (toCampaignView(broken.campaign).tiles as Array<Record<string, unknown>>)
      .find(tile => tile.q === 0 && tile.r === 1);
    expect(hiddenFight).not.toHaveProperty('garrison');
  });

  it('loads a defender kit as a hidden garrison', () => {
    const raw = fresh().toJSON() as {
      npcAlgorithmId?: string;
      tiles: Array<Record<string, unknown> & { owner?: string; garrison?: { inventory: { items: Record<string, number> } } | null }>;
    };
    raw.npcAlgorithmId = 'npc-v1';
    raw.tiles = raw.tiles.map(tile => {
      if (tile.owner === 'player') {
        const { garrison: _garrison, ...rest } = tile;
        return { ...rest, defenderKit: {} };
      }
      const kit = tile.garrison?.inventory.items ?? {};
      const { garrison: _garrison, ...rest } = tile;
      return { ...rest, defenderKit: kit };
    });
    const loaded = Campaign.fromJSON(raw);
    const gate = loaded.tiles.find(tile => tile.q === 0 && tile.r === -1);
    expect(gate?.garrison?.npcAlgorithmId).toBe('npc-v1');
    expect(gate?.garrison?.known).toBe(false);
    expect(gate?.garrison?.inventory.items.stones).toBe(9);
    expect(loaded.tiles.find(tile => tile.q === 0 && tile.r === 2)?.garrison).toBeNull();
    expect(loaded.toJSON()).not.toHaveProperty('npcAlgorithmId');
    const storedGate = (loaded.toJSON() as { tiles: Array<Record<string, unknown>> }).tiles
      .find(tile => tile.q === 0 && tile.r === -1);
    expect(storedGate).not.toHaveProperty('defenderKit');
    expect(storedGate?.garrison).toMatchObject({ npcAlgorithmId: 'npc-v1', known: false });
  });

  it('UC-11 and UC-12: victory freezes a score, leave does not', () => {
    const won = takeCitadel(fresh());
    expect(won.status).toBe('finished');
    expect(won.finishReason).toBe('victory');
    expect(won.score?.total).toBeGreaterThan(0);
    expect(won.lastBattleOutcome?.result).toBe('victory');
    expect(won.lastBattleOutcome?.q).toBe(0);
    expect(won.lastBattleOutcome?.r).toBe(-2);
    expect(() => won.endTurn(NOW)).toThrow(ConflictError);
    expect(() => won.beginAttack(1, 0, undefined, 'later', 1, NOW)).toThrow(ConflictError);
    const retry = won.applyBattle({
      attackId: 'citadel',
      gameId: 'game-citadel',
      kind: 'win',
      leftovers: { items: {}, currencies: {} },
      playerRoundWins: 4,
      npcRoundWins: 0
    }, NOW);
    expect(retry.campaign.score).toEqual(won.score);

    const left = fresh().leave(NOW);
    expect(left.finishReason).toBe('abandoned');
    expect(left.score).toBeUndefined();
    expect(left.toJSON()).not.toHaveProperty('score');
    expect(() => left.leave(NOW)).toThrow(ConflictError);
  });

  it('supersede abandons a started run and drops an open battle', () => {
    const replaced = fresh().supersede(NOW);
    expect(replaced.status).toBe('finished');
    expect(replaced.finishReason).toBe('abandoned');
    expect(replaced.score).toBeUndefined();
    expect(replaced.activeBattle).toBeNull();

    const raw = fresh().toJSON() as Record<string, unknown>;
    raw.activeBattle = {
      attackId: 'attack-1',
      battleSeed: 1,
      gameId: 'game-1',
      q: 0,
      r: -1,
      resolved: false
    };
    const open = Campaign.fromJSON(raw);
    expect(open.activeBattle?.gameId).toBe('game-1');
    const dropped = open.supersede(NOW);
    expect(dropped.status).toBe('finished');
    expect(dropped.finishReason).toBe('abandoned');
    expect(dropped.activeBattle).toBeNull();
    expect(dropped.score).toBeUndefined();
    expect(() => dropped.supersede(NOW)).toThrow(ConflictError);
  });

  it('refunds an attack that never received a game id', () => {
    const debited = fresh().beginAttack(0, 1, { q: 0, r: 2 }, 'attack-1', 1, NOW);
    expect(debited.inventory.items.stones).toBe(0);
    expect(debited.inventory.items.scissors).toBe(0);
    expect(debited.inventory.items.NT_effect).toBe(0);
    expect(debited.inventory.currencies.copper).toBe(0);
    expect(debited.inventory.currencies.gold).toBe(0);
    expect(debited.activeBattle?.committedItems).toEqual({
      stones: 6,
      NA_effect_stone: 1
    });
    expect(debited.activeBattle?.feeCopper).toBe(10);
    expect(debited.activeBattle).not.toHaveProperty('wager');
    expect(debited.actionPoints).toBe(0);
    const refunded = debited.refundOpenAttack(NOW + 1);
    expect(refunded.inventory.items.stones).toBe(6);
    expect(refunded.inventory.items.NA_effect_stone).toBe(1);
    expect(refunded.inventory.currencies.copper).toBe(10);
    expect(refunded.actionPoints).toBe(1);
    expect(refunded.activeBattle).toBeNull();
    expect(refunded.log.at(-1)?.type).toBe('battle_refunded');
  });

  it('rejects an attack on a hidden neighbor and ignores it as a target', () => {
    const raw = fresh().toJSON() as { tiles: Array<{ q: number; r: number; revealed: boolean }> };
    const opening = raw.tiles.find(tile => tile.q === 0 && tile.r === 1);
    if (!opening) {
      throw new Error('opening tile missing');
    }
    opening.revealed = false;
    const hidden = Campaign.fromJSON(raw);
    expect(() => hidden.beginAttack(0, 1, { q: 0, r: 2 }, 'a', 1, NOW)).toThrow(/hidden/);
    expect(hidden.blockedReasons()).toContain('no_attack_target');
    expect(hidden.inventory.items.stones).toBe(6);
  });

  it('does not grant a battle again when the instance is already finished', () => {
    const won = takeCitadel(fresh());
    const raw = won.toJSON() as {
      activeBattle: unknown;
      inventory: { items: { stones: number } };
    };
    raw.activeBattle = {
      attackId: 'other',
      battleSeed: 1,
      gameId: 'game-x',
      q: 1,
      r: 0,
      wager: { stones: 8 },
      resolved: false
    };
    const stuck = Campaign.fromJSON(raw);
    const again = stuck.applyBattle({
      attackId: 'other',
      gameId: 'game-x',
      kind: 'win',
      leftovers: { items: { stones: 50 }, currencies: { silver: 9 } },
      playerRoundWins: 4,
      npcRoundWins: 0
    }, NOW);
    expect(again.outcome).toBeNull();
    expect(again.campaign.activeBattle).toBeNull();
    expect(again.campaign.score).toEqual(won.score);
    expect(again.campaign.inventory.items.stones).toBe(stuck.inventory.items.stones);
  });

  it('rejects end turn, dig, and leave while a battle is open', () => {
    const open = fresh().beginAttack(0, 1, { q: 0, r: 2 }, 'attack-1', 1, NOW);
    expect(() => open.endTurn(NOW)).toThrow(ConflictError);
    expect(() => open.dig(0, 0, NOW)).toThrow(ConflictError);
    expect(() => open.leave(NOW)).toThrow(ConflictError);
    expect(() => open.finishExternal(NOW)).toThrow(ConflictError);
    expect(open.inventory.currencies.copper).toBe(0);
    expect(open.inventory.items.stones).toBe(0);
  });

  it('keeps a kit debit when stored rules have no battle entry', () => {
    const raw = fresh().toJSON() as {
      rules: { battleEntry?: string; attackFee?: number; battleKit?: Record<string, number> };
    };
    delete raw.rules.battleEntry;
    delete raw.rules.attackFee;
    raw.rules.battleKit = { stones: 4, NA_effect_stone: 1 };
    const campaign = Campaign.fromJSON(raw);
    expect(toCampaignView(campaign).rules).toMatchObject({ battleEntry: 'wager' });
    expect(toCampaignView(campaign).rules).not.toHaveProperty('attackFee');
    const short = Campaign.fromJSON({
      ...raw,
      inventory: {
        items: { ...campaign.inventory.items, stones: 3 },
        currencies: campaign.inventory.toJSON().currencies
      }
    });
    expect(() => short.beginAttack(0, 1, { q: 0, r: 2 }, 'a', 1, NOW)).toThrow(/battle kit/);
    expect(short.blockedReasons()).toContain('cannot_afford_battle');
    const opened = campaign.beginAttack(0, 1, { q: 0, r: 2 }, 'a', 1, NOW);
    expect(opened.inventory.items.stones).toBe(2);
    expect(opened.inventory.items.NA_effect_stone).toBe(0);
    expect(opened.inventory.currencies.copper).toBe(10);
    expect(opened.activeBattle?.wager).toMatchObject({ stones: 4, NA_effect_stone: 1 });
    expect(opened.activeBattle?.committedItems).toBeUndefined();
    expect(opened.activeBattle?.feeCopper).toBeUndefined();
  });

  it('rejects an attack with no action point while the fee can be paid', () => {
    const raw = fresh().toJSON() as { actionPoints: number };
    raw.actionPoints = 0;
    const spent = Campaign.fromJSON(raw);
    expect(() => spent.beginAttack(0, 1, { q: 0, r: 2 }, 'a', 1, NOW)).toThrow(/No action point/);
    expect(spent.inventory.currencies.copper).toBe(10);
    expect(spent.inventory.items.stones).toBe(6);
  });
});

describe('Unavailable tile', () => {
  it('refuses the attack, reveals the wall as blocked, and does not attack from it', () => {
    const campaign = Campaign.start(CHAPTER_I, NOW, 'campaign-wall');
    const before = toCampaignView(campaign).tiles as Array<Record<string, unknown>>;
    expect(before.find(tile => tile.q === 1 && tile.r === 1)).toEqual({
      q: 1,
      r: 1,
      visibility: 'blocked'
    });
    expect(() => campaign.beginAttack(1, 1, undefined, 'a', 1, NOW)).toThrow(/blocked/);
    expect(campaign.actionPoints).toBe(1);

    const taken = captureOpening(campaign).endTurn(NOW);
    const wall = taken.tiles.find(tile => tile.q === 1 && tile.r === 1);
    expect(wall).toMatchObject({ enabled: false, owner: null, revealed: true });
    const after = toCampaignView(taken).tiles as Array<Record<string, unknown>>;
    expect(after.find(tile => tile.q === 1 && tile.r === 1)).toEqual({
      q: 1,
      r: 1,
      visibility: 'blocked'
    });
    expect(after.find(tile => tile.q === 2 && tile.r === 0)).toEqual({
      q: 2,
      r: 0,
      visibility: 'hidden'
    });
    expect(() => taken.beginAttack(1, 1, undefined, 'b', 2, NOW)).toThrow(/blocked/);
    expect(() => taken.beginAttack(1, 0, { q: 1, r: 1 }, 'c', 3, NOW)).toThrow(/owned neighbor/);
  });
});

function stake(opened: Campaign): Record<string, number> {
  const battle = opened.activeBattle;
  return { ...(battle?.committedItems ?? battle?.wager ?? {}) };
}

function facts(kind: 'win' | 'loss' | 'broken', opened: Campaign) {
  return {
    attackId: 'attack-1',
    gameId: 'game-1',
    kind,
    leftovers: { items: { ...stake(opened) }, currencies: { gold: 0, silver: 0, copper: 0 } },
    npcLeftovers: { items: { stones: 4 }, currencies: {} },
    playerRoundWins: kind === 'win' ? 3 : 1,
    npcRoundWins: kind === 'win' ? 1 : 3
  };
}

function captureOpening(campaign: Campaign): Campaign {
  const opened = campaign.beginAttack(0, 1, { q: 0, r: 2 }, 'attack-1', 1, NOW).attachGame('game-1', NOW);
  return opened.applyBattle(facts('win', opened), NOW).campaign;
}

function ready(campaign: Campaign): Campaign {
  let next = campaign;
  for (let guard = 0; guard < 30 && (next.actionPoints < 1 || next.inventory.currencies.copper < 10); guard += 1) {
    next = next.endTurn(NOW);
  }
  return next;
}

function winAt(campaign: Campaign, q: number, r: number, from: { q: number; r: number }, id: string): Campaign {
  const prepared = ready(campaign);
  const gameId = id === 'citadel' ? 'game-citadel' : id;
  const opened = prepared.beginAttack(q, r, from, id, 1, NOW).attachGame(gameId, NOW);
  return opened.applyBattle({
    attackId: id,
    gameId,
    kind: 'win',
    leftovers: { items: { ...stake(opened) }, currencies: {} },
    playerRoundWins: 3,
    npcRoundWins: 0
  }, NOW).campaign;
}

describe('Inventory caps', () => {
  const defaults = { ...INVENTORY_CAP_DEFAULTS };

  function fresh(): Campaign {
    return Campaign.start(CHAPTER_I, NOW, 'campaign-1');
  }

  function tuned(patch: (raw: any) => void): Campaign {
    const raw = fresh().toJSON() as any;
    raw.inventory.currencies = { ...raw.inventory.currencies, copper: 40, silver: 0, gold: 0 };
    patch(raw);
    return Campaign.fromJSON(raw);
  }

  function own(raw: any, q: number, r: number, fields: Record<string, unknown>) {
    const tile = raw.tiles.find((item: { q: number; r: number }) => item.q === q && item.r === r);
    if (!tile) {
      throw new Error(`missing ${q},${r}`);
    }
    Object.assign(tile, fields, {
      owner: 'player',
      enabled: true,
      revealed: true,
      garrison: null,
      dugThisTurn: false,
      searchedThisTurn: false,
      acquiredTurn: null
    });
    return tile;
  }

  it('clamps a new credit and lets an uncapped add pass the cap', () => {
    const purse = CampaignInventory.fromPartial({ stones: 22 }, { copper: 3, silver: 1, gold: 0 });
    const credited = purse.addStackCapped({ stones: 5 }, { silver: 2 }, defaults);
    expect(credited.kept).toEqual({ stones: 2 });
    expect(credited.lost).toEqual({ stones: 3 });
    expect(credited.inventory.items.stones).toBe(24);
    expect(credited.inventory.currencies.silver).toBe(3);
    expect(credited.inventory.currencies.copper).toBe(3);

    const over = CampaignInventory.fromPartial({ stones: 30 }, {});
    const none = over.creditItemsCapped({ stones: 5 }, defaults);
    expect(none.kept).toEqual({});
    expect(none.lost).toEqual({ stones: 5 });
    expect(none.inventory.items.stones).toBe(30);
    expect(over.addStack({ stones: 1 }, {}).items.stones).toBe(31);
  });

  it('refuses a buy that does not fit and keeps one that does', () => {
    const campaign = tuned(raw => {
      raw.inventory.items.stones = 22;
      raw.actionPoints = 1;
    });
    expect(() => campaign.buy('stones', 3, NOW)).toThrow(/Not enough room for stones/);
    expect(campaign.inventory.items.stones).toBe(22);
    expect(campaign.inventory.currencies.copper).toBe(40);
    expect(campaign.actionPoints).toBe(1);
    const bought = campaign.buy('stones', 2, NOW);
    expect(bought.inventory.items.stones).toBe(24);
    expect(bought.inventory.currencies.copper).toBe(34);
  });

  it('refuses a gesture dig that does not fit and still digs copper on a full stone purse', () => {
    const tight = tuned(raw => {
      raw.inventory.items.stones = 23;
      own(raw, 0, -1, { product: 'stones', mines: 1, maxMines: 3 });
    });
    expect(() => tight.dig(0, -1, NOW)).toThrow(/Inventory full/);
    expect(tight.inventory.items.stones).toBe(23);
    expect(tight.inventory.currencies.copper).toBe(40);

    const room = tuned(raw => {
      raw.inventory.items.stones = 22;
      own(raw, 0, -1, { product: 'stones', mines: 1, maxMines: 3 });
    });
    const dug = room.dig(0, -1, NOW);
    expect(dug.inventory.items.stones).toBe(24);
    expect(dug.inventory.currencies.copper).toBe(36);

    const copper = tuned(raw => {
      raw.inventory.items.stones = 24;
      own(raw, 0, 0, { product: 'copper', mines: 1, maxMines: 3 });
    });
    const mined = copper.dig(0, 0, NOW);
    expect(mined.inventory.items.stones).toBe(24);
    expect(mined.inventory.currencies.copper).toBe(40);
  });

  it('drops income that does not fit and still ends the turn', () => {
    const campaign = tuned(raw => {
      raw.tiles.forEach((tile: { mines: number }) => {
        tile.mines = 0;
      });
      raw.inventory.items.stones = 22;
      own(raw, 0, -1, { product: 'stones', mines: 5, maxMines: 5 });
    });
    const paid = campaign.endTurn(NOW);
    expect(paid.inventory.items.stones).toBe(24);
    expect(paid.turnNumber).toBe(campaign.turnNumber + 1);
    expect(paid.log.at(-1)?.summary).toBe('5 stones (3 lost)');
  });

  it('keeps a search find that fits and reports the rest as lost', () => {
    const campaign = tuned(raw => {
      raw.inventory.items.scissors = 23;
      own(raw, 0, 1, {
        product: 'stones',
        mines: 0,
        stashes: [{
          id: 'pile',
          items: { scissors: 4 },
          currencies: { silver: 2, copper: 6 },
          found: false
        }]
      });
    });
    const searched = campaign.search(0, 1, NOW);
    expect(searched.found).toEqual({ items: { scissors: 4 }, currencies: { silver: 2, copper: 6 } });
    expect(searched.lost).toEqual({ items: { scissors: 3 } });
    expect(searched.campaign.inventory.items.scissors).toBe(24);
    expect(searched.campaign.inventory.currencies.silver).toBe(2);
    expect(searched.campaign.inventory.currencies.copper).toBe(40);
    expect(searched.campaign.tiles.find(tile => tile.q === 0 && tile.r === 1)?.stashes[0]?.found).toBe(true);
  });

  it('returns leftovers past the cap, drops a reward that does not fit, and refunds a broken stake', () => {
    const won = tuned(raw => {
      raw.inventory.items.stones = 24;
      const gate = raw.tiles.find((tile: { q: number; r: number }) => tile.q === 0 && tile.r === -1);
      gate.victoryReward = { items: { stones: 4 }, currencies: {} };
      gate.objective = false;
      gate.enabled = true;
      raw.activeBattle = {
        attackId: 'a',
        battleSeed: 1,
        gameId: 'game-1',
        q: 0,
        r: -1,
        resolved: false,
        committedItems: { stones: 6 },
        feeCopper: 10
      };
    }).applyBattle({
      attackId: 'a',
      gameId: 'game-1',
      kind: 'win',
      leftovers: { items: { stones: 6 }, currencies: {} },
      playerRoundWins: 3,
      npcRoundWins: 0
    }, NOW);
    expect(won.campaign.inventory.items.stones).toBe(30);
    expect(won.campaign.tiles.find(tile => tile.q === 0 && tile.r === -1)?.owner).toBe('player');
    expect(won.outcome?.reward).toEqual({ items: {}, currencies: {} });
    expect(won.outcome?.lost).toEqual({ items: { stones: 4 } });

    const lost = tuned(raw => {
      raw.inventory.items.stones = 24;
      raw.activeBattle = {
        attackId: 'a',
        battleSeed: 1,
        gameId: 'game-1',
        q: 0,
        r: -1,
        resolved: false,
        committedItems: { stones: 6 },
        feeCopper: 10
      };
    }).applyBattle({
      attackId: 'a',
      gameId: 'game-1',
      kind: 'loss',
      leftovers: { items: { stones: 6 }, currencies: {} },
      playerRoundWins: 0,
      npcRoundWins: 3
    }, NOW);
    expect(lost.campaign.inventory.items.stones).toBe(30);
    expect(lost.outcome?.reward).toBeNull();
    expect(lost.outcome).not.toHaveProperty('lost');

    const broken = tuned(raw => {
      raw.inventory.items.stones = 0;
      raw.inventory.currencies.copper = 0;
      raw.activeBattle = {
        attackId: 'a',
        battleSeed: 1,
        gameId: 'game-1',
        q: 0,
        r: -1,
        resolved: false,
        committedItems: { stones: 30 },
        feeCopper: 10
      };
    }).applyBattle({
      attackId: 'a',
      gameId: 'game-1',
      kind: 'broken',
      leftovers: { items: {}, currencies: {} },
      playerRoundWins: 0,
      npcRoundWins: 0
    }, NOW);
    expect(broken.campaign.inventory.items.stones).toBe(30);
  });

  it('publishes the seven caps, including on a run that omitted them', () => {
    expect((toCampaignView(fresh()).rules as { inventoryCaps: typeof defaults }).inventoryCaps).toEqual(defaults);
    const raw = fresh().toJSON() as { rules: { inventoryCaps?: unknown } };
    delete raw.rules.inventoryCaps;
    expect((toCampaignView(Campaign.fromJSON(raw)).rules as { inventoryCaps: typeof defaults }).inventoryCaps).toEqual(defaults);
  });
});

describe('campaign origin and finish notice', () => {
  const notice = {
    coins: { gold: 0, silver: 5 },
    medal: true,
    mastery: [{ metric: 'time' as const, madeOf: 'Gold' as const, threshold: 14 }],
    records: [{ metric: 'time' as const, value: 15, gap: 1, madeOf: 'Gold' as const }],
    weekly: { after: 18 },
    skippedClocks: ['day' as const]
  };

  it('defaults a missing origin to published and round-trips file', () => {
    const started = Campaign.start(CHAPTER_I, NOW, 'campaign-1');
    expect(started.origin).toBe('published');
    expect(started.ladder).toBeUndefined();
    expect(toCampaignView(started).origin).toBe('published');
    expect(toCampaignView(started)).not.toHaveProperty('ladder');

    const fileRun = Campaign.start(CHAPTER_I, NOW, 'campaign-file', 'file');
    expect(fileRun.origin).toBe('file');
    expect(Campaign.fromJSON(fileRun.toJSON()).origin).toBe('file');
    expect(toCampaignView(fileRun).origin).toBe('file');

    const raw = started.toJSON() as Record<string, unknown>;
    delete raw.origin;
    expect(Campaign.fromJSON(raw).origin).toBe('published');
    expect(() => Campaign.fromJSON({ ...started.toJSON(), origin: 'custom' })).toThrow(ValidationError);
  });

  it('banks gold and silver without recomputing the score', () => {
    const won = takeCitadel(Campaign.start(CHAPTER_I, NOW, 'campaign-bank'));
    const silver = won.inventory.currencies.silver;
    const notice = {
      coins: { gold: won.inventory.currencies.gold, silver },
      medal: true,
      mastery: [],
      records: [],
      skippedClocks: [] as Array<'day' | 'week' | 'season'>
    };
    const banked = won.bankCoins(notice);
    expect(silver).toBeGreaterThan(0);
    expect(banked.inventory.currencies.gold).toBe(0);
    expect(banked.inventory.currencies.silver).toBe(0);
    expect(banked.inventory.currencies.copper).toBe(won.inventory.currencies.copper);
    expect(banked.inventory.items).toEqual(won.inventory.items);
    expect(banked.score).toEqual(won.score);
    expect(banked.score?.silver).toBe(silver);
    expect(banked.ladder).toEqual(notice);
    expect(banked.status).toBe('finished');
  });

  it('round-trips the finish notice as ladder', () => {
    const started = Campaign.start(CHAPTER_I, NOW, 'campaign-1');
    const stored = Campaign.fromJSON({ ...started.toJSON(), ladder: notice });
    expect(stored.ladder).toEqual(notice);
    expect(stored.toJSON()).toMatchObject({ origin: 'published', ladder: notice });
    expect(toCampaignView(stored).ladder).toEqual(notice);
    expect(toCampaignView(stored)).not.toHaveProperty('finishNotice');
    expect(() => Campaign.fromJSON({ ...started.toJSON(), ladder: { coins: {} } })).toThrow(ValidationError);
  });
});

function takeCitadel(campaign: Campaign): Campaign {
  const south = winAt(campaign, 0, 1, { q: 0, r: 2 }, 'south');
  const east = winAt(south, 1, 0, { q: 0, r: 1 }, 'east');
  const papers = winAt(east, 1, -1, { q: 1, r: 0 }, 'papers');
  const gate = winAt(papers, 0, -1, { q: 1, r: -1 }, 'gate');
  return winAt(gate, 0, -2, { q: 0, r: -1 }, 'citadel');
}
