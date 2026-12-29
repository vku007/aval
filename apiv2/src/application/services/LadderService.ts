import type { CampaignDefinition, MasteryMetric, MasteryMetals } from '../../domain/campaign/CampaignDefinition.js';
import { findDefinition, listDefinitions } from '../../domain/campaign/CampaignRegistry.js';
import type { User } from '../../domain/entity/User.js';
import { foldBoard, type BoardRow, type VictoryFact } from '../../domain/ladder/Board.js';
import { isRewarded, rewardedBoardIds } from '../../domain/ladder/Boards.js';
import { holdsMastery } from '../../domain/ladder/Mastery.js';
import { periodAt, previousPeriod, type Clock } from '../../domain/ladder/Period.js';
import type { PeriodFile, PeriodResult } from '../../domain/ladder/PeriodFile.js';
import { bracketFor, neighborWindow, topPercent, type ShownRow } from '../../domain/ladder/Rank.js';
import {
  bestStanding,
  boardChase,
  closestChase,
  type Chase,
  type OpenBoard,
  type Standing
} from '../../domain/ladder/Standing.js';
import type { PlayerInventory, ValuableMedal } from '../../domain/player/PlayerInventory.js';
import { medalId, PlayerMedal } from '../../domain/player/PlayerMedal.js';
import { ConflictError, NotFoundError, PreconditionFailedError, ValidationError } from '../../shared/errors/index.js';

const CLOCKS: readonly Clock[] = ['day', 'week', 'season'];
const METRICS: readonly MasteryMetric[] = ['time', 'score', 'silver', 'copper'];
const OTHER_GRANT_LIMIT = 25;
const OTHER_GRANT_CONCURRENCY = 5;
const GRANT_BUDGET_MS = 8_000;
const CLOSE_STEPS = 8;

export interface LadderUserRepository {
  findById(id: string): Promise<User | null>;
  save(user: User, opts?: { ifMatch?: string }): Promise<User>;
}

export interface LadderPeriodRepository {
  loadPeriod(periodKey: string): Promise<{ file: PeriodFile; etag: string } | null>;
  savePeriod(file: PeriodFile, etag?: string): Promise<{ file: PeriodFile; etag: string }>;
  loadHistory(playerId: string): Promise<{ rows: PeriodResult[]; etag: string } | null>;
  saveHistory(playerId: string, rows: PeriodResult[], etag?: string): Promise<{ rows: PeriodResult[]; etag: string }>;
}

export interface LadderActivity {
  count: number;
  topPercent: number | null;
  tied: boolean;
  resetAt: number;
}

export interface LadderSummary {
  serverNow: number;
  standing: Standing | null;
  closestChase: Chase;
  weeklyChase: Chase;
  activity: LadderActivity;
  valuableMedal: ValuableMedal | null;
}

export interface RecordRow {
  metric: MasteryMetric;
  you: number | null;
  seasonBest: number | null;
  tied: boolean;
  goldAt: number | null;
  silverAt: number | null;
  held: 'Gold' | 'Silver' | null;
}

export interface ChapterWeekly {
  topPercent: number;
  rank: number;
  n: number;
  tied: boolean;
  resetAt: number;
  chase: Chase | null;
}

export interface LadderChapter {
  serverNow: number;
  records: RecordRow[];
  weekly: ChapterWeekly | null;
  weeklyResetAt?: number;
}

export interface LadderBoard {
  resetAt: number;
  serverNow: number;
  rank: number | null;
  n: number;
  topPercent: number | null;
  tied: boolean;
  value: number | null;
  rewarded: boolean;
  chase: Chase | null;
  neighbors: ShownRow[];
}

export interface LadderRecords {
  serverNow: number;
  period: Clock;
  records: RecordRow[];
}

export type MeltBody = { medalId: string } | { stack: string; count: number };

export interface MeltResult {
  inventory: ReturnType<PlayerInventory['toJSON']>;
  etag: string;
}

interface Held {
  file: PeriodFile;
  etag: string;
}

interface GrantRef {
  fileIndex: number;
  resultIndex: number;
}

/**
 * Ladder reads close elapsed periods before building a response.
 * History and inventory are always the caller's.
 */
export class LadderService {
  private readonly now: () => number;

  constructor(
    private readonly users: LadderUserRepository,
    private readonly ladders: LadderPeriodRepository,
    options?: { now?: () => number }
  ) {
    this.now = options?.now ?? Date.now;
  }

  async summary(userId: string): Promise<LadderSummary> {
    const now = this.now();
    await this.close(userId, now);
    const user = await this.users.findById(userId);
    const boards = await this.openRewardedBoards(now);
    const weekEnd = periodAt(now, 'week').endAt;
    const weekScore = boards.find(board => board.clock === 'week' && board.boardId === 'score/global');
    const dayCampaigns = boards.find(board => board.clock === 'day' && board.boardId === 'campaigns/global');
    const chased = weekScore ? boardChase(userId, weekScore) : null;
    return {
      serverNow: now,
      standing: bestStanding(userId, boards),
      closestChase: closestChase(userId, boards, weekEnd),
      weeklyChase: chased ?? emptyChase(weekEnd),
      activity: activityOf(dayCampaigns, userId, periodAt(now, 'day').endAt),
      valuableMedal: user ? user.inventory.mostValuable() : null
    };
  }

  async chapter(userId: string, definitionId: string): Promise<LadderChapter> {
    const now = this.now();
    await this.close(userId, now);
    const definition = this.requireDefinition(definitionId);
    const user = await this.users.findById(userId);
    const season = periodAt(now, 'season');
    const seasonFile = await this.ladders.loadPeriod(season.periodKey);
    const week = periodAt(now, 'week');
    const weekFile = await this.ladders.loadPeriod(week.periodKey);
    const records = this.recordRows(userId, user, definition, seasonFile?.file.facts ?? []);
    const weekly = this.weeklyScore(userId, definitionId, weekFile?.file.facts ?? [], week.endAt);
    if (!weekly) {
      return { serverNow: now, records, weekly, weeklyResetAt: week.endAt };
    }
    return { serverNow: now, records, weekly };
  }

  async board(userId: string, boardId: string, period: Clock = 'week'): Promise<LadderBoard> {
    const now = this.now();
    await this.close(userId, now);
    const window = periodAt(now, period);
    const loaded = await this.ladders.loadPeriod(window.periodKey);
    const rows = this.foldKnown(loaded?.file.facts ?? [], boardId);
    const mine = rows.find(row => row.playerId === userId);
    const n = rows.length;
    const rewarded = isRewarded(boardId, period);
    const open = standingBoard(boardId, period, window.endAt, rows);
    return {
      resetAt: window.endAt,
      serverNow: now,
      rank: mine ? mine.rank : null,
      n,
      topPercent: mine ? topPercent(mine.rank, n) : null,
      tied: mine ? sharedRank(rows, mine.rank, userId) : false,
      value: mine ? mine.value : null,
      rewarded,
      chase: rewarded && mine ? boardChase(userId, open) : null,
      neighbors: neighborWindow(rows, userId)
    };
  }

  async records(userId: string, definitionId: string, period: Clock = 'season'): Promise<LadderRecords> {
    const now = this.now();
    await this.close(userId, now);
    const definition = this.requireDefinition(definitionId);
    const user = await this.users.findById(userId);
    const window = periodAt(now, period);
    const loaded = await this.ladders.loadPeriod(window.periodKey);
    return {
      serverNow: now,
      period,
      records: this.recordRows(userId, user, definition, loaded?.file.facts ?? [])
    };
  }

  async history(userId: string): Promise<PeriodResult[]> {
    const now = this.now();
    await this.close(userId, now);
    const loaded = await this.ladders.loadHistory(userId);
    return [...(loaded?.rows ?? [])].sort(byHistory);
  }

  /** Stored inventory for the caller. Does not close a period. */
  async inventory(userId: string): Promise<MeltResult> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new NotFoundError(`User '${userId}' not found`);
    }
    return {
      inventory: user.inventory.toJSON(),
      etag: user.metadata?.etag ?? ''
    };
  }

  async melt(userId: string, body: MeltBody, ifMatch: string): Promise<MeltResult> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new NotFoundError(`User '${userId}' not found`);
    }
    const saved = await this.users.save(user.withInventory(meltInventory(user.inventory, body)), { ifMatch });
    return {
      inventory: saved.inventory.toJSON(),
      etag: saved.metadata?.etag ?? ''
    };
  }

  private async close(callerId: string, now: number): Promise<void> {
    const definitionIds = listDefinitions().map(definition => definition.id);
    const started = Date.now();
    const groups = await Promise.all(CLOCKS.map(clock => this.closeClock(clock, definitionIds, now)));
    await this.grantAll(callerId, groups.flat(), now, started);
  }

  private async closeClock(clock: Clock, definitionIds: readonly string[], now: number): Promise<Held[]> {
    const windows = [];
    let window = previousPeriod(periodAt(now, clock));
    for (let step = 0; step < CLOSE_STEPS; step += 1) {
      windows.push(window);
      window = previousPeriod(window);
    }
    const loadedList = await Promise.all(windows.map(item => this.ladders.loadPeriod(item.periodKey)));
    const files: Held[] = [];
    for (const loaded of loadedList) {
      if (loaded && needsClose(loaded.file, now)) {
        const saved = await this.persistClosure(loaded, definitionIds, now);
        if (saved.file.closed) files.push(saved);
      } else if (loaded?.file.closed) {
        files.push(loaded);
      }
    }
    return files;
  }

  private async persistClosure(loaded: Held, definitionIds: readonly string[], now: number): Promise<Held> {
    try {
      return await this.ladders.savePeriod(foldClosed(loaded.file, definitionIds), loaded.etag);
    } catch (error) {
      if (!isRetryable(error)) throw error;
    }
    const reloaded = await this.ladders.loadPeriod(loaded.file.periodKey);
    if (!reloaded) {
      throw new PreconditionFailedError(`Period '${loaded.file.periodKey}' not found`);
    }
    if (reloaded.file.closed || !needsClose(reloaded.file, now)) {
      return reloaded;
    }
    try {
      return await this.ladders.savePeriod(foldClosed(reloaded.file, definitionIds), reloaded.etag);
    } catch (error) {
      if (!isRetryable(error)) throw error;
      const third = await this.ladders.loadPeriod(loaded.file.periodKey);
      if (third?.file.closed) return third;
      throw error;
    }
  }

  private async grantAll(callerId: string, files: Held[], now: number, started: number): Promise<void> {
    const grantedRefs: GrantRef[] = [];
    const callerRefs = ungranted(files, result => result.playerId === callerId);
    if (callerRefs.length > 0) {
      const granted = await this.grantPlayer(callerId, callerRefs, files, now);
      if (granted) grantedRefs.push(...callerRefs);
    }
    const otherRefs = ungranted(files, result => result.playerId !== callerId).slice(0, OTHER_GRANT_LIMIT);
    const grouped = new Map<string, GrantRef[]>();
    for (const ref of otherRefs) {
      const result = files[ref.fileIndex]?.file.results[ref.resultIndex];
      if (!result) continue;
      const list = grouped.get(result.playerId);
      if (list) list.push(ref);
      else grouped.set(result.playerId, [ref]);
    }
    const others = [...grouped.entries()];
    await mapPool(others, OTHER_GRANT_CONCURRENCY, async ([playerId, refs]) => {
      if (Date.now() - started >= GRANT_BUDGET_MS) return;
      try {
        const granted = await this.grantPlayer(playerId, refs, files, now);
        if (granted) grantedRefs.push(...refs);
      } catch {
        // Leave this participant ungranted for the next read.
      }
    });
    if (grantedRefs.length > 0) await this.markGranted(files, grantedRefs);
  }

  private async grantPlayer(
    playerId: string,
    refs: readonly GrantRef[],
    files: readonly Held[],
    now: number
  ): Promise<boolean> {
    const results: PeriodResult[] = [];
    for (const ref of refs) {
      const result = files[ref.fileIndex]?.file.results[ref.resultIndex];
      if (result && !result.granted) results.push(result);
    }
    if (results.length === 0) return false;
    const existing = await this.users.findById(playerId);
    if (!existing) return false;
    await this.saveHistory(playerId, results);
    return this.saveUserMedals(playerId, results, now);
  }

  private async saveHistory(playerId: string, additions: readonly PeriodResult[]): Promise<void> {
    const write = async (): Promise<void> => {
      const loaded = await this.ladders.loadHistory(playerId);
      const rows = [...(loaded?.rows ?? [])];
      let changed = false;
      for (const result of additions) {
        if (rows.some(row => row.ladderId === result.ladderId && row.periodKey === result.periodKey)) continue;
        rows.push({ ...result });
        changed = true;
      }
      if (!changed && loaded) return;
      await this.ladders.saveHistory(playerId, rows, loaded?.etag);
    };
    try {
      await write();
    } catch (error) {
      if (!isRetryable(error)) throw error;
      await write();
    }
  }

  private async saveUserMedals(playerId: string, results: readonly PeriodResult[], now: number): Promise<boolean> {
    const write = async (): Promise<void> => {
      const loaded = await this.users.findById(playerId);
      if (!loaded) {
        throw new NotFoundError(`User '${playerId}' not found`);
      }
      const next = loaded.withInventory(withLadderMedals(loaded.inventory, results, now));
      const etag = loaded.metadata?.etag;
      await this.users.save(next, etag ? { ifMatch: etag } : undefined);
    };
    try {
      await write();
      return true;
    } catch (error) {
      if (!isPrecondition(error)) throw error;
    }
    try {
      await write();
      return true;
    } catch (error) {
      if (isPrecondition(error)) return false;
      throw error;
    }
  }

  private async markGranted(files: Held[], refs: readonly GrantRef[]): Promise<void> {
    const byFile = new Map<number, Set<number>>();
    for (const ref of refs) {
      const indexes = byFile.get(ref.fileIndex) ?? new Set<number>();
      indexes.add(ref.resultIndex);
      byFile.set(ref.fileIndex, indexes);
    }
    for (const [fileIndex, indexes] of byFile) {
      const held = files[fileIndex];
      if (!held) continue;
      const results = held.file.results.map((result, index) => {
        if (!indexes.has(index)) return result;
        return { ...result, granted: true };
      });
      files[fileIndex] = await this.saveGranted({ ...held.file, results }, held.etag);
    }
  }

  private async saveGranted(file: PeriodFile, etag: string): Promise<Held> {
    try {
      return await this.ladders.savePeriod(file, etag);
    } catch (error) {
      if (!isRetryable(error)) throw error;
    }
    const reloaded = await this.ladders.loadPeriod(file.periodKey);
    if (!reloaded) {
      throw new PreconditionFailedError(`Period '${file.periodKey}' not found`);
    }
    const results = reloaded.file.results.map(result => {
      const wanted = file.results.find(item => sameResult(item, result));
      return wanted?.granted ? { ...result, granted: true } : result;
    });
    const merged: PeriodFile = { ...reloaded.file, results };
    if (merged.results.every((result, index) => result.granted === reloaded.file.results[index]?.granted)) {
      return reloaded;
    }
    try {
      return await this.ladders.savePeriod(merged, reloaded.etag);
    } catch (error) {
      if (!isRetryable(error)) throw error;
      const again = await this.ladders.loadPeriod(file.periodKey);
      if (again) return again;
      throw error;
    }
  }

  private async openRewardedBoards(now: number): Promise<OpenBoard[]> {
    const definitionIds = listDefinitions().map(definition => definition.id);
    const boards: OpenBoard[] = [];
    for (const clock of CLOCKS) {
      const window = periodAt(now, clock);
      const loaded = await this.ladders.loadPeriod(window.periodKey);
      const facts = loaded?.file.facts ?? [];
      for (const boardId of rewardedBoardIds(clock, definitionIds)) {
        boards.push(standingBoard(boardId, clock, window.endAt, foldBoard(facts, boardId)));
      }
    }
    return boards;
  }

  private recordRows(
    userId: string,
    user: User | null,
    definition: CampaignDefinition,
    facts: readonly VictoryFact[]
  ): RecordRow[] {
    return METRICS.map(metric => {
      const rows = foldBoard(facts, `record/chapter/${definition.id}/${metric}`);
      const mine = rows.find(row => row.playerId === userId);
      const bar = definition.mastery?.[metric];
      return {
        metric,
        you: user?.personalBests[definition.id]?.[metric]?.value ?? null,
        seasonBest: mine ? mine.value : null,
        tied: mine ? sharedRank(rows, mine.rank, userId) : false,
        goldAt: metalAt(bar, 'gold'),
        silverAt: metalAt(bar, 'silver'),
        held: heldMetal(user?.inventory.medals ?? [], definition.id, metric)
      };
    });
  }

  private weeklyScore(
    userId: string,
    definitionId: string,
    facts: readonly VictoryFact[],
    resetAt: number
  ): ChapterWeekly | null {
    const boardId = `score/chapter/${definitionId}`;
    const rows = foldBoard(facts, boardId);
    const mine = rows.find(row => row.playerId === userId);
    if (!mine) return null;
    return {
      topPercent: topPercent(mine.rank, rows.length),
      rank: mine.rank,
      n: rows.length,
      tied: sharedRank(rows, mine.rank, userId),
      resetAt,
      chase: boardChase(userId, standingBoard(boardId, 'week', resetAt, rows))
    };
  }

  private requireDefinition(definitionId: string): CampaignDefinition {
    const definition = findDefinition(definitionId);
    if (!definition) {
      throw new NotFoundError(`Campaign definition '${definitionId}' not found`);
    }
    return definition;
  }

  private foldKnown(facts: readonly VictoryFact[], boardId: string): BoardRow[] {
    try {
      return foldBoard(facts, boardId);
    } catch (error) {
      if (error instanceof ValidationError && error.message.startsWith('Unknown board')) {
        throw new NotFoundError(`Board '${boardId}' not found`);
      }
      throw error;
    }
  }
}

function needsClose(file: PeriodFile, now: number): boolean {
  return !file.closed && now >= file.endAt && file.facts.length > 0;
}

function foldClosed(file: PeriodFile, definitionIds: readonly string[]): PeriodFile {
  const results: PeriodResult[] = [];
  for (const boardId of rewardedBoardIds(file.clock, definitionIds)) {
    const rows = foldBoard(file.facts, boardId);
    const n = rows.length;
    if (n < 1) continue;
    for (const row of rows) {
      const percent = topPercent(row.rank, n);
      results.push({
        playerId: row.playerId,
        ladderId: `${boardId}/${file.clock}`,
        periodKey: file.periodKey,
        endedAt: file.endAt,
        rank: row.rank,
        n,
        topPercent: percent,
        bracket: bracketFor(n, percent),
        granted: false
      });
    }
  }
  return {
    periodKey: file.periodKey,
    clock: file.clock,
    endAt: file.endAt,
    facts: file.facts,
    closed: true,
    results
  };
}

function withLadderMedals(inventory: PlayerInventory, results: readonly PeriodResult[], now: number): PlayerInventory {
  let next = inventory;
  for (const result of results) {
    if (!result.bracket) continue;
    if (holdsLadder(next, result.ladderId, result.periodKey)) continue;
    next = next.addMedal(ladderMedal(result, now));
  }
  return next;
}

function holdsLadder(inventory: PlayerInventory, ladderId: string, periodKey: string): boolean {
  return inventory.medals.some(medal => {
    return medal.source.type === 'ladder'
      && medal.source.ladderId === ladderId
      && medal.source.periodKey === periodKey;
  });
}

function ladderMedal(result: PeriodResult, now: number): PlayerMedal {
  if (!result.bracket) {
    throw new ValidationError('Ladder medal requires a bracket');
  }
  return new PlayerMedal(
    medalId(`${result.periodKey}-${result.ladderId}-${result.playerId}`),
    result.bracket === 'top10' ? 'Gold' : 'Silver',
    1,
    now,
    {
      type: 'ladder',
      ladderId: result.ladderId,
      periodKey: result.periodKey,
      rank: result.rank,
      topPercent: result.topPercent,
      bracket: result.bracket
    }
  );
}

function ungranted(files: readonly Held[], include: (result: PeriodResult) => boolean): GrantRef[] {
  const refs: GrantRef[] = [];
  files.forEach((held, fileIndex) => {
    held.file.results.forEach((result, resultIndex) => {
      if (!result.granted && include(result)) refs.push({ fileIndex, resultIndex });
    });
  });
  return refs;
}

function standingBoard(boardId: string, clock: Clock, resetAt: number, rows: readonly BoardRow[]): OpenBoard {
  return {
    boardId,
    clock,
    resetAt,
    rows: rows.map(row => ({ playerId: row.playerId, value: row.value, rank: row.rank }))
  };
}

function activityOf(board: OpenBoard | undefined, playerId: string, resetAt: number): LadderActivity {
  const rows = board?.rows ?? [];
  const row = rows.find(item => item.playerId === playerId);
  const count = row?.value ?? 0;
  if (!row || count === 0) {
    return { count: 0, topPercent: null, tied: false, resetAt };
  }
  return {
    count,
    topPercent: topPercent(row.rank, rows.length),
    tied: rows.some(item => item.rank === row.rank && item.playerId !== playerId),
    resetAt
  };
}

function emptyChase(resetAt: number): Chase {
  return {
    kind: 'empty',
    period: 'week',
    resetAt,
    gap: null,
    boardId: null,
    bracket: null
  };
}

function sharedRank(rows: readonly { playerId: string; rank: number }[], rank: number, playerId: string): boolean {
  return rows.some(row => row.rank === rank && row.playerId !== playerId);
}

function metalAt(bar: MasteryMetals | null | undefined, metal: 'gold' | 'silver'): number | null {
  if (!bar) return null;
  const value = bar[metal];
  if (value === null || value === undefined) return null;
  return value;
}

function heldMetal(
  medals: readonly PlayerMedal[],
  definitionId: string,
  metric: MasteryMetric
): 'Gold' | 'Silver' | null {
  if (holdsMastery(medals, definitionId, metric, 'Gold')) return 'Gold';
  if (holdsMastery(medals, definitionId, metric, 'Silver')) return 'Silver';
  return null;
}

function meltInventory(inventory: PlayerInventory, body: MeltBody): PlayerInventory {
  if (body && typeof body === 'object' && 'medalId' in body) {
    if (typeof body.medalId !== 'string' || body.medalId.length === 0) {
      throw new ValidationError('medalId is required');
    }
    return inventory.meltMedal(body.medalId);
  }
  if (body && typeof body === 'object' && 'stack' in body) {
    return inventory.meltStack(body.stack, body.count);
  }
  throw new ValidationError('Melt requires medalId or stack');
}

function byHistory(a: PeriodResult, b: PeriodResult): number {
  if (a.endedAt !== b.endedAt) return b.endedAt - a.endedAt;
  if (a.ladderId < b.ladderId) return -1;
  if (a.ladderId > b.ladderId) return 1;
  return 0;
}

function sameResult(a: PeriodResult, b: PeriodResult): boolean {
  return a.playerId === b.playerId && a.ladderId === b.ladderId && a.periodKey === b.periodKey;
}

function isPrecondition(error: unknown): error is PreconditionFailedError {
  return error instanceof PreconditionFailedError;
}

function isRetryable(error: unknown): boolean {
  return error instanceof PreconditionFailedError || error instanceof ConflictError;
}

async function mapPool<T>(items: readonly T[], concurrency: number, work: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      const item = items[index];
      if (item !== undefined) await work(item);
    }
  });
  await Promise.all(workers);
}
