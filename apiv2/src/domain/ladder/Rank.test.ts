import { describe, expect, it } from 'vitest';
import {
  assignCompetitionRanks,
  bracketFor,
  minParticipants,
  neighborWindow,
  topGold,
  topPercent,
  topSilver
} from './Rank.js';

describe('Rank', () => {
  it('keeps the bracket constants beside the bracket rule', () => {
    expect(minParticipants).toBe(10);
    expect(topGold).toBe(10);
    expect(topSilver).toBe(50);
  });

  it('computes topPercent for 1 of 100, 1 of 4, and 10 of 100', () => {
    expect(topPercent(1, 100)).toBe(1);
    expect(topPercent(1, 4)).toBe(25);
    expect(topPercent(10, 100)).toBe(10);
  });

  it('gives N of 9 a null bracket and N of 10 at top 10% one gold bracket', () => {
    expect(bracketFor(9, topPercent(1, 9))).toBeNull();
    expect(bracketFor(10, topPercent(1, 10))).toBe('top10');
    expect(bracketFor(10, topPercent(2, 10))).toBe('top50');
    expect(bracketFor(100, topPercent(50, 100))).toBe('top50');
    expect(bracketFor(100, topPercent(51, 100))).toBeNull();
    expect(bracketFor(100, topPercent(10, 100))).toBe('top10');
  });

  it('shares the better rank and keeps the whole tie inside that bracket', () => {
    const others = Array.from({ length: 8 }, (_, index) => ({
      playerId: `p${index}`,
      value: 10 - index
    }));
    const ranked = assignCompetitionRanks(
      [
        { playerId: 'bea', value: 50 },
        { playerId: 'ada', value: 50 },
        ...others
      ],
      true
    );
    expect(ranked).toHaveLength(10);
    expect(ranked.find(row => row.playerId === 'ada')?.rank).toBe(1);
    expect(ranked.find(row => row.playerId === 'bea')?.rank).toBe(1);
    expect(ranked.find(row => row.playerId === 'p0')?.rank).toBe(3);

    const n = ranked.length;
    const shared = bracketFor(n, topPercent(1, n));
    expect(shared).toBe('top10');
    expect(bracketFor(n, topPercent(3, n))).toBe('top50');
  });

  it('ranks a lower time first and orders an equal value by the earlier finish', () => {
    const ranked = assignCompetitionRanks(
      [
        { playerId: 'slow', value: 16, finishedAt: 1 },
        { playerId: 'late', value: 14, finishedAt: 20 },
        { playerId: 'early', value: 14, finishedAt: 10 }
      ],
      false
    );
    expect(ranked.map(row => row.playerId)).toEqual(['early', 'late', 'slow']);
    expect(ranked.map(row => row.rank)).toEqual([1, 1, 3]);
  });

  it('shows the player, two above, and two below, and rank 1 with two below', () => {
    const rows = ['a', 'b', 'c', 'd', 'e'].map((playerId, index) => ({
      playerId,
      name: playerId,
      value: 50 - index,
      rank: index + 1
    }));

    expect(neighborWindow(rows, 'a')).toEqual([
      { playerId: 'a', name: 'a', value: 50, rank: 1 },
      { playerId: 'b', name: 'b', value: 49, rank: 2 },
      { playerId: 'c', name: 'c', value: 48, rank: 3 }
    ]);
    expect(neighborWindow(rows, 'c').map(row => row.playerId)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(neighborWindow(rows, 'e').map(row => row.playerId)).toEqual(['c', 'd', 'e']);
    expect(neighborWindow(rows, 'missing')).toEqual([]);
  });

  it('keeps an empty name and drops fields that are not shown', () => {
    const window = neighborWindow(
      [{ playerId: 'ada', name: '', value: 0, rank: 1, finishedAt: 5 }],
      'ada'
    );
    expect(window).toEqual([{ playerId: 'ada', name: '', value: 0, rank: 1 }]);
  });
});
