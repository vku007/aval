import { Campaign, type BattleOutcome, type CampaignOrigin } from '../../domain/campaign/Campaign.js';
import type { CampaignDefinition } from '../../domain/campaign/CampaignDefinition.js';
import { buildChapterDefinition } from '../../domain/campaign/ChapterDefinitionBuilder.js';
import {
  chapterErrors,
  checkChapterSettings,
  safeParseChapterFile
} from '../../domain/campaign/ChapterSettingsSchema.js';
import { assertSupportedNpcAlgorithm } from '../../domain/campaign/Garrison.js';
import { findDefinition, listDefinitions } from '../../domain/campaign/CampaignRegistry.js';
import { toCampaignView } from '../../domain/campaign/CampaignView.js';
import { turnCapsOf } from '../../domain/campaign/Tile.js';
import { User } from '../../domain/entity/User.js';
import { etagsEqual } from '../../shared/etag.js';
import { ConflictError, NotFoundError, PreconditionFailedError, ValidationError } from '../../shared/errors/index.js';
import { Logger } from '../../shared/logging/Logger.js';
import { RoundsLength } from '../../domain/value-object/RoundsLength.js';
import type { CampaignAction } from '../dto/campaign/campaignSchemas.js';
import { battleHasStarted, playAutobattle } from '../campaign/Autobattle.js';
import { applyLoadedGame, repairCampaign } from '../campaign/Repair.js';
import type { IUserRepository } from './UserService.js';
import type { CampaignBattleSink, CampaignGamePort } from './CampaignGamePort.js';
import { GameStatus } from '../../domain/value-object/GameStatus.js';
import type { Game } from '../../domain/entity/Game.js';
import { foldBoard, type VictoryFact } from '../../domain/ladder/Board.js';
import type { FinishNotice } from '../../domain/ladder/FinishNotice.js';
import { holdsMastery, masteryGrants } from '../../domain/ladder/Mastery.js';
import { periodAt, type Clock } from '../../domain/ladder/Period.js';
import type { PeriodFile } from '../../domain/ladder/PeriodFile.js';
import { topPercent } from '../../domain/ladder/Rank.js';
import { applyFact, gapToNextMetal, type PersonalBests } from '../../domain/player/PersonalBests.js';
import type { PlayerInventory } from '../../domain/player/PlayerInventory.js';
import { medalId, PlayerMedal } from '../../domain/player/PlayerMedal.js';

export interface CampaignHttpResult {
  body: Record<string, unknown>;
  etag?: string;
}

/** Period reads and fact appends. File and S3 ladder repositories both match this. */
export interface LadderRepository {
  loadPeriod(periodKey: string): Promise<{ file: PeriodFile; etag: string } | null>;
  appendFact(
    periodKey: string,
    clock: Clock,
    endAt: number,
    fact: VictoryFact
  ): Promise<{ file: PeriodFile; etag: string; skipped: boolean }>;
}

interface ProfileSeed {
  name: string;
  externalId: number;
}

/**
 * Loads and saves campaigns through the user repository.
 * The game document is touched only for Attack, Autobattle, and resolution.
 */
export class CampaignService implements CampaignBattleSink {
  constructor(
    private readonly users: IUserRepository,
    private readonly games: CampaignGamePort,
    private readonly ladders: LadderRepository,
    private readonly logger: Logger
  ) {}

  async catalog(userId: string, profile: ProfileSeed): Promise<CampaignHttpResult> {
    const user = await this.ensureUser(userId, profile);
    const repaired = await this.repairAll(user, user.metadata?.etag);
    return { body: this.catalogBody(repaired), etag: repaired.metadata?.etag };
  }

  async start(userId: string, definitionId: string, ifMatch: string): Promise<CampaignHttpResult> {
    const loaded = await this.requireUser(userId);
    const definition = findDefinition(definitionId);
    if (!definition) {
      throw new NotFoundError(`Campaign definition '${definitionId}' not found`);
    }
    const user = await this.repairAll(loaded, ifMatch);
    const token = user === loaded ? ifMatch : (user.metadata?.etag ?? ifMatch);
    return this.commit(user, definition, token);
  }

  async startFromFile(userId: string, settings: unknown, ifMatch: string): Promise<CampaignHttpResult> {
    const parsed = safeParseChapterFile(settings);
    if (!parsed.ok) {
      throw new ValidationError(parsed.issues[0]?.message ?? 'Invalid chapter settings');
    }
    const chapter = parsed.settings;
    if (chapter.id !== 'chapter-i') {
      throw new ValidationError('Campaign file must be Chapter I');
    }
    if (JSON.stringify(chapter).length > CAMPAIGN_FILE_LIMIT) {
      throw new ValidationError('Campaign file is too large');
    }
    const errors = chapterErrors(checkChapterSettings(chapter));
    if (errors.length > 0) {
      throw new ValidationError(errors[0].message);
    }
    const definition = buildChapterDefinition(chapter);
    const loaded = await this.requireUser(userId);
    const user = await this.repairAll(loaded, ifMatch);
    const token = user === loaded ? ifMatch : (user.metadata?.etag ?? ifMatch);
    return this.commit(user, definition, token, { replaceStarted: true, origin: 'file' });
  }

  private async commit(
    user: User,
    definition: CampaignDefinition,
    ifMatch: string,
    options?: { replaceStarted?: boolean; origin?: CampaignOrigin }
  ): Promise<CampaignHttpResult> {
    const now = Date.now();
    let current = user;
    let token = ifMatch;
    let campaigns = current.campaigns;
    const existing = campaigns.find(campaign => campaign.definitionId === definition.id && campaign.status === 'started');
    if (existing) {
      if (!options?.replaceStarted) {
        throw new ConflictError('This campaign is already started');
      }
      const superseded = existing.supersede(now);
      const settled = await this.settleFinish(current, superseded, token);
      current = settled.user;
      token = current.metadata?.etag ?? token;
      campaigns = current.campaigns;
    }
    const created = Campaign.start(definition, now, newId('campaign'), options?.origin ?? 'published');
    const saved = await this.users.save(
      current.withCampaigns([...campaigns, created]),
      { ifMatch: token }
    );
    return { body: { campaign: toCampaignView(created) }, etag: saved.metadata?.etag };
  }

  async get(userId: string, campaignId: string): Promise<CampaignHttpResult> {
    const user = await this.requireUser(userId);
    const campaign = this.requireCampaign(user, campaignId);
    const repaired = await repairCampaign(campaign, this.games, this.logger, Date.now());
    if (repaired === campaign) {
      return { body: campaignBody(campaign), etag: user.metadata?.etag };
    }
    const saved = await this.saveTransition(user, campaign, repaired, user.metadata?.etag);
    return { body: campaignBody(saved.campaign), etag: saved.user.metadata?.etag };
  }

  async act(userId: string, campaignId: string, action: CampaignAction, ifMatch: string): Promise<CampaignHttpResult> {
    if (action.type === 'attack') {
      return this.attack(userId, campaignId, action.q, action.r, action.from, ifMatch);
    }
    if (action.type === 'autobattle') {
      return this.autobattle(userId, campaignId, ifMatch);
    }
    if (action.type === 'cancel_attack') {
      return this.cancelAttack(userId, campaignId, ifMatch);
    }
    const user = await this.requireUser(userId);
    const campaign = this.requireCampaign(user, campaignId);
    const repaired = await repairCampaign(campaign, this.games, this.logger, Date.now());
    const now = Date.now();
    let next = repaired;
    let extra: Record<string, unknown> = {};
    if (action.type === 'end_turn') {
      next = repaired.endTurn(now);
    } else if (action.type === 'dig') {
      next = repaired.dig(action.q, action.r, now);
    } else if (action.type === 'search') {
      const searched = repaired.search(action.q, action.r, now);
      next = searched.campaign;
      extra = { found: searched.found };
      if (searched.lost) {
        extra.lost = searched.lost;
      }
    } else if (action.type === 'increase_mines') {
      next = repaired.increaseMines(action.q, action.r, now);
    } else if (action.type === 'buy') {
      next = repaired.buy(action.item, action.amount, now);
    } else if (action.type === 'buy_cart') {
      next = repaired.buyCart(action.lines, now);
    } else if (action.type === 'leave') {
      next = repaired.leave(now);
    } else {
      throw new ValidationError('Invalid action');
    }
    const saved = await this.saveTransition(user, repaired, next, ifMatch);
    return { body: { campaign: toCampaignView(saved.campaign), ...extra }, etag: saved.user.metadata?.etag };
  }

  async finishExternal(userId: string, campaignId: string, ifMatch: string): Promise<CampaignHttpResult> {
    const user = await this.requireUser(userId);
    const campaign = this.requireCampaign(user, campaignId);
    const repaired = await repairCampaign(campaign, this.games, this.logger, Date.now());
    const next = repaired.finishExternal(Date.now());
    const saved = await this.saveTransition(user, repaired, next, ifMatch);
    return { body: { campaign: toCampaignView(saved.campaign) }, etag: saved.user.metadata?.etag };
  }

  async resolveFromGame(game: Game): Promise<void> {
    if (!game.campaignId) {
      return;
    }
    const userId = game.usersIds[0];
    const user = await this.users.findById(userId);
    if (!user) {
      this.logger.warn('Campaign user missing for battle resolution', { userId, campaignId: game.campaignId });
      return;
    }
    const campaign = user.campaigns.find(item => item.id === game.campaignId);
    if (!campaign) {
      this.logger.warn('Campaign instance missing for battle resolution', { userId, campaignId: game.campaignId });
      return;
    }
    const applied = applyLoadedGame(campaign, game, Date.now());
    if (applied.campaign === campaign) {
      return;
    }
    await this.saveTransition(user, campaign, applied.campaign, user.metadata?.etag);
  }

  private async attack(
    userId: string,
    campaignId: string,
    q: number,
    r: number,
    from: { q: number; r: number } | undefined,
    ifMatch: string
  ): Promise<CampaignHttpResult> {
    const user = await this.requireUser(userId);
    const campaign = this.requireCampaign(user, campaignId);
    const repaired = await repairCampaign(campaign, this.games, this.logger, Date.now());
    const now = Date.now();
    const begun = repaired.beginAttack(q, r, from, newId('attack'), newSeed(), now);
    const battle = begun.activeBattle;
    const tile = begun.tiles.find(item => item.q === q && item.r === r);
    if (!battle || !tile?.rounds || !tile.difficulty || !tile.garrison) {
      throw new ValidationError('That tile cannot be attacked');
    }
    assertSupportedNpcAlgorithm(tile.garrison.npcAlgorithmId);
    const saved = await this.users.save(this.replace(user, begun), { ifMatch });
    let gameId: string;
    try {
      const created = await this.games.createBattle({
        userId,
        campaignId: begun.id,
        attackId: battle.attackId,
        seed: battle.battleSeed,
        tile: { q, r },
        rounds: tile.rounds === 'BO7' ? RoundsLength.BO7 : RoundsLength.BO5,
        levelName: tile.difficulty,
        title: begun.title,
        humanItems: battle.committedItems ?? battle.wager ?? {},
        npcItems: tile.garrison.inventory.items,
        npcCurrencies: tile.garrison.inventory.currencies,
        npcAlgorithmId: tile.garrison.npcAlgorithmId,
        ...turnCapsOf(begun.rules)
      });
      gameId = created.gameId;
    } catch (error) {
      try {
        const refunded = begun.refundOpenAttack(Date.now());
        await this.users.save(this.replace(saved, refunded), { ifMatch: saved.metadata?.etag });
      } catch (refundError: any) {
        this.logger.error('Failed to refund an attack whose game was not stored', {
          campaignId: begun.id,
          error: refundError?.message
        });
      }
      throw error;
    }
    const attached = begun.attachGame(gameId, Date.now());
    const savedGame = await this.users.save(this.replace(saved, attached), { ifMatch: saved.metadata?.etag });
    return {
      body: { campaign: toCampaignView(attached), gameId },
      etag: savedGame.metadata?.etag
    };
  }

  private async autobattle(userId: string, campaignId: string, ifMatch: string): Promise<CampaignHttpResult> {
    const user = await this.requireUser(userId);
    if (!etagMatches(ifMatch, user.metadata?.etag)) {
      throw new PreconditionFailedError('Campaign ETag mismatch');
    }
    const campaign = this.requireCampaign(user, campaignId);
    const repaired = await repairCampaign(campaign, this.games, this.logger, Date.now());
    const battle = repaired.activeBattle;
    if (!battle?.gameId) {
      throw new ConflictError('No open battle');
    }
    const loaded = await this.games.load(battle.gameId);
    if (!loaded || (loaded.game.status !== GameStatus.Created && loaded.game.status !== GameStatus.Started)) {
      throw new ConflictError('No open battle');
    }
    if (battleHasStarted(loaded.game)) {
      throw new ConflictError('The battle already has a move');
    }
    const played = playAutobattle(loaded.game);
    await this.games.save(played, loaded.etag);
    const applied = applyLoadedGame(repaired, played, Date.now());
    const saved = await this.saveTransition(user, repaired, applied.campaign, ifMatch);
    const body: Record<string, unknown> = { campaign: toCampaignView(saved.campaign) };
    if (applied.outcome) {
      body.battleOutcome = toBattleOutcome(applied.outcome);
    }
    return { body, etag: saved.user.metadata?.etag };
  }

  private async cancelAttack(userId: string, campaignId: string, ifMatch: string): Promise<CampaignHttpResult> {
    const user = await this.requireUser(userId);
    if (!etagMatches(ifMatch, user.metadata?.etag)) {
      throw new PreconditionFailedError('Campaign ETag mismatch');
    }
    const campaign = this.requireCampaign(user, campaignId);
    const repaired = await repairCampaign(campaign, this.games, this.logger, Date.now());
    const battle = repaired.activeBattle;
    if (!battle?.gameId) {
      throw new ConflictError('No open battle');
    }
    const loaded = await this.games.load(battle.gameId);
    if (!loaded || (loaded.game.status !== GameStatus.Created && loaded.game.status !== GameStatus.Started)) {
      throw new ConflictError('No open battle');
    }
    if (battleHasStarted(loaded.game)) {
      throw new ConflictError('The battle already has a move');
    }
    loaded.game.setStatus(GameStatus.Broken);
    await this.games.save(loaded.game, loaded.etag);
    const applied = applyLoadedGame(repaired, loaded.game, Date.now());
    const saved = await this.saveTransition(user, repaired, applied.campaign, ifMatch);
    return { body: { campaign: toCampaignView(saved.campaign) }, etag: saved.user.metadata?.etag };
  }

  private async repairAll(user: User, ifMatch: string | undefined): Promise<User> {
    let current = user;
    let token = ifMatch;
    let pending = false;
    for (const id of user.campaigns.map(campaign => campaign.id)) {
      const campaign = current.campaigns.find(item => item.id === id);
      if (!campaign) {
        continue;
      }
      const repaired = await repairCampaign(campaign, this.games, this.logger, Date.now());
      if (repaired === campaign) {
        continue;
      }
      if (campaign.status === 'started' && repaired.status === 'finished') {
        const settled = await this.settleFinish(current, repaired, token);
        current = settled.user;
        token = current.metadata?.etag;
        pending = false;
      } else {
        current = this.replace(current, repaired);
        pending = true;
      }
    }
    if (pending) {
      current = await this.users.save(current, { ifMatch: token });
    }
    return current;
  }

  /**
   * Persist a campaign change. A started → finished transition is settled first:
   * open period files, then one user write that banks the coins and stores the notice.
   */
  private async saveTransition(
    user: User,
    before: Campaign,
    next: Campaign,
    ifMatch: string | undefined
  ): Promise<{ user: User; campaign: Campaign }> {
    if (before.status === 'started' && next.status === 'finished') {
      return this.settleFinish(user, next, ifMatch);
    }
    const saved = await this.users.save(this.replace(user, next), { ifMatch });
    return { user: saved, campaign: next };
  }

  /**
   * One finish settlement. The campaign is already finished and its score is frozen.
   * Period appends run before the user save. A closed clock is skipped. A 412 reloads
   * the user once and reapplies the credit onto that document.
   */
  private async settleFinish(
    user: User,
    campaign: Campaign,
    ifMatch: string | undefined
  ): Promise<{ user: User; campaign: Campaign }> {
    if (campaign.ladder) {
      return { user, campaign };
    }
    const gold = campaign.inventory.currencies.gold ?? 0;
    const silver = campaign.inventory.currencies.silver ?? 0;
    const fact = victoryFact(user, campaign);
    const appended = fact
      ? await this.appendVictory(fact)
      : { skippedClocks: [] as Clock[], weekly: undefined as FinishNotice['weekly'] };
    const notice = buildNotice(user, gold, silver, fact, appended.skippedClocks, appended.weekly);
    const banked = campaign.bankCoins(notice);
    try {
      const saved = await this.users.save(this.creditFinish(user, banked, gold, silver, fact), { ifMatch });
      return { user: saved, campaign: banked };
    } catch (error) {
      if (!(error instanceof PreconditionFailedError)) {
        throw error;
      }
      if (!ifMatch || !user.metadata?.etag || !etagsEqual(ifMatch, user.metadata.etag)) {
        throw error;
      }
      const reloaded = await this.users.findById(user.id);
      if (!reloaded) {
        throw error;
      }
      const existing = reloaded.campaigns.find(item => item.id === campaign.id);
      if (existing?.ladder) {
        return { user: reloaded, campaign: existing };
      }
      const again = campaign.bankCoins(notice);
      const saved = await this.users.save(
        this.creditFinish(reloaded, again, gold, silver, fact),
        { ifMatch: reloaded.metadata?.etag }
      );
      return { user: saved, campaign: again };
    }
  }

  private async appendVictory(fact: VictoryFact): Promise<{ skippedClocks: Clock[]; weekly?: FinishNotice['weekly'] }> {
    const skippedClocks: Clock[] = [];
    let weekly: FinishNotice['weekly'];
    for (const clock of ['day', 'week', 'season'] as const) {
      const window = periodAt(fact.finishedAt, clock);
      const before = clock === 'week'
        ? await this.chapterScorePercent(window.periodKey, fact.definitionId, fact.playerId)
        : undefined;
      const appended = await this.ladders.appendFact(window.periodKey, clock, window.endAt, fact);
      if (appended.skipped) {
        skippedClocks.push(clock);
        continue;
      }
      if (clock !== 'week') {
        continue;
      }
      const after = scorePercent(appended.file.facts, fact.definitionId, fact.playerId);
      if (after === undefined) {
        continue;
      }
      weekly = before === undefined ? { after } : { before, after };
    }
    return { skippedClocks, weekly };
  }

  private async chapterScorePercent(
    periodKey: string,
    definitionId: string,
    playerId: string
  ): Promise<number | undefined> {
    const loaded = await this.ladders.loadPeriod(periodKey);
    if (!loaded) {
      return undefined;
    }
    return scorePercent(loaded.file.facts, definitionId, playerId);
  }

  private creditFinish(
    user: User,
    banked: Campaign,
    gold: number,
    silver: number,
    fact: VictoryFact | undefined
  ): User {
    let inventory = user.inventory.addCoins({ gold, silver });
    let bests = user.personalBests;
    if (fact) {
      inventory = grantVictoryMedals(inventory, banked, fact);
      bests = applyFact(bests, fact);
    }
    return this.replace(user, banked).withInventory(inventory).withPersonalBests(bests);
  }

  private catalogBody(user: User): Record<string, unknown> {
    return {
      definitions: listDefinitions().map(definition => {
        const runs = user.campaigns.filter(campaign => campaign.definitionId === definition.id);
        const active = runs.find(campaign => campaign.status === 'started');
        const history = runs
          .filter(campaign => campaign.status === 'finished')
          .sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0))
          .map(campaign => {
            const entry: Record<string, unknown> = {
              instanceId: campaign.id,
              finishedAt: campaign.finishedAt,
              finishReason: campaign.finishReason,
              score: campaign.score ?? null
            };
            if (campaign.ladder) {
              entry.coins = campaign.ladder.coins;
              entry.medal = campaign.ladder.medal;
              entry.mastery = campaign.ladder.mastery;
            }
            return entry;
          });
        const totals = history
          .map(row => row.score?.total)
          .filter((total): total is number => typeof total === 'number');
        const row: Record<string, unknown> = {
          id: definition.id,
          title: definition.title,
          goal: definition.goal,
          currentStatus: active ? 'started' : 'not_started',
          bestScore: totals.length > 0 ? Math.max(...totals) : null,
          history
        };
        if (active) {
          row.instanceId = active.id;
        }
        return row;
      })
    };
  }

  private async ensureUser(userId: string, profile: ProfileSeed): Promise<User> {
    const existing = await this.users.findById(userId);
    if (existing) {
      return existing;
    }
    try {
      return await this.users.save(User.create(userId, profile.name, profile.externalId), { ifNoneMatch: '*' });
    } catch (error) {
      if (error instanceof ConflictError) {
        const again = await this.users.findById(userId);
        if (again) {
          return again;
        }
      }
      throw error;
    }
  }

  private async requireUser(userId: string): Promise<User> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new NotFoundError(`User '${userId}' not found`);
    }
    return user;
  }

  private requireCampaign(user: User, campaignId: string): Campaign {
    const campaign = user.campaigns.find(item => item.id === campaignId);
    if (!campaign) {
      throw new NotFoundError(`Campaign '${campaignId}' not found`);
    }
    return campaign;
  }

  private replace(user: User, campaign: Campaign): User {
    const campaigns = user.campaigns.some(item => item.id === campaign.id)
      ? user.campaigns.map(item => item.id === campaign.id ? campaign : item)
      : [...user.campaigns, campaign];
    return user.withCampaigns(campaigns);
  }
}

const RECORD_METRICS = ['time', 'score', 'silver', 'copper'] as const;

function victoryFact(user: User, campaign: Campaign): VictoryFact | undefined {
  if (campaign.origin !== 'published' || campaign.finishReason !== 'victory') {
    return undefined;
  }
  const score = campaign.score;
  if (!score || campaign.finishedAt === undefined) {
    return undefined;
  }
  return {
    instanceId: campaign.id,
    playerId: user.id,
    name: user.name,
    definitionId: campaign.definitionId,
    finishedAt: campaign.finishedAt,
    total: score.total,
    turns: score.turns,
    victories: score.victories,
    silver: score.silver,
    copper: score.copper
  };
}

function buildNotice(
  user: User,
  gold: number,
  silver: number,
  fact: VictoryFact | undefined,
  skippedClocks: Clock[],
  weekly: FinishNotice['weekly']
): FinishNotice {
  if (!fact) {
    return {
      coins: { gold, silver },
      medal: false,
      mastery: [],
      records: [],
      skippedClocks: []
    };
  }
  const definition = findDefinition(fact.definitionId);
  const held = user.inventory.medals;
  const grants = definition ? masteryGrants(definition, fact, held) : [];
  const before = user.personalBests;
  const after = applyFact(before, fact);
  const granted = new Set(grants.map(grant => grant.metric));
  const records: FinishNotice['records'] = [];
  if (definition) {
    for (const metric of RECORD_METRICS) {
      if (granted.has(metric) || !markChanged(before, after, fact.definitionId, metric)) {
        continue;
      }
      const mark = after[fact.definitionId]?.[metric];
      if (!mark) {
        continue;
      }
      const gap = gapToNextMetal(after, definition, metric, held);
      records.push({
        metric,
        value: mark.value,
        gap: gap ? gap.gap : null,
        madeOf: gap ? gap.madeOf : null
      });
    }
  }
  const notice: FinishNotice = {
    coins: { gold, silver },
    medal: true,
    mastery: grants.map(grant => ({
      metric: grant.metric,
      madeOf: grant.madeOf,
      threshold: grant.threshold
    })),
    records,
    skippedClocks
  };
  if (weekly) {
    notice.weekly = weekly;
  }
  return notice;
}

function markChanged(
  before: PersonalBests,
  after: PersonalBests,
  definitionId: string,
  metric: (typeof RECORD_METRICS)[number]
): boolean {
  const previous = before[definitionId]?.[metric];
  const next = after[definitionId]?.[metric];
  if (!next) {
    return false;
  }
  if (!previous) {
    return true;
  }
  return previous.value !== next.value
    || previous.instanceId !== next.instanceId
    || previous.finishedAt !== next.finishedAt;
}

function scorePercent(facts: readonly VictoryFact[], definitionId: string, playerId: string): number | undefined {
  const rows = foldBoard(facts, `score/chapter/${definitionId}`);
  const row = rows.find(item => item.playerId === playerId);
  if (!row) {
    return undefined;
  }
  return topPercent(row.rank, rows.length);
}

function grantVictoryMedals(inventory: PlayerInventory, campaign: Campaign, fact: VictoryFact): PlayerInventory {
  const notice = campaign.ladder;
  if (!notice?.medal) {
    return inventory;
  }
  let next = inventory;
  const id = medalId(campaign.id);
  const hasCampaignMedal = next.medals.some(medal =>
    medal.id === id || (medal.source.type === 'campaign' && medal.source.instanceId === campaign.id)
  );
  if (!hasCampaignMedal) {
    next = next.addMedal(new PlayerMedal(id, 'Silver', 1, fact.finishedAt, {
      type: 'campaign',
      definitionId: campaign.definitionId,
      instanceId: campaign.id
    }));
  }
  for (const grant of notice.mastery) {
    const masteryId = medalId(`${campaign.id}-${grant.metric}-${grant.madeOf}`);
    const held = next.medals.some(medal => medal.id === masteryId)
      || holdsMastery(next.medals, campaign.definitionId, grant.metric, grant.madeOf);
    if (held) {
      continue;
    }
    next = next.addMedal(new PlayerMedal(masteryId, grant.madeOf, 1, fact.finishedAt, {
      type: 'mastery',
      definitionId: campaign.definitionId,
      metric: grant.metric,
      threshold: grant.threshold
    }));
  }
  return next;
}

function toBattleOutcome(outcome: BattleOutcome): BattleOutcome {
  return outcome;
}

function campaignBody(campaign: Campaign): Record<string, unknown> {
  const body: Record<string, unknown> = { campaign: toCampaignView(campaign) };
  if (campaign.lastBattleOutcome) {
    body.battleOutcome = campaign.lastBattleOutcome;
  }
  return body;
}

function etagMatches(header: string, stored: string | undefined): boolean {
  if (!stored) {
    return false;
  }
  return etagsEqual(header, stored);
}

const CAMPAIGN_FILE_LIMIT = 65536;

function newId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

function newSeed(): number {
  return Math.floor(Math.random() * 0x100000000);
}
