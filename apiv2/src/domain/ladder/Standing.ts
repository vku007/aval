import { chapterIdOf } from './Board.js';
import { isRewarded } from './Boards.js';
import type { Clock } from './Period.js';
import { minParticipants, topGold, topPercent, topSilver } from './Rank.js';

export interface StandingRow {
  playerId: string;
  value: number;
  rank: number;
}

/** An open board already folded for one clock. `resetAt` is that period's `endAt`. */
export interface OpenBoard {
  boardId: string;
  clock: Clock;
  resetAt: number;
  rows: readonly StandingRow[];
}

export interface Standing {
  boardId: string;
  period: Clock;
  topPercent: number;
  definitionId: string | null;
  rank: number;
  n: number;
  tied: boolean;
}

export type ChaseKind = 'bracket' | 'lead' | 'ahead' | 'next' | 'empty';

export interface Chase {
  kind: ChaseKind;
  period: Clock;
  resetAt: number;
  /** Points to the target. Null when the player leads alone, or the week is empty. */
  gap: number | null;
  boardId: string | null;
  /** Set for kind `bracket`: 10 is the top 10% line, 50 is the top 50% line. */
  bracket: typeof topGold | typeof topSilver | null;
}

/**
 * Smallest `topPercent` on an open rewarded board where the player has an entry.
 * Ties prefer season, then week, then day, then global over chapter, then score over campaigns.
 */
export function bestStanding(playerId: string, boards: readonly OpenBoard[]): Standing | null {
  const candidates: Candidate[] = [];
  for (const board of boards) {
    if (!isRewarded(board.boardId, board.clock)) {
      continue;
    }
    const row = findRow(board, playerId);
    if (!row || board.rows.length < 1) {
      continue;
    }
    candidates.push({
      board,
      row,
      n: board.rows.length,
      percent: topPercent(row.rank, board.rows.length)
    });
  }
  if (candidates.length === 0) {
    return null;
  }
  candidates.sort(compareStanding);
  const winner = candidates[0];
  if (!winner) {
    return null;
  }
  const tied = winner.board.rows.some(row => row.rank === winner.row.rank && row.playerId !== playerId);
  return {
    boardId: winner.board.boardId,
    period: winner.board.clock,
    topPercent: winner.percent,
    definitionId: chapterIdOf(winner.board.boardId),
    rank: winner.row.rank,
    n: winner.n,
    tied
  };
}

/**
 * Chase for one open board when the player has a row on a rewarded score board.
 * Campaigns boards return null. A missing row returns null.
 */
export function boardChase(playerId: string, board: OpenBoard): Chase | null {
  if (!isRewarded(board.boardId, board.clock) || !isScoreBoard(board.boardId)) {
    return null;
  }
  const row = findRow(board, playerId);
  if (!row || board.rows.length < 1) {
    return null;
  }
  return chaseOn(board, row);
}

/**
 * Smallest gap among open rewarded score boards.
 * Ties prefer week, then day, then season, then global over chapter.
 * With no score entry the chase is the empty week and still carries `resetAt`.
 */
export function closestChase(playerId: string, boards: readonly OpenBoard[], weekResetAt: number): Chase {
  const candidates: Chase[] = [];
  for (const board of boards) {
    const chase = boardChase(playerId, board);
    if (chase) {
      candidates.push(chase);
    }
  }
  if (candidates.length === 0) {
    return {
      kind: 'empty',
      period: 'week',
      resetAt: weekResetAt,
      gap: null,
      boardId: null,
      bracket: null
    };
  }
  candidates.sort(compareChase);
  const winner = candidates[0];
  if (!winner) {
    return {
      kind: 'empty',
      period: 'week',
      resetAt: weekResetAt,
      gap: null,
      boardId: null,
      bracket: null
    };
  }
  return winner;
}

interface Candidate {
  board: OpenBoard;
  row: StandingRow;
  n: number;
  percent: number;
}

function chaseOn(board: OpenBoard, row: StandingRow): Chase {
  const n = board.rows.length;
  const base = {
    period: board.clock,
    resetAt: board.resetAt,
    boardId: board.boardId,
    bracket: null as Chase['bracket']
  };
  if (row.rank === 1) {
    return { ...base, kind: 'ahead', gap: gapDown(board.rows, row.value) };
  }
  if (n < minParticipants) {
    return { ...base, kind: 'next', gap: gapUp(board.rows, row.value) };
  }
  const percent = topPercent(row.rank, n);
  if (percent <= topGold) {
    return { ...base, kind: 'lead', gap: leaderValue(board.rows) - row.value };
  }
  if (percent <= topSilver) {
    return { ...base, kind: 'bracket', bracket: topGold, gap: boundaryGap(board.rows, row.value, topGold) };
  }
  return { ...base, kind: 'bracket', bracket: topSilver, gap: boundaryGap(board.rows, row.value, topSilver) };
}

/** Worst score still inside `cutoff` percent. Equaling that score is enough, so the gap is the difference. */
function boundaryGap(rows: readonly StandingRow[], value: number, cutoff: number): number {
  const n = rows.length;
  let boundary: number | null = null;
  let boundaryRank = -1;
  for (const row of rows) {
    if (topPercent(row.rank, n) <= cutoff && row.rank > boundaryRank) {
      boundaryRank = row.rank;
      boundary = row.value;
    }
  }
  if (boundary === null) {
    throw new Error('rewarded score board has no row inside the bracket');
  }
  return boundary - value;
}

function gapUp(rows: readonly StandingRow[], value: number): number {
  let above: number | null = null;
  for (const row of rows) {
    if (row.value > value && (above === null || row.value < above)) {
      above = row.value;
    }
  }
  if (above === null) {
    throw new Error('chase has no score above the player');
  }
  return above - value;
}

function gapDown(rows: readonly StandingRow[], value: number): number | null {
  let second: number | null = null;
  for (const row of rows) {
    if (row.value < value && (second === null || row.value > second)) {
      second = row.value;
    }
  }
  return second === null ? null : value - second;
}

function leaderValue(rows: readonly StandingRow[]): number {
  let best = rows[0]?.value ?? 0;
  for (const row of rows) {
    if (row.value > best) {
      best = row.value;
    }
  }
  return best;
}

function compareStanding(a: Candidate, b: Candidate): number {
  if (a.percent !== b.percent) {
    return a.percent - b.percent;
  }
  const period = standingPeriod(a.board.clock) - standingPeriod(b.board.clock);
  if (period !== 0) {
    return period;
  }
  const scope = scopeOrder(a.board.boardId) - scopeOrder(b.board.boardId);
  if (scope !== 0) {
    return scope;
  }
  const metric = metricOrder(a.board.boardId) - metricOrder(b.board.boardId);
  if (metric !== 0) {
    return metric;
  }
  return compareId(a.board.boardId, b.board.boardId);
}

function compareChase(a: Chase, b: Chase): number {
  const gap = gapKey(a.gap) - gapKey(b.gap);
  if (gap !== 0) {
    return gap;
  }
  const period = chasePeriod(a.period) - chasePeriod(b.period);
  if (period !== 0) {
    return period;
  }
  const scope = scopeOrder(a.boardId ?? '') - scopeOrder(b.boardId ?? '');
  if (scope !== 0) {
    return scope;
  }
  return compareId(a.boardId ?? '', b.boardId ?? '');
}

function gapKey(gap: number | null): number {
  return gap === null ? Number.POSITIVE_INFINITY : gap;
}

function standingPeriod(clock: Clock): number {
  if (clock === 'season') {
    return 0;
  }
  if (clock === 'week') {
    return 1;
  }
  return 2;
}

function chasePeriod(clock: Clock): number {
  if (clock === 'week') {
    return 0;
  }
  if (clock === 'day') {
    return 1;
  }
  return 2;
}

function scopeOrder(boardId: string): number {
  return chapterIdOf(boardId) === null ? 0 : 1;
}

function metricOrder(boardId: string): number {
  if (boardId.startsWith('score/')) {
    return 0;
  }
  if (boardId.startsWith('campaigns/')) {
    return 1;
  }
  return 2;
}

function compareId(a: string, b: string): number {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}

function isScoreBoard(boardId: string): boolean {
  return boardId === 'score/global' || /^score\/chapter\/[^/]+$/.test(boardId);
}

function findRow(board: OpenBoard, playerId: string): StandingRow | undefined {
  return board.rows.find(row => row.playerId === playerId);
}
