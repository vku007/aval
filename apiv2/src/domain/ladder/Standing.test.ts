import { describe, expect, it } from 'vitest';
import { bestStanding, boardChase, closestChase, type OpenBoard, type StandingRow } from './Standing.js';

function board(boardId: string, clock: OpenBoard['clock'], resetAt: number, rows: readonly StandingRow[]): OpenBoard {
  return { boardId, clock, resetAt, rows };
}

function places(n: number, playerRank: number, playerValue?: number): StandingRow[] {
  return Array.from({ length: n }, (_, index) => {
    const rank = index + 1;
    const value = rank === playerRank && playerValue !== undefined ? playerValue : 1_000 - rank;
    return {
      playerId: rank === playerRank ? 'ada' : `p${rank}`,
      rank,
      value
    };
  });
}

describe('Standing', () => {
  it('keeps the smallest percent, then season, week, day, global, and score', () => {
    const dayScore = board('score/global', 'day', 1, places(100, 1));
    const seasonScore = board('score/global', 'season', 3, places(4, 1));
    expect(bestStanding('ada', [seasonScore, dayScore])).toMatchObject({
      boardId: 'score/global',
      period: 'day',
      topPercent: 1,
      definitionId: null
    });

    const week = board('score/global', 'week', 2, places(4, 1));
    const season = board('score/global', 'season', 3, places(4, 1));
    const day = board('score/global', 'day', 1, places(4, 1));
    expect(bestStanding('ada', [day, week, season])?.period).toBe('season');

    const chapter = board('score/chapter/chapter-i', 'week', 2, places(4, 1));
    expect(bestStanding('ada', [chapter, week])).toMatchObject({
      boardId: 'score/global',
      definitionId: null,
      topPercent: 25
    });

    const campaigns = board('campaigns/global', 'day', 1, places(4, 1));
    const score = board('score/global', 'day', 1, places(4, 1));
    expect(bestStanding('ada', [campaigns, score])?.boardId).toBe('score/global');
  });

  it('lets a smaller campaigns percent beat a longer score board', () => {
    const campaigns = board('campaigns/global', 'day', 1, places(10, 1));
    const season = board('score/global', 'season', 9, places(4, 1));
    expect(bestStanding('ada', [season, campaigns])).toMatchObject({
      boardId: 'campaigns/global',
      period: 'day',
      topPercent: 10
    });
  });

  it('names a chapter board and a tie', () => {
    const rows: StandingRow[] = [
      { playerId: 'ada', rank: 1, value: 10 },
      { playerId: 'bea', rank: 1, value: 10 }
    ];
    expect(bestStanding('ada', [board('score/chapter/chapter-i', 'week', 5, rows)])).toMatchObject({
      boardId: 'score/chapter/chapter-i',
      definitionId: 'chapter-i',
      tied: true,
      n: 2,
      rank: 1
    });
  });

  it('ignores tracked boards and returns null with no rewarded entry', () => {
    const dayChapter = board('score/chapter/chapter-i', 'day', 1, places(100, 1));
    const silver = board('silver/global', 'week', 2, places(100, 1));
    expect(bestStanding('ada', [dayChapter, silver])).toBeNull();
    expect(bestStanding('ada', [board('score/global', 'week', 2, [{ playerId: 'bea', rank: 1, value: 1 }])])).toBeNull();
  });

  it('chases the top 50% and top 10% boundary, and equaling that score is enough', () => {
    const rows = places(10, 6);
    const week = board('score/global', 'week', 80, rows);
    expect(boardChase('ada', week)).toEqual({
      kind: 'bracket',
      period: 'week',
      resetAt: 80,
      gap: 1,
      boardId: 'score/global',
      bracket: 50
    });

    const closing = places(10, 2);
    expect(boardChase('ada', board('score/global', 'week', 80, closing))).toMatchObject({
      kind: 'bracket',
      bracket: 10,
      gap: 1
    });
  });

  it('uses lead inside the top 10, ahead at rank 1, and next below 10 players', () => {
    const crowded = places(100, 5, 900);
    crowded[0] = { playerId: 'p1', rank: 1, value: 1000 };
    crowded[3] = { playerId: 'p4', rank: 4, value: 950 };
    expect(boardChase('ada', board('score/global', 'week', 80, crowded))).toEqual({
      kind: 'lead',
      period: 'week',
      resetAt: 80,
      gap: 100,
      boardId: 'score/global',
      bracket: null
    });

    expect(boardChase('ada', board('score/global', 'week', 80, places(10, 1)))).toMatchObject({
      kind: 'ahead',
      gap: 1
    });
    expect(boardChase('ada', board('score/global', 'day', 10, places(1, 1)))).toMatchObject({
      kind: 'ahead',
      gap: null
    });

    const small: StandingRow[] = [
      { playerId: 'p1', rank: 1, value: 30 },
      { playerId: 'p2', rank: 2, value: 20 },
      { playerId: 'ada', rank: 3, value: 10 }
    ];
    expect(boardChase('ada', board('score/global', 'week', 80, small))).toEqual({
      kind: 'next',
      period: 'week',
      resetAt: 80,
      gap: 10,
      boardId: 'score/global',
      bracket: null
    });
  });

  it('picks the smaller score gap, then week, day, season, then global', () => {
    const weekScore = board('score/global', 'week', 70, [
      { playerId: 'p1', rank: 1, value: 22 },
      { playerId: 'ada', rank: 2, value: 10 }
    ]);
    const campaigns = board('campaigns/global', 'week', 70, [
      { playerId: 'p1', rank: 1, value: 2 },
      { playerId: 'ada', rank: 2, value: 1 }
    ]);
    expect(closestChase('ada', [campaigns, weekScore], 999)).toMatchObject({
      kind: 'next',
      boardId: 'score/global',
      period: 'week',
      gap: 12,
      resetAt: 70
    });

    const day = board('score/global', 'day', 1, [
      { playerId: 'p1', rank: 1, value: 15 },
      { playerId: 'ada', rank: 2, value: 10 }
    ]);
    const season = board('score/chapter/chapter-i', 'season', 9, [
      { playerId: 'p1', rank: 1, value: 11 },
      { playerId: 'ada', rank: 2, value: 10 }
    ]);
    expect(closestChase('ada', [weekScore, day, season], 999)?.period).toBe('season');
    expect(closestChase('ada', [weekScore, day], 999)?.period).toBe('day');

    const weekChapter = board('score/chapter/chapter-i', 'week', 70, [
      { playerId: 'p1', rank: 1, value: 15 },
      { playerId: 'ada', rank: 2, value: 10 }
    ]);
    const weekGlobal = board('score/global', 'week', 70, [
      { playerId: 'p1', rank: 1, value: 15 },
      { playerId: 'ada', rank: 2, value: 10 }
    ]);
    expect(closestChase('ada', [weekChapter, day], 999)).toMatchObject({
      boardId: 'score/chapter/chapter-i',
      period: 'week',
      gap: 5
    });
    expect(closestChase('ada', [weekChapter, weekGlobal], 999)?.boardId).toBe('score/global');
  });

  it('returns the empty week when the player has no score entry', () => {
    const campaigns = board('campaigns/global', 'day', 40, places(4, 1));
    expect(bestStanding('ada', [campaigns])?.boardId).toBe('campaigns/global');
    expect(closestChase('ada', [campaigns], 12345)).toEqual({
      kind: 'empty',
      period: 'week',
      resetAt: 12345,
      gap: null,
      boardId: null,
      bracket: null
    });
    expect(boardChase('ada', campaigns)).toBeNull();
  });
});
