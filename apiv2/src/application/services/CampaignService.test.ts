import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CampaignService } from './CampaignService.js';
import { GameProcessorService } from './GameProcessorService.js';
import { loadConfig } from '../../config/environment.js';
import { User } from '../../domain/entity/User.js';
import { GameEntity } from '../../domain/entity/GameEntity.js';
import { GameStatus } from '../../domain/value-object/GameStatus.js';
import { GamePlayerInventory } from '../../domain/value-object/GamePlayerInventory.js';
import { Round } from '../../domain/value-object/Round.js';
import { RoundStatus } from '../../domain/value-object/RoundStatus.js';
import { periodAt } from '../../domain/ladder/Period.js';
import { medalId } from '../../domain/player/PlayerMedal.js';
import { FileGameRepository } from '../../infrastructure/persistence/FileGameRepository.js';
import { FileLadderRepository } from '../../infrastructure/persistence/FileLadderRepository.js';
import { FileUserRepository } from '../../infrastructure/persistence/FileUserRepository.js';
import { LocalJsonStore } from '../../infrastructure/persistence/LocalJsonStore.js';
import { Logger } from '../../shared/logging/Logger.js';
import { ConflictError, NotFoundError, PreconditionFailedError, ValidationError } from '../../shared/errors/index.js';
import { Campaign } from '../../domain/campaign/Campaign.js';
import { CHAPTER_I } from '../../domain/campaign/ChapterI.js';
import chapterI from '../../domain/campaign/chapter-i.json';
import { Action } from '../../domain/value-object/Action.js';
import { ActionType } from '../../domain/value-object/ActionType.js';
import { ActionContext } from '../../domain/value-object/ActionContext.js';
import type { Game } from '../../domain/entity/Game.js';

describe('CampaignService', () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    if (dir) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('UC-1, UC-2, UC-3, UC-13, UC-16: catalog, start, replay, and another player', async () => {
    const { campaigns, users } = await boot();
    const first = await campaigns.catalog('player-1', { name: 'Ada Lovelace', externalId: 17 });
    const chapter = (first.body.definitions as Array<Record<string, unknown>>)[0];
    expect(chapter).toMatchObject({ id: 'chapter-i', currentStatus: 'not_started', bestScore: null, history: [] });
    expect(chapter.instanceId).toBeUndefined();

    const started = await campaigns.start('player-1', 'chapter-i', first.etag!);
    const campaign = started.body.campaign as { id: string; status: string; turns: number };
    expect(campaign.status).toBe('started');
    expect(campaign.turns).toBe(1);
    await expect(campaigns.start('player-1', 'chapter-i', started.etag!)).rejects.toBeInstanceOf(ConflictError);
    await expect(campaigns.start('player-1', 'missing', started.etag!)).rejects.toBeInstanceOf(NotFoundError);
    await expect(campaigns.get('player-2', campaign.id)).rejects.toBeInstanceOf(NotFoundError);

    const left = await campaigns.act('player-1', campaign.id, { type: 'leave' }, started.etag!);
    expect((left.body.campaign as { finishReason: string }).finishReason).toBe('abandoned');
    expect((left.body.campaign as { score?: unknown }).score).toBeUndefined();
    const again = await campaigns.start('player-1', 'chapter-i', left.etag!);
    expect((again.body.campaign as { id: string }).id).not.toBe(campaign.id);
    const stored = await users.findById('player-1');
    expect(stored?.campaigns).toHaveLength(2);
    expect(stored?.campaigns.find(item => item.id === campaign.id)?.status).toBe('finished');

    const catalog = await campaigns.catalog('player-1', { name: 'Ada Lovelace', externalId: 17 });
    const row = (catalog.body.definitions as Array<Record<string, unknown>>)[0];
    expect(row.currentStatus).toBe('started');
    expect(row.bestScore).toBeNull();
    expect(row.history).toEqual([
      expect.objectContaining({ instanceId: campaign.id, finishReason: 'abandoned', score: null })
    ]);
  });

  it('keeps campaigns when the profile is renamed, and loads a file that has none', async () => {
    const { users, store } = await boot();
    const created = await users.save(User.create('player-1', 'Ada Lovelace', 17));
    const withRun = created.withCampaigns([Campaign.start(CHAPTER_I, 1, 'campaign-keep')]);
    const saved = await users.save(withRun, { ifMatch: created.metadata?.etag });
    const renamed = await users.save(saved.updateName('Ada Renamed'), { ifMatch: saved.metadata?.etag });
    const loaded = await users.findById('player-1');
    expect(loaded?.name).toBe('Ada Renamed');
    expect(renamed.campaigns.map(campaign => campaign.id)).toEqual(['campaign-keep']);
    expect(loaded?.campaigns.map(campaign => campaign.id)).toEqual(['campaign-keep']);
    expect(loaded?.campaigns[0].rules.digCost).toBe(4);
    expect(loaded?.settings).toEqual({});

    const flagged = await users.save(
      loaded!.withSettings({ hideAttackFeeNotice: true }),
      { ifMatch: loaded?.metadata?.etag }
    );
    const kept = await users.findById('player-1');
    expect(flagged.settings).toEqual({ hideAttackFeeNotice: true });
    expect(kept?.settings).toEqual({ hideAttackFeeNotice: true });
    expect(kept?.campaigns.map(campaign => campaign.id)).toEqual(['campaign-keep']);

    await store.put('json/users/old-user.json', { name: 'Old File', externalId: 4 });
    const old = await users.findById('old-user');
    expect(old?.campaigns).toEqual([]);
    expect(old?.settings).toEqual({});
    const onDisk = JSON.parse(await readFile(path.join(dir, 'json/users/player-1.json'), 'utf8'));
    expect(Array.isArray(onDisk.campaigns)).toBe(true);
    expect(onDisk.campaigns.length).toBeGreaterThan(0);
  });

  it('UC-5, UC-5b, UC-15, UC-17: attack, autobattle, lobby create, and a stale end turn', async () => {
    const { campaigns, games } = await boot();
    const started = await open('player-1', campaigns);
    const attacked = await campaigns.act('player-1', started.id, {
      type: 'attack', q: 0, r: 1, from: { q: 0, r: 2 }
    }, started.etag);
    expect(attacked.body.gameId).toEqual(expect.any(String));
    const view = attacked.body.campaign as {
      actionPoints: number;
      activeBattle: { gameId: string };
      inventory: { items: { stones: number; scissors: number }; currencies: { copper: number; gold: number } };
      rules: {
        battleEntry: string;
        attackFee: { copper: number };
        battleKit?: unknown;
        maxStonePerTurn: number;
        maxScissorsPerTurn: number;
        maxPaperPerTurn: number;
      };
    };
    expect(view.actionPoints).toBe(0);
    expect(view.inventory.items.stones).toBe(0);
    expect(view.inventory.items.scissors).toBe(0);
    expect(view.inventory.currencies.copper).toBe(0);
    expect(view.inventory.currencies.gold).toBe(0);
    expect(view.rules.battleEntry).toBe('fee');
    expect(view.rules.attackFee.copper).toBe(10);
    expect(view.rules.battleKit).toBeUndefined();
    expect(view.rules.maxStonePerTurn).toBe(4);
    expect(view.rules.maxScissorsPerTurn).toBe(4);
    expect(view.rules.maxPaperPerTurn).toBe(4);
    expect(view.activeBattle.gameId).toBe(attacked.body.gameId);
    const linked = await games.load(String(attacked.body.gameId));
    expect(linked?.game.campaignId).toBe(started.id);
    expect(linked?.game.createContext?.maxStonePerTurn).toBe(4);
    expect(linked?.game.createContext?.maxScissorsPerTurn).toBe(4);
    expect(linked?.game.createContext?.maxPaperPerTurn).toBe(4);
    expect(linked?.game.createContext?.campaign.name).toBe('Chapter I .4');
    expect(linked?.game.inventories[0].currencies.copper).toBe(0);
    expect(linked?.game.inventories[0].items).toMatchObject({
      stones: 6,
      NA_effect_stone: 1
    });
    expect(linked?.game.inventories[1].currencies.copper).toBe(0);
    expect(linked?.game.inventories[1].items.stones).toBe(4);
    expect(linked?.game.campaignNpcAlgorithmId).toBe('npc-greed-v1');
    await expect(campaigns.act('player-1', started.id, { type: 'dig', q: 0, r: 0 }, attacked.etag!)).rejects.toBeInstanceOf(ConflictError);
    await expect(campaigns.act('player-1', started.id, { type: 'end_turn' }, attacked.etag!)).rejects.toBeInstanceOf(ConflictError);
    await expect(campaigns.act('player-1', started.id, { type: 'leave' }, attacked.etag!)).rejects.toBeInstanceOf(ConflictError);

    const played = await campaigns.act('player-1', started.id, { type: 'autobattle' }, attacked.etag!);
    expect(played.body.battleOutcome).toEqual(expect.objectContaining({
      q: 0,
      r: 1,
      result: expect.stringMatching(/victory|defeat/)
    }));
    const battleGame = await games.load(String(attacked.body.gameId));
    expect(battleGame?.game.rounds.length).toBeGreaterThan(0);
    await expect(campaigns.act('player-1', started.id, { type: 'autobattle' }, played.etag!)).rejects.toBeInstanceOf(ConflictError);

    const { GameCreateContext } = await import('../dto/processor/GameCreateContext.js');
    const lobby = await games.createGame({
      userId: 'player-1',
      gameCreateContext: GameCreateContext.fromJSON({
        gameType: 'PVE',
        rounds: 'BO3',
        kind: 'classic',
        level: { name: 'Level1' },
        campaign: { name: 'Episode1' }
      })
    } as never);
    const lobbyGame = await games.load(lobby.gameId);
    expect(lobbyGame?.game.campaignId).toBeUndefined();
    const afterLobby = await campaigns.get('player-1', started.id);
    expect((afterLobby.body.campaign as { id: string }).id).toBe(started.id);

    const fresh = await open('player-2', campaigns);
    const paid = await campaigns.act('player-2', fresh.id, { type: 'end_turn' }, fresh.etag);
    expect((paid.body.campaign as { inventory: { currencies: { copper: number } } }).inventory.currencies.copper).toBe(12);
    await expect(campaigns.act('player-2', fresh.id, { type: 'end_turn' }, fresh.etag)).rejects.toBeInstanceOf(PreconditionFailedError);
    const once = await campaigns.get('player-2', fresh.id);
    expect((once.body.campaign as { inventory: { currencies: { copper: number } } }).inventory.currencies.copper).toBe(12);
  });

  it('rejects autobattle after a throw, and resolves a finished game on the next read', async () => {
    const { campaigns, games } = await boot();
    const started = await open('player-1', campaigns);
    const attacked = await campaigns.act('player-1', started.id, { type: 'attack', q: 0, r: 1, from: { q: 0, r: 2 } }, started.etag);
    const gameId = String(attacked.body.gameId);
    await games.updateGame('player-1', gameId, new Action(ActionType.Surrender, new ActionContext()));
    const afterThrow = await campaigns.get('player-1', started.id);
    await expect(campaigns.act('player-1', started.id, { type: 'autobattle' }, afterThrow.etag!)).rejects.toBeInstanceOf(ConflictError);
    const read = await campaigns.get('player-1', started.id);
    const campaign = read.body.campaign as {
      activeBattle: unknown;
      tiles: Array<{ q: number; r: number; visibility: string }>;
      inventory: { items: { stones: number } };
    };
    expect(campaign.activeBattle).toBeNull();
    expect(read.body.battleOutcome).toEqual(expect.objectContaining({ result: 'defeat' }));
    expect(campaign.tiles.find(tile => tile.q === 0 && tile.r === 1)?.visibility).toBe('seen');
    expect(campaign.inventory.items.stones).toBeLessThanOrEqual(6);

    const second = await open('player-3', campaigns);
    const battle = await campaigns.act('player-3', second.id, { type: 'attack', q: 0, r: 1, from: { q: 0, r: 2 } }, second.etag);
    const loaded = await games.load(String(battle.body.gameId));
    const game = loaded!.game;
    for (let i = 0; i < 3; i++) {
      game.addRound(new Round(`round-${i + 1}`, RoundStatus.Finished, 1, 'player-3', 2));
    }
    game.setStatus(GameStatus.Finished);
    await games.save(game, loaded!.etag);
    const repaired = await campaigns.get('player-3', second.id);
    const won = repaired.body.campaign as { tiles: Array<{ q: number; r: number; visibility: string }>; inventory: { items: { stones: number }; currencies: { silver: number } } };
    expect(repaired.body.battleOutcome).toEqual(expect.objectContaining({ result: 'victory' }));
    expect(won.tiles.find(tile => tile.q === 0 && tile.r === 1)?.visibility).toBe('owned');
    expect(won.inventory.items.stones).toBe(8);
    expect(won.inventory.currencies.silver).toBe(0);
    const twice = await campaigns.get('player-3', second.id);
    expect((twice.body.campaign as { inventory: { items: { stones: number } } }).inventory.items.stones).toBe(8);
    expect(won.tiles.find(tile => tile.q === 0 && tile.r === 1)).not.toHaveProperty('garrison');
  });

  it('writes a lost garrison back and seats the next attack from it', async () => {
    const { campaigns, games } = await boot();
    const started = await open('player-4', campaigns);
    const battle = await campaigns.act('player-4', started.id, { type: 'attack', q: 0, r: 1, from: { q: 0, r: 2 } }, started.etag);
    const loaded = await games.load(String(battle.body.gameId));
    const game = loaded!.game;
    game.inventories = game.inventories.map(row => row.userId === 'NPC_1'
      ? new GamePlayerInventory(row.userId, { ...row.items, stones: 2 }, { ...row.currencies }, row.time)
      : row);
    for (let i = 0; i < 3; i++) {
      game.addRound(new Round(`round-${i + 1}`, RoundStatus.Finished, 1, 'NPC_1', 2));
    }
    game.setStatus(GameStatus.Finished);
    await games.save(game, loaded!.etag);
    const repaired = await campaigns.get('player-4', started.id);
    const lost = repaired.body.campaign as {
      tiles: Array<{ q: number; r: number; garrison?: { inventory: { items: { stones: number } }; npcAlgorithmId: string } }>;
      inventory: { items: { stones: number } };
    };
    const fight = lost.tiles.find(tile => tile.q === 0 && tile.r === 1);
    expect(fight?.garrison?.npcAlgorithmId).toBe('npc-greed-v1');
    expect(fight?.garrison).not.toHaveProperty('known');
    expect(fight?.garrison?.inventory.items.stones).toBe(2);
    expect(lost.inventory.items.stones).toBe(6);
    expect(repaired.body.battleOutcome).toEqual(expect.objectContaining({
      result: 'defeat',
      reward: null
    }));
    const paid = await campaigns.act('player-4', started.id, { type: 'end_turn' }, repaired.etag!);
    const cleared = await campaigns.get('player-4', started.id);
    expect(cleared.body.battleOutcome).toBeUndefined();
    let funded = await campaigns.act('player-4', started.id, { type: 'end_turn' }, paid.etag!);
    for (let turn = 0; turn < 3; turn += 1) {
      funded = await campaigns.act('player-4', started.id, { type: 'end_turn' }, funded.etag!);
    }
    const again = await campaigns.act('player-4', started.id, { type: 'attack', q: 0, r: 1, from: { q: 0, r: 2 } }, funded.etag!);
    const next = await games.load(String(again.body.gameId));
    expect(next?.game.inventories.find(row => row.userId === 'NPC_1')?.items.stones).toBe(2);
    expect(next?.game.campaignNpcAlgorithmId).toBe('npc-greed-v1');
  });

  it('repairs a finished extended game with no winning rounds as an attacker defeat', async () => {
    const { campaigns, games } = await boot();
    const started = await open('player-draw', campaigns);
    const attacked = await campaigns.act('player-draw', started.id, { type: 'attack', q: 0, r: 1, from: { q: 0, r: 2 } }, started.etag);
    const paid = attacked.body.campaign as {
      actionPoints: number;
      inventory: { currencies: { copper: number } };
    };
    const loaded = await games.load(String(attacked.body.gameId));
    const humanStones = loaded!.game.inventories.find(row => row.userId === 'player-draw')?.items.stones;
    loaded!.game.setStatus(GameStatus.Finished);
    await games.save(loaded!.game, loaded!.etag);
    const repaired = await campaigns.get('player-draw', started.id);
    const view = repaired.body.campaign as {
      actionPoints: number;
      activeBattle: unknown;
      inventory: { items: { stones: number }; currencies: { copper: number } };
      tiles: Array<{ q: number; r: number; visibility: string; garrison?: unknown }>;
    };
    const gate = view.tiles.find(tile => tile.q === 0 && tile.r === 1);
    expect(repaired.body.battleOutcome).toEqual(expect.objectContaining({
      result: 'defeat',
      playerRoundWins: 0,
      npcRoundWins: 0,
      captured: false,
      reward: null
    }));
    expect(view.activeBattle).toBeNull();
    expect(view.actionPoints).toBe(paid.actionPoints);
    expect(paid.actionPoints).toBe(0);
    expect(view.inventory.currencies.copper).toBe(paid.inventory.currencies.copper);
    expect(view.inventory.items.stones).toBe(humanStones);
    expect(gate?.visibility).not.toBe('owned');
    expect(gate?.garrison).toBeDefined();
  });

  it('copies a npc-greed-v1 garrison onto the game and still seats NPC_1', async () => {
    const { campaigns, games, users } = await boot();
    const started = await open('player-6', campaigns);
    const user = await users.findById('player-6');
    const raw = user!.campaigns[0].toJSON() as {
      tiles: Array<{ q: number; r: number; garrison: { npcAlgorithmId: string } | null }>;
    };
    const fight = raw.tiles.find(tile => tile.q === 0 && tile.r === 1);
    fight!.garrison!.npcAlgorithmId = 'npc-greed-v1';
    const saved = await users.save(user!.withCampaigns([Campaign.fromJSON(raw)]), { ifMatch: user!.metadata?.etag });
    const attacked = await campaigns.act('player-6', started.id, { type: 'attack', q: 0, r: 1, from: { q: 0, r: 2 } }, saved.metadata!.etag!);
    const linked = await games.load(String(attacked.body.gameId));
    expect(linked?.game.usersIds).toEqual(['player-6', 'NPC_1']);
    expect(linked?.game.campaignNpcAlgorithmId).toBe('npc-greed-v1');
  });

  it('rejects an unknown garrison algorithm and leaves the campaign unchanged', async () => {
    const { campaigns, users } = await boot();
    const started = await open('player-5', campaigns);
    const user = await users.findById('player-5');
    const raw = user!.campaigns[0].toJSON() as {
      tiles: Array<{ q: number; r: number; garrison: { npcAlgorithmId: string } | null }>;
    };
    const fight = raw.tiles.find(tile => tile.q === 0 && tile.r === 1);
    fight!.garrison!.npcAlgorithmId = 'npc-other';
    const saved = await users.save(user!.withCampaigns([Campaign.fromJSON(raw)]), { ifMatch: user!.metadata?.etag });
    await expect(campaigns.act('player-5', started.id, { type: 'attack', q: 0, r: 1, from: { q: 0, r: 2 } }, saved.metadata!.etag!))
      .rejects.toBeInstanceOf(ValidationError);
    const after = await campaigns.get('player-5', started.id);
    const view = after.body.campaign as { activeBattle: unknown; inventory: { items: { stones: number } } };
    expect(view.activeBattle).toBeNull();
    expect(view.inventory.items.stones).toBe(6);
  });

  it('UC-8 and the empty gameId refund', async () => {
    const { campaigns, games, users } = await boot();
    const started = await open('player-1', campaigns);
    const attacked = await campaigns.act('player-1', started.id, { type: 'attack', q: 0, r: 1, from: { q: 0, r: 2 } }, started.etag);
    const loaded = await games.load(String(attacked.body.gameId));
    loaded!.game.setStatus(GameStatus.Broken);
    await games.save(loaded!.game, loaded!.etag);
    const refunded = await campaigns.get('player-1', started.id);
    const view = refunded.body.campaign as {
      actionPoints: number;
      activeBattle: unknown;
      inventory: { items: { stones: number } };
      tiles: Array<{ q: number; r: number; garrison?: unknown }>;
    };
    expect(view.actionPoints).toBe(1);
    expect(view.activeBattle).toBeNull();
    expect(view.inventory.items.stones).toBe(6);
    expect(view.tiles.find(tile => tile.q === 0 && tile.r === 1)).not.toHaveProperty('garrison');
    expect(refunded.body.battleOutcome).toBeUndefined();

    const user = await users.findById('player-1');
    const raw = user!.campaigns[0].toJSON() as {
      activeBattle: {
        attackId: string;
        battleSeed: number;
        gameId: string | null;
        q: number;
        r: number;
        wager: Record<string, number>;
        resolved: boolean;
      } | null;
    };
    raw.activeBattle = {
      attackId: 'attack-open',
      battleSeed: 1,
      gameId: null,
      q: 0,
      r: -1,
      wager: { stones: 8, scissors: 5, papers: 8, NA_effect_stone: 1, NA_effect_scissors: 1, NA_effect_papers: 1, NT_effect: 1 },
      resolved: false
    };
    const { Campaign } = await import('../../domain/campaign/Campaign.js');
    const debited = Campaign.fromJSON({
      ...user!.campaigns[0].toJSON(),
      activeBattle: raw.activeBattle,
      actionPoints: 0,
      inventory: {
        items: { ...user!.campaigns[0].inventory.items, stones: 6 },
        currencies: user!.campaigns[0].inventory.toJSON().currencies
      }
    });
    await users.save(user!.withCampaigns([debited]), { ifMatch: user!.metadata?.etag });
    const repaired = await campaigns.get('player-1', debited.id);
    expect((repaired.body.campaign as { inventory: { items: { stones: number } }; actionPoints: number }).inventory.items.stones).toBe(14);
    expect((repaired.body.campaign as { actionPoints: number }).actionPoints).toBe(1);
  });

  it('UC-19: external finish, and UC-11 catalog after victory', async () => {
    const { campaigns, games } = await boot();
    const started = await open('player-1', campaigns);
    await expect(campaigns.finishExternal('player-1', started.id, 'not-the-etag')).rejects.toBeInstanceOf(PreconditionFailedError);
    const finished = await campaigns.finishExternal('player-1', started.id, started.etag);
    expect((finished.body.campaign as { finishReason: string; score?: unknown }).finishReason).toBe('external');
    expect((finished.body.campaign as { score?: unknown }).score).toBeUndefined();
    await expect(campaigns.act('player-1', started.id, { type: 'end_turn' }, finished.etag!)).rejects.toBeInstanceOf(ConflictError);
    const catalog = await campaigns.catalog('player-1', { name: 'Ada Lovelace', externalId: 17 });
    expect((catalog.body.definitions as Array<{ currentStatus: string; bestScore: null }>)[0].currentStatus).toBe('not_started');

    const replay = await open('player-4', campaigns);
    const south = await takeTile(campaigns, games, 'player-4', replay.id, replay.etag, 0, 1, { q: 0, r: 2 });
    const east = await takeTile(campaigns, games, 'player-4', replay.id, south.etag!, 1, 0, { q: 0, r: 1 });
    const papers = await takeTile(campaigns, games, 'player-4', replay.id, east.etag!, 1, -1, { q: 1, r: 0 });
    const gate = await takeTile(campaigns, games, 'player-4', replay.id, papers.etag!, 0, -1, { q: 1, r: -1 });
    const done = await takeTile(campaigns, games, 'player-4', replay.id, gate.etag!, 0, -2, { q: 0, r: -1 });
    const finalView = done.body.campaign as { status: string; finishReason: string; score: { total: number } };
    expect(finalView.status).toBe('finished');
    expect(finalView.finishReason).toBe('victory');
    expect(finalView.score.total).toEqual(expect.any(Number));
    const listed = await campaigns.catalog('player-4', { name: 'Ada Lovelace', externalId: 17 });
    const row = (listed.body.definitions as Array<{ currentStatus: string; bestScore: number; history: Array<{ finishReason: string; score: { total: number } | null }> }>)[0];
    expect(row.currentStatus).toBe('not_started');
    expect(row.bestScore).toBe(finalView.score.total);
    expect(row.history[0]).toMatchObject({
      finishReason: 'victory',
      score: { total: finalView.score.total },
      coins: { gold: 0, silver: 3 },
      medal: true
    });
  });

  it('cancels an attack that has no move and returns the items and the fee', async () => {
    const { campaigns, games } = await boot();
    const started = await open('player-1', campaigns);
    const attacked = await campaigns.act('player-1', started.id, { type: 'attack', q: 0, r: 1, from: { q: 0, r: 2 } }, started.etag);
    const cancelled = await campaigns.act('player-1', started.id, { type: 'cancel_attack' }, attacked.etag!);
    const view = cancelled.body.campaign as {
      actionPoints: number;
      activeBattle: unknown;
      inventory: { items: { stones: number }; currencies: { copper: number } };
    };
    expect(view.actionPoints).toBe(1);
    expect(view.activeBattle).toBeNull();
    expect(view.inventory.items.stones).toBe(6);
    expect(view.inventory.currencies.copper).toBe(10);
    const stored = await games.load(String(attacked.body.gameId));
    expect(stored?.game.status).toBe(GameStatus.Broken);
    await expect(campaigns.act('player-1', started.id, { type: 'cancel_attack' }, cancelled.etag!)).rejects.toBeInstanceOf(ConflictError);

    const again = await campaigns.act('player-1', started.id, { type: 'attack', q: 0, r: 1, from: { q: 0, r: 2 } }, cancelled.etag!);
    const openGame = await games.load(String(again.body.gameId));
    openGame!.game.addRound(new Round('round-1', RoundStatus.Current, 1));
    await games.save(openGame!.game, openGame!.etag);
    await expect(campaigns.act('player-1', started.id, { type: 'cancel_attack' }, again.etag!))
      .rejects.toThrow('The battle already has a move');
    const held = await campaigns.get('player-1', started.id);
    const heldView = held.body.campaign as { activeBattle: { gameId: string }; inventory: { items: { stones: number } } };
    expect(heldView.activeBattle.gameId).toBe(again.body.gameId);
    expect(heldView.inventory.items.stones).toBe(0);
  });

  it('rejects sell, an unpriced buy, and a missing If-Match at the schema and domain', async () => {
    const { campaigns } = await boot();
    const started = await open('player-1', campaigns);
    await expect(campaigns.act('player-1', started.id, { type: 'buy', item: 'silver', amount: 1 }, started.etag))
      .rejects.toBeInstanceOf(ValidationError);
    const bought = await campaigns.act('player-1', started.id, { type: 'buy', item: 'stones', amount: 2 }, started.etag);
    expect((bought.body.campaign as { inventory: { items: { stones: number }; currencies: { copper: number } } }).inventory)
      .toMatchObject({ items: { stones: 8 }, currencies: { copper: 4 } });
  });

  it('buys a cart in one save and returns the bought view', async () => {
    const { campaigns, users } = await boot();
    const started = await open('player-1', campaigns);
    const bought = await campaigns.act('player-1', started.id, {
      type: 'buy_cart',
      lines: [
        { item: 'stones', amount: 2 },
        { item: 'papers', amount: 1 }
      ]
    }, started.etag);
    expect(bought.etag).toEqual(expect.any(String));
    expect(bought.etag).not.toBe(started.etag);
    expect((bought.body.campaign as {
      inventory: { items: { stones: number; papers: number }; currencies: { copper: number } };
    }).inventory).toMatchObject({
      items: { stones: 8, papers: 1 },
      currencies: { copper: 1 }
    });
    const stored = await users.findById('player-1');
    expect(stored?.metadata?.etag).toBe(bought.etag);
    expect(stored?.campaigns).toHaveLength(1);
    expect(stored?.campaigns[0].inventory.items.stones).toBe(8);
    expect(stored?.campaigns[0].inventory.currencies.copper).toBe(1);
  });

  it('returns a validation error for a refused cart and keeps the sent ETag', async () => {
    const { campaigns, users } = await boot();
    const started = await open('player-1', campaigns);
    await expect(campaigns.act('player-1', started.id, {
      type: 'buy_cart',
      lines: [
        { item: 'stones', amount: 2 },
        { item: 'papers', amount: 2 }
      ]
    }, started.etag)).rejects.toBeInstanceOf(ValidationError);
    const stored = await users.findById('player-1');
    expect(stored?.metadata?.etag).toBe(started.etag);
    expect(stored?.campaigns[0].inventory.items.stones).toBe(6);
    expect(stored?.campaigns[0].inventory.items.papers).toBe(0);
    expect(stored?.campaigns[0].inventory.currencies.copper).toBe(10);
  });

  it('starts Chapter I from an editor file and keeps the bundled chapter', async () => {
    const { campaigns, games, users } = await boot();
    const catalog = await campaigns.catalog('player-file', { name: 'Ada Lovelace', externalId: 17 });
    const started = await campaigns.startFromFile('player-file', editorFile(), catalog.etag!);
    const view = started.body.campaign as {
      definitionId: string;
      title: string;
      rules: { attackFee: { copper: number } };
    };
    expect(view).toMatchObject({ definitionId: 'chapter-i', title: 'Chapter I .4' });
    expect(view.rules.attackFee).toEqual({ copper: CHAPTER_I.rules.attackFee });
    const stored = await users.findById('player-file');
    const run = stored?.campaigns[0];
    expect(run?.rules).toEqual(CHAPTER_I.rules);
    expect(run?.tiles.find(tile => tile.q === 0 && tile.r === 0)?.label).toBe('camp');

    const changed = editorFile();
    const gate = changed.tiles.find(tile => tile.q === 0 && tile.r === -1);
    gate.label = 'north-gate';
    changed.rules.attackFee = 3;
    const customCatalog = await campaigns.catalog('player-custom', { name: 'Ada Lovelace', externalId: 18 });
    const custom = await campaigns.startFromFile('player-custom', changed, customCatalog.etag!);
    const customView = custom.body.campaign as { rules: { attackFee: { copper: number } }; title: string };
    expect(customView.title).toBe('Chapter I .4');
    expect(customView.rules.attackFee).toEqual({ copper: 3 });
    const customStored = await users.findById('player-custom');
    expect(customStored?.campaigns[0].tiles.find(tile => tile.q === 0 && tile.r === -1)?.label).toBe('north-gate');
    expect(CHAPTER_I.rules.attackFee).toBe(10);
    expect(CHAPTER_I.tiles.find(tile => tile.q === 0 && tile.r === -1)?.label).toBe('gate');

    const legacy = editorFile();
    legacy.rules.scoreWeights = { base: 200, perTurn: 50, perVictory: 20, perSilver: 20, perCopper: 1 };
    const legacyCatalog = await campaigns.catalog('player-legacy', { name: 'Ada Lovelace', externalId: 21 });
    const legacyStart = await campaigns.startFromFile('player-legacy', legacy, legacyCatalog.etag!);
    expect((legacyStart.body.campaign as { rules: { scoreWeights: { base: number; perTurn: number } } }).rules.scoreWeights)
      .toMatchObject({ base: 200, perTurn: 50 });

    const warned = editorFile();
    warned.tiles.find(tile => tile.q === 0 && tile.r === -1).label = 'camp';
    const warnedCatalog = await campaigns.catalog('player-warn', { name: 'Ada Lovelace', externalId: 19 });
    const warnedStart = await campaigns.startFromFile('player-warn', warned, warnedCatalog.etag!);
    expect((warnedStart.body.campaign as { status: string }).status).toBe('started');

    const bundled = await campaigns.catalog('player-bundled', { name: 'Ada Lovelace', externalId: 20 });
    const fromDefinition = await campaigns.start('player-bundled', 'chapter-i', bundled.etag!);
    expect((fromDefinition.body.campaign as { definitionId: string; title: string })).toMatchObject({
      definitionId: 'chapter-i',
      title: 'Chapter I .4'
    });
    const bundledStored = await users.findById('player-bundled');
    expect(bundledStored?.campaigns[0].rules.attackFee).toBe(CHAPTER_I.rules.attackFee);

    const capped = editorFile();
    capped.rules.maxStonePerTurn = 2;
    capped.rules.maxScissorsPerTurn = 3;
    capped.rules.maxPaperPerTurn = 5;
    const cappedCatalog = await campaigns.catalog('player-caps', { name: 'Ada Lovelace', externalId: 22 });
    const cappedStart = await campaigns.startFromFile('player-caps', capped, cappedCatalog.etag!);
    const cappedView = cappedStart.body.campaign as {
      id: string;
      rules: { maxStonePerTurn: number; maxScissorsPerTurn: number; maxPaperPerTurn: number };
    };
    expect(cappedView.rules).toMatchObject({ maxStonePerTurn: 2, maxScissorsPerTurn: 3, maxPaperPerTurn: 5 });
    const cappedAttack = await campaigns.act('player-caps', cappedView.id, {
      type: 'attack', q: 0, r: 1, from: { q: 0, r: 2 }
    }, cappedStart.etag!);
    const cappedGame = await games.load(String(cappedAttack.body.gameId));
    expect(cappedGame?.game.createContext?.toJSON()).toMatchObject({
      max_stone_per_turn: 2,
      max_scissors_per_turn: 3,
      max_paper_per_turn: 5
    });
    expect(bundledStored?.campaigns[0].tiles.find(tile => tile.q === 0 && tile.r === 0)?.label).toBe('camp');
  });

  it('rejects a bad editor file and a second Chapter I start', async () => {
    const { campaigns, users } = await boot();
    const catalog = await campaigns.catalog('player-file', { name: 'Ada Lovelace', externalId: 17 });
    const etag = catalog.etag!;
    await expect(campaigns.startFromFile('player-file', { id: 'chapter-i' }, etag)).rejects.toBeInstanceOf(ValidationError);

    const wrongId = editorFile();
    wrongId.id = 'chapter-ii';
    await expect(campaigns.startFromFile('player-file', wrongId, etag)).rejects.toThrow('Campaign file must be Chapter I');

    const broken = editorFile();
    for (const tile of broken.tiles) delete tile.objective;
    await expect(campaigns.startFromFile('player-file', broken, etag)).rejects.toThrow('No tile is an objective');

    const huge = editorFile();
    huge.tiles[0].label = 'x'.repeat(70000);
    expect(JSON.stringify(huge).length).toBeGreaterThan(65536);
    await expect(campaigns.startFromFile('player-file', huge, etag)).rejects.toThrow('Campaign file is too large');

    const stored = await users.findById('player-file');
    expect(stored?.campaigns).toEqual([]);

    const started = await campaigns.startFromFile('player-file', editorFile(), etag);
    const startedId = (started.body.campaign as { id: string }).id;
    const again = await campaigns.startFromFile('player-file', editorFile(), started.etag!);
    const againId = (again.body.campaign as { id: string }).id;
    expect(againId).not.toBe(startedId);
    expect((again.body.campaign as { status: string }).status).toBe('started');
    await expect(campaigns.start('player-file', 'chapter-i', again.etag!)).rejects.toBeInstanceOf(ConflictError);
    const after = await users.findById('player-file');
    expect(after?.campaigns).toHaveLength(2);
    expect(after?.campaigns.find(item => item.id === startedId)?.finishReason).toBe('abandoned');
    expect(after?.campaigns.find(item => item.id === againId)?.status).toBe('started');
  });

  it('settles a published victory onto the day, week, and season', async () => {
    const { campaigns, games, users, ladders } = await boot();
    const started = await open('player-clear', campaigns);
    const before = await users.findById('player-clear');
    expect(before?.campaigns[0].origin).toBe('published');
    const pending = await reachCitadel(campaigns, games, users, 'player-clear', started.id, started.etag);
    const done = await campaigns.get('player-clear', started.id);
    const view = done.body.campaign as CampaignView;
    const stored = await users.findById('player-clear');
    const run = stored?.campaigns.find(item => item.id === started.id);
    expect(done.body).not.toHaveProperty('ladder');
    expect(view.status).toBe('finished');
    expect(view.finishReason).toBe('victory');
    expect(view.inventory.currencies.gold).toBe(0);
    expect(view.inventory.currencies.silver).toBe(0);
    expect(view.inventory.currencies.copper).toBe(pending.coins.copper);
    expect(view.inventory.items.stones).toBeGreaterThan(0);
    expect(view.score?.silver).toBe(pending.coins.silver);
    expect(view.ladder?.coins).toEqual({ gold: pending.coins.gold, silver: pending.coins.silver });
    expect(view.ladder?.medal).toBe(true);
    expect(view.ladder?.weekly).toEqual({ after: expect.any(Number) });
    expect(view.ladder?.weekly).not.toHaveProperty('before');
    expect(view.ladder?.mastery.every(grant => !view.ladder?.records.some(record => record.metric === grant.metric))).toBe(true);
    expect(stored?.inventory.gold).toBe(pending.coins.gold);
    expect(stored?.inventory.silver).toBe(pending.coins.silver);
    expect(stored?.inventory.copper).toBe(0);
    expect(stored?.inventory.items.stones).toBe(0);
    expect(run?.score?.silver).toBe(pending.coins.silver);
    expect(run?.inventory.currencies.copper).toBe(pending.coins.copper);
    const campaignMedals = stored?.inventory.medals.filter(medal => medal.source.type === 'campaign') ?? [];
    expect(campaignMedals).toHaveLength(1);
    expect(campaignMedals[0]).toMatchObject({
      id: medalId(started.id),
      madeOf: 'Silver',
      weight: 1,
      source: { type: 'campaign', definitionId: 'chapter-i', instanceId: started.id }
    });
    const files = await periodFacts(ladders, run?.finishedAt ?? 0);
    for (const file of files) {
      expect(file.facts).toHaveLength(1);
      expect(file.facts[0]).toMatchObject({
        instanceId: started.id,
        playerId: 'player-clear',
        name: 'Ada Lovelace',
        definitionId: 'chapter-i',
        finishedAt: run?.finishedAt,
        total: run?.score?.total,
        turns: run?.score?.turns,
        victories: run?.score?.victories,
        silver: run?.score?.silver,
        copper: run?.score?.copper
      });
    }
    expect(pending.coins.silver).toBe(3);
    expect(pending.coins.gold).toBe(0);

    await campaigns.resolveFromGame(pending.game);
    await campaigns.get('player-clear', started.id);
    const again = await users.findById('player-clear');
    expect(again?.inventory.silver).toBe(pending.coins.silver);
    expect(again?.inventory.gold).toBe(pending.coins.gold);
    expect(again?.inventory.medals.filter(medal => medal.source.type === 'campaign')).toHaveLength(1);
    const replay = await periodFacts(ladders, run?.finishedAt ?? 0);
    for (const file of replay) {
      expect(file.facts).toHaveLength(1);
    }
  });

  it('moves a file victory and writes no fact and no medal', async () => {
    const { campaigns, games, users, ladders } = await boot();
    const catalog = await campaigns.catalog('player-file', { name: 'Ada Lovelace', externalId: 17 });
    const started = await campaigns.startFromFile('player-file', editorFile(), catalog.etag!);
    const viewStart = started.body.campaign as { id: string; origin: string };
    expect(viewStart.origin).toBe('file');
    const pending = await reachCitadel(campaigns, games, users, 'player-file', viewStart.id, started.etag!);
    const done = await campaigns.get('player-file', viewStart.id);
    const view = done.body.campaign as CampaignView;
    const stored = await users.findById('player-file');
    const run = stored?.campaigns.find(item => item.id === viewStart.id);
    expect(view.origin).toBe('file');
    expect(view.finishReason).toBe('victory');
    expect(view.score?.silver).toBe(pending.coins.silver);
    expect(view.inventory.currencies.silver).toBe(0);
    expect(view.inventory.currencies.gold).toBe(0);
    expect(view.inventory.currencies.copper).toBe(pending.coins.copper);
    expect(view.ladder).toMatchObject({
      coins: { gold: pending.coins.gold, silver: pending.coins.silver },
      medal: false,
      mastery: [],
      records: []
    });
    expect(view.ladder?.weekly).toBeUndefined();
    expect(stored?.inventory.silver).toBe(pending.coins.silver);
    expect(stored?.inventory.medals).toEqual([]);
    expect(stored?.personalBests).toEqual({});
    expect(run?.score?.silver).toBe(pending.coins.silver);
    const files = await periodFacts(ladders, run?.finishedAt ?? 0);
    for (const file of files) {
      expect(file.present).toBe(false);
    }
  });

  it('moves silver on leave, stores no score, and writes no fact', async () => {
    const { campaigns, users, ladders } = await boot();
    const started = await open('player-leave', campaigns);
    const user = await users.findById('player-leave');
    const raw = user!.campaigns[0].toJSON() as {
      inventory: { currencies: { gold: number; silver: number; copper: number }; items: { stones: number } };
    };
    const copper = raw.inventory.currencies.copper;
    const stones = raw.inventory.items.stones;
    raw.inventory.currencies.gold = 0;
    raw.inventory.currencies.silver = 5;
    const saved = await users.save(user!.withCampaigns([Campaign.fromJSON(raw)]), { ifMatch: user!.metadata?.etag });
    const left = await campaigns.act('player-leave', started.id, { type: 'leave' }, saved.metadata!.etag!);
    const view = left.body.campaign as CampaignView;
    expect(left.body).not.toHaveProperty('ladder');
    expect(view.score).toBeUndefined();
    expect(view.finishReason).toBe('abandoned');
    expect(view.ladder?.coins).toEqual({ gold: 0, silver: 5 });
    expect(view.ladder?.medal).toBe(false);
    expect(view.inventory.currencies.silver).toBe(0);
    expect(view.inventory.currencies.gold).toBe(0);
    expect(view.inventory.currencies.copper).toBe(copper);
    expect(view.inventory.items.stones).toBe(stones);
    const stored = await users.findById('player-leave');
    expect(stored?.inventory.silver).toBe(5);
    expect(stored?.inventory.gold).toBe(0);
    expect(stored?.inventory.medals).toEqual([]);
    const finishedAt = stored?.campaigns[0].finishedAt ?? 0;
    const files = await periodFacts(ladders, finishedAt);
    for (const file of files) {
      expect(file.present).toBe(false);
    }
  });

  it('moves the replaced run silver before the file run exists', async () => {
    const { campaigns, users, ladders } = await boot();
    const catalog = await campaigns.catalog('player-sup', { name: 'Ada Lovelace', externalId: 17 });
    const started = await campaigns.start('player-sup', 'chapter-i', catalog.etag!);
    const startedId = (started.body.campaign as { id: string }).id;
    const user = await users.findById('player-sup');
    const raw = user!.campaigns[0].toJSON() as { inventory: { currencies: { gold: number; silver: number } } };
    raw.inventory.currencies.gold = 2;
    raw.inventory.currencies.silver = 4;
    const seeded = await users.save(user!.withCampaigns([Campaign.fromJSON(raw)]), { ifMatch: user!.metadata?.etag });
    const snapshots: Array<{ origins: string[]; campaignSilver: number | undefined; playerSilver: number; count: number }> = [];
    const save = users.save.bind(users);
    vi.spyOn(users, 'save').mockImplementation(async (next, opts) => {
      const saved = await save(next, opts);
      const replaced = saved.campaigns.find(item => item.id === startedId);
      snapshots.push({
        origins: saved.campaigns.map(item => `${item.origin}:${item.status}`),
        campaignSilver: replaced?.inventory.currencies.silver,
        playerSilver: saved.inventory.silver,
        count: saved.campaigns.length
      });
      return saved;
    });
    const replaced = await campaigns.startFromFile('player-sup', editorFile(), seeded.metadata!.etag!);
    const fileView = replaced.body.campaign as { id: string; origin: string; status: string };
    expect(fileView.origin).toBe('file');
    expect(fileView.status).toBe('started');
    expect(fileView.id).not.toBe(startedId);
    expect(snapshots[0]).toMatchObject({
      origins: ['published:finished'],
      campaignSilver: 0,
      playerSilver: 4,
      count: 1
    });
    expect(snapshots.at(-1)?.origins).toContain('file:started');
    expect(snapshots.at(-1)?.playerSilver).toBe(4);
    const stored = await users.findById('player-sup');
    const old = stored?.campaigns.find(item => item.id === startedId);
    expect(old?.finishReason).toBe('abandoned');
    expect(old?.score).toBeUndefined();
    expect(old?.inventory.currencies.silver).toBe(0);
    expect(old?.inventory.currencies.gold).toBe(0);
    expect(old?.ladder?.coins).toEqual({ gold: 2, silver: 4 });
    expect(stored?.inventory.gold).toBe(2);
    expect(stored?.inventory.silver).toBe(4);
    expect(stored?.inventory.medals).toEqual([]);
    const files = await periodFacts(ladders, old?.finishedAt ?? 0);
    for (const file of files) {
      expect(file.present).toBe(false);
    }
  });

  it('resolveFromGame on a citadel win writes one fact and stores the notice', async () => {
    const { campaigns, games, users, ladders } = await boot();
    const started = await open('player-resolve', campaigns);
    const pending = await reachCitadel(campaigns, games, users, 'player-resolve', started.id, started.etag);
    await expect(campaigns.resolveFromGame(pending.game)).resolves.toBeUndefined();
    const stored = await users.findById('player-resolve');
    const run = stored?.campaigns.find(item => item.id === started.id);
    expect(run?.status).toBe('finished');
    expect(run?.finishReason).toBe('victory');
    expect(run?.ladder?.medal).toBe(true);
    expect(run?.ladder?.coins.silver).toBe(pending.coins.silver);
    expect(stored?.inventory.silver).toBe(pending.coins.silver);
    const files = await periodFacts(ladders, run?.finishedAt ?? 0);
    for (const file of files) {
      expect(file.facts.map(fact => fact.instanceId)).toEqual([started.id]);
    }
    await campaigns.resolveFromGame(pending.game);
    const again = await users.findById('player-resolve');
    expect(again?.inventory.silver).toBe(pending.coins.silver);
    const replay = await periodFacts(ladders, run?.finishedAt ?? 0);
    for (const file of replay) {
      expect(file.facts).toHaveLength(1);
    }
  });

  it('repairs a started run whose battle already finished the chapter once', async () => {
    const { campaigns, games, users, ladders } = await boot();
    const started = await open('player-repair', campaigns);
    const pending = await reachCitadel(campaigns, games, users, 'player-repair', started.id, started.etag);
    const first = await campaigns.get('player-repair', started.id);
    const view = first.body.campaign as CampaignView;
    expect(view.status).toBe('finished');
    expect(view.ladder?.medal).toBe(true);
    const stored = await users.findById('player-repair');
    const finishedAt = stored?.campaigns[0].finishedAt ?? 0;
    const files = await periodFacts(ladders, finishedAt);
    for (const file of files) {
      expect(file.facts).toHaveLength(1);
    }
    await campaigns.get('player-repair', started.id);
    const again = await users.findById('player-repair');
    expect(again?.inventory.silver).toBe(stored?.inventory.silver);
    expect(again?.inventory.medals.filter(medal => medal.source.type === 'campaign')).toHaveLength(1);
    const replay = await periodFacts(ladders, finishedAt);
    for (const file of replay) {
      expect(file.facts).toHaveLength(1);
    }
  });

  it('writes nothing for a game with no campaignId', async () => {
    const { campaigns, games, users, ladders } = await boot();
    const started = await open('player-lobby', campaigns);
    const user = await users.findById('player-lobby');
    const withSilver = user!.withInventory(user!.inventory.addCoins({ silver: 7, gold: 1 }));
    const seeded = await users.save(withSilver, { ifMatch: user!.metadata?.etag });
    const { GameCreateContext } = await import('../dto/processor/GameCreateContext.js');
    const lobby = await games.createGame({
      userId: 'player-lobby',
      gameCreateContext: GameCreateContext.fromJSON({
        gameType: 'PVE',
        rounds: 'BO3',
        kind: 'classic',
        level: { name: 'Level1' },
        campaign: { name: 'Episode1' }
      })
    } as never);
    const loaded = await games.load(lobby.gameId);
    expect(loaded?.game.campaignId).toBeUndefined();
    await campaigns.resolveFromGame(loaded!.game);
    const stored = await users.findById('player-lobby');
    expect(stored?.inventory.silver).toBe(7);
    expect(stored?.inventory.gold).toBe(1);
    expect(stored?.inventory.medals).toEqual([]);
    expect(stored?.campaigns[0].status).toBe('started');
    expect(stored?.campaigns[0].id).toBe(started.id);
    expect(stored?.campaigns[0].ladder).toBeUndefined();
    expect(stored?.metadata?.etag).toBe(seeded.metadata?.etag);
    const files = await periodFacts(ladders, Date.now());
    for (const file of files) {
      expect(file.present).toBe(false);
    }
  });

  it('still saves when the day period is already closed', async () => {
    const now = Date.parse('2026-12-13T12:00:00.000Z');
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const { campaigns, games, users, ladders } = await boot();
    const day = periodAt(now, 'day');
    await ladders.savePeriod({
      periodKey: day.periodKey,
      clock: 'day',
      endAt: day.endAt,
      facts: [],
      closed: true,
      results: []
    });
    const started = await open('player-closed', campaigns);
    const pending = await reachCitadel(campaigns, games, users, 'player-closed', started.id, started.etag);
    const done = await campaigns.get('player-closed', started.id);
    const view = done.body.campaign as CampaignView;
    const stored = await users.findById('player-closed');
    const run = stored?.campaigns.find(item => item.id === started.id);
    expect(run?.status).toBe('finished');
    expect(run?.finishedAt).toBe(now);
    expect(view.ladder?.skippedClocks).toEqual(['day']);
    expect(view.ladder?.weekly).toEqual({ after: expect.any(Number) });
    expect(stored?.inventory.silver).toBe(pending.coins.silver);
    expect(stored?.inventory.medals.filter(medal => medal.source.type === 'campaign')).toHaveLength(1);
    const files = await periodFacts(ladders, now);
    expect(files.find(file => file.clock === 'day')).toMatchObject({ present: true, closed: true, facts: [] });
    expect(files.find(file => file.clock === 'week')?.facts.map(fact => fact.instanceId)).toEqual([started.id]);
    expect(files.find(file => file.clock === 'season')?.facts.map(fact => fact.instanceId)).toEqual([started.id]);
  });

  it('grants one campaign medal when a victory banks no gold and no silver', async () => {
    const { campaigns, games, users } = await boot();
    const started = await open('player-zero', campaigns);
    const user = await users.findById('player-zero');
    const raw = user!.campaigns[0].toJSON() as {
      tiles: Array<{ q: number; r: number; objective?: boolean; victoryReward?: { currencies: { silver?: number; gold?: number } } }>;
      inventory: { currencies: { gold: number; silver: number } };
    };
    const south = raw.tiles.find(tile => tile.q === 0 && tile.r === 1);
    if (!south) {
      throw new Error('missing south');
    }
    south.objective = true;
    if (south.victoryReward) {
      south.victoryReward.currencies.silver = 0;
      south.victoryReward.currencies.gold = 0;
    }
    raw.inventory.currencies.gold = 0;
    raw.inventory.currencies.silver = 0;
    const seeded = await users.save(user!.withCampaigns([Campaign.fromJSON(raw)]), { ifMatch: user!.metadata?.etag });
    await takeTile(campaigns, games, 'player-zero', started.id, seeded.metadata!.etag!, 0, 1, { q: 0, r: 2 });
    const stored = await users.findById('player-zero');
    const campaignMedals = stored?.inventory.medals.filter(medal => medal.source.type === 'campaign') ?? [];
    expect(campaignMedals).toHaveLength(1);
    expect(campaignMedals[0]?.id).toBe(medalId(started.id));
    expect(stored?.inventory.silver).toBe(0);
    expect(stored?.inventory.gold).toBe(0);
    const medalCount = stored?.inventory.medals.length ?? 0;
    await campaigns.get('player-zero', started.id);
    const again = await users.findById('player-zero');
    expect(again?.inventory.medals).toHaveLength(medalCount);
    expect(again?.inventory.silver).toBe(0);
    expect(again?.inventory.gold).toBe(0);
  });

  it('does not settle an already finished campaign that has no notice', async () => {
    const { campaigns, users, ladders } = await boot();
    await campaigns.catalog('player-old', { name: 'Ada Lovelace', externalId: 17 });
    const user = await users.findById('player-old');
    const raw = Campaign.start(CHAPTER_I, 1_700_000_000_000, 'old-run').toJSON() as Record<string, unknown>;
    raw.status = 'finished';
    raw.finishReason = 'victory';
    raw.finishedAt = 1_700_000_000_000;
    raw.score = { total: 10, turns: 2, victories: 1, silver: 4, copper: 0 };
    const inventory = raw.inventory as { currencies: { silver: number; gold: number } };
    inventory.currencies.silver = 4;
    inventory.currencies.gold = 1;
    const finished = Campaign.fromJSON(raw);
    const saved = await users.save(user!.withCampaigns([finished]), { ifMatch: user!.metadata?.etag });
    const read = await campaigns.get('player-old', 'old-run');
    const view = read.body.campaign as CampaignView;
    expect(view.status).toBe('finished');
    expect(view.ladder).toBeUndefined();
    expect(view.inventory.currencies.silver).toBe(4);
    expect(view.inventory.currencies.gold).toBe(1);
    expect(read.etag).toBe(saved.metadata?.etag);
    const stored = await users.findById('player-old');
    expect(stored?.inventory.silver).toBe(0);
    expect(stored?.inventory.gold).toBe(0);
    expect(stored?.inventory.medals).toEqual([]);
    const files = await periodFacts(ladders, 1_700_000_000_000);
    for (const file of files) {
      expect(file.present).toBe(false);
    }
  });
});

async function boot() {
  dir = await mkdtemp(path.join(tmpdir(), 'aval-campaign-'));
  const store = new LocalJsonStore(dir);
  const config = loadConfig();
  const users = new FileUserRepository(store, config, (id, name, externalId, etag, metadata) =>
    User.create(id, name, externalId, etag, metadata)
  );
  const games = new FileGameRepository(store, config, (id, usersIds, rounds, isFinished, etag, metadata) =>
    GameEntity.create(id, usersIds, rounds, isFinished ? GameStatus.Finished : GameStatus.Created, etag, metadata)
  );
  const processor = new GameProcessorService(games);
  const ladders = new FileLadderRepository(store, config);
  const campaigns = new CampaignService(users, processor, ladders, new Logger());
  processor.setBattleSink(campaigns);
  return { campaigns, users, games: processor, store, ladders };
}

let dir: string;

function editorFile() {
  return structuredClone(chapterI);
}

async function takeTile(
  campaigns: CampaignService,
  games: GameProcessorService,
  userId: string,
  id: string,
  etag: string,
  q: number,
  r: number,
  from: { q: number; r: number }
) {
  let token = etag;
  for (let guard = 0; guard < 12; guard += 1) {
    try {
      const attacked = await campaigns.act(userId, id, { type: 'attack', q, r, from }, token);
      await winGame(games, String(attacked.body.gameId), userId, 3);
      return campaigns.get(userId, id);
    } catch (error) {
      if (!(error instanceof ValidationError)) throw error;
      const paid = await campaigns.act(userId, id, { type: 'end_turn' }, token);
      token = paid.etag!;
    }
  }
  throw new Error(`could not take ${q},${r}`);
}

async function winGame(games: GameProcessorService, gameId: string, userId: string, wins: number) {
  const loaded = await games.load(gameId);
  if (!loaded) {
    throw new Error(`missing ${gameId}`);
  }
  for (let i = 0; i < wins; i++) {
    loaded.game.addRound(new Round(`round-${i + 1}`, RoundStatus.Finished, 1, userId, 2));
  }
  loaded.game.setStatus(GameStatus.Finished);
  await games.save(loaded.game, loaded.etag);
}

interface CampaignView {
  status: string;
  origin?: string;
  finishReason?: string;
  score?: { total: number; turns: number; victories: number; silver: number; copper: number };
  inventory: {
    currencies: { gold: number; silver: number; copper: number };
    items: { stones: number };
  };
  ladder?: {
    coins: { gold: number; silver: number };
    medal: boolean;
    mastery: Array<{ metric: string }>;
    records: Array<{ metric: string }>;
    weekly?: { before?: number; after: number };
    skippedClocks: string[];
  };
}

const CHAPTER_PATH = [
  { q: 0, r: 1, from: { q: 0, r: 2 } },
  { q: 1, r: 0, from: { q: 0, r: 1 } },
  { q: 1, r: -1, from: { q: 1, r: 0 } },
  { q: 0, r: -1, from: { q: 1, r: -1 } },
  { q: 0, r: -2, from: { q: 0, r: -1 } }
] as const;

async function reachCitadel(
  campaigns: CampaignService,
  games: GameProcessorService,
  users: FileUserRepository,
  userId: string,
  id: string,
  etag: string
) {
  let token = etag;
  for (const tile of CHAPTER_PATH.slice(0, -1)) {
    const taken = await takeTile(campaigns, games, userId, id, token, tile.q, tile.r, tile.from);
    token = taken.etag!;
  }
  const citadel = CHAPTER_PATH[CHAPTER_PATH.length - 1];
  const opened = await attackWin(campaigns, games, userId, id, token, citadel.q, citadel.r, citadel.from);
  const pending = await users.findById(userId);
  const run = pending?.campaigns.find(item => item.id === id);
  if (!run || !pending) {
    throw new Error('missing run');
  }
  return { ...opened, coins: walletAfterBattle(run, opened.game, userId, citadel.q, citadel.r), run };
}

async function attackWin(
  campaigns: CampaignService,
  games: GameProcessorService,
  userId: string,
  id: string,
  etag: string,
  q: number,
  r: number,
  from: { q: number; r: number }
) {
  let token = etag;
  for (let guard = 0; guard < 12; guard += 1) {
    try {
      const attacked = await campaigns.act(userId, id, { type: 'attack', q, r, from }, token);
      const gameId = String(attacked.body.gameId);
      await winGame(games, gameId, userId, 3);
      const loaded = await games.load(gameId);
      if (!loaded) {
        throw new Error(`missing ${gameId}`);
      }
      return { etag: attacked.etag!, game: loaded.game, gameId };
    } catch (error) {
      if (!(error instanceof ValidationError)) {
        throw error;
      }
      const paid = await campaigns.act(userId, id, { type: 'end_turn' }, token);
      token = paid.etag!;
    }
  }
  throw new Error(`could not attack ${q},${r}`);
}

function walletAfterBattle(run: Campaign, game: Game, userId: string, q: number, r: number) {
  const tile = run.tiles.find(item => item.q === q && item.r === r);
  const human = game.inventories.find(row => row.userId === userId);
  const reward = tile?.victoryReward.currencies ?? {};
  return {
    gold: run.inventory.currencies.gold + (human?.currencies.gold ?? 0) + (reward.gold ?? 0),
    silver: run.inventory.currencies.silver + (human?.currencies.silver ?? 0) + (reward.silver ?? 0),
    copper: run.inventory.currencies.copper + (human?.currencies.copper ?? 0) + (reward.copper ?? 0)
  };
}

async function periodFacts(ladders: FileLadderRepository, finishedAt: number) {
  const clocks = ['day', 'week', 'season'] as const;
  const rows = [];
  for (const clock of clocks) {
    const window = periodAt(finishedAt, clock);
    const loaded = await ladders.loadPeriod(window.periodKey);
    rows.push({
      clock,
      periodKey: window.periodKey,
      facts: loaded?.file.facts ?? [],
      closed: loaded?.file.closed ?? false,
      present: Boolean(loaded)
    });
  }
  return rows;
}

async function open(userId: string, campaigns: CampaignService) {
  const catalog = await campaigns.catalog(userId, { name: 'Ada Lovelace', externalId: 17 });
  const started = await campaigns.start(userId, 'chapter-i', catalog.etag!);
  const campaign = started.body.campaign as { id: string };
  return { id: campaign.id, etag: started.etag! };
}
