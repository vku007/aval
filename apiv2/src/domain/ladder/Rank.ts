import { ValidationError } from '../../shared/errors/index.js';

/** Below this many participants a board stores rank and mints no bracket medal. */
export const minParticipants = 10 as const;
/** `topPercent` at or under this is gold `top10`, and not also silver. */
export const topGold = 10 as const;
/** `topPercent` at or under this, and not already gold, is silver `top50`. */
export const topSilver = 50 as const;

export type Bracket = 'top10' | 'top50';

export interface ShownRow {
  playerId: string;
  name: string;
  value: number;
  rank: number;
}

/**
 * `max(1, ceil(rank / N * 100))`.
 * Rank 1 of 100 is 1. Rank 1 of 4 is 25. Rank 10 of 100 is 10.
 */
export function topPercent(rank: number, n: number): number {
  if (!Number.isInteger(rank) || rank < 1) {
    throw new ValidationError('rank must be a positive integer');
  }
  if (!Number.isInteger(n) || n < 1) {
    throw new ValidationError('n must be a positive integer');
  }
  return Math.max(1, Math.floor((rank * 100 + n - 1) / n));
}

/** One bracket, or null. Top 10% does not also receive top 50%. */
export function bracketFor(n: number, percent: number): Bracket | null {
  if (!Number.isInteger(n) || n < 1) {
    throw new ValidationError('n must be a positive integer');
  }
  if (!Number.isInteger(percent) || percent < 1) {
    throw new ValidationError('topPercent must be a positive integer');
  }
  if (n < minParticipants) {
    return null;
  }
  if (percent <= topGold) {
    return 'top10';
  }
  if (percent <= topSilver) {
    return 'top50';
  }
  return null;
}

/**
 * Competition rank. Equal values share the better rank: 1, 1, 3.
 * `higherIsBetter` is false for time. Ties keep their relative order from
 * `finishedAt` ascending, then `playerId`, when those fields are present.
 */
export function assignCompetitionRanks<T extends { value: number }>(
  rows: readonly T[],
  higherIsBetter: boolean
): Array<T & { rank: number }> {
  const sorted = [...rows].sort((a, b) => {
    if (a.value !== b.value) {
      return higherIsBetter ? b.value - a.value : a.value - b.value;
    }
    const time = finishedAtOf(a) - finishedAtOf(b);
    if (time !== 0) {
      return time;
    }
    const idA = playerIdOf(a);
    const idB = playerIdOf(b);
    if (idA < idB) {
      return -1;
    }
    if (idA > idB) {
      return 1;
    }
    return 0;
  });

  const ranked: Array<T & { rank: number }> = [];
  let rank = 1;
  for (let i = 0; i < sorted.length; i += 1) {
    const row = sorted[i];
    if (!row) {
      continue;
    }
    if (i > 0 && row.value !== sorted[i - 1]?.value) {
      rank = i + 1;
    }
    ranked.push({ ...row, rank });
  }
  return ranked;
}

/**
 * The player's row, up to two rows above, and up to two below.
 * A player already at the top of the sorted board is returned with two below.
 */
export function neighborWindow<T extends ShownRow>(rows: readonly T[], playerId: string): ShownRow[] {
  const index = rows.findIndex(row => row.playerId === playerId);
  if (index < 0) {
    return [];
  }
  const start = Math.max(0, index - 2);
  const end = Math.min(rows.length, index + 3);
  return rows.slice(start, end).map(shownRow);
}

function shownRow(row: ShownRow): ShownRow {
  return {
    playerId: row.playerId,
    name: row.name,
    value: row.value,
    rank: row.rank
  };
}

function finishedAtOf(row: object): number {
  if ('finishedAt' in row && typeof row.finishedAt === 'number') {
    return row.finishedAt;
  }
  return 0;
}

function playerIdOf(row: object): string {
  if ('playerId' in row && typeof row.playerId === 'string') {
    return row.playerId;
  }
  return '';
}
