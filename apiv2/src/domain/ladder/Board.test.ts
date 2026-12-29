import { describe, expect, it } from 'vitest';
import { chapterIdOf, foldBoard, type VictoryFact } from './Board.js';
import { neighborWindow } from './Rank.js';
import { ValidationError } from '../../shared/errors/index.js';

function fact(overrides: Partial<VictoryFact> = {}): VictoryFact {
  return {
    instanceId: 'run-1',
    playerId: 'ada',
    name: 'Ada',
    definitionId: 'chapter-i',
    finishedAt: 1_000,
    total: 0,
    turns: 20,
    victories: 0,
    silver: 0,
    copper: 0,
    ...overrides
  };
}

describe('Board', () => {
  it('reads a chapter id from chapter and record boards', () => {
    expect(chapterIdOf('score/global')).toBeNull();
    expect(chapterIdOf('score/chapter/chapter-i')).toBe('chapter-i');
    expect(chapterIdOf('record/chapter/chapter-i/time')).toBe('chapter-i');
  });

  it('sums totals, keeps a total of 0, and ignores a second fact with the same instance id', () => {
    const rows = foldBoard([
      fact({ instanceId: 'run-1', total: 10, victories: 8 }),
      fact({ instanceId: 'run-1', total: 40, finishedAt: 2_000 }),
      fact({ instanceId: 'run-0', playerId: 'bea', name: 'Bea', total: 0, finishedAt: 500 })
    ], 'score/global');

    expect(rows.map(row => ({ playerId: row.playerId, value: row.value, rank: row.rank }))).toEqual([
      { playerId: 'ada', value: 10, rank: 1 },
      { playerId: 'bea', value: 0, rank: 2 }
    ]);
  });

  it('sums one player across chapters on the global board and filters a chapter board', () => {
    const facts = [
      fact({ instanceId: 'a', total: 10, definitionId: 'chapter-i' }),
      fact({ instanceId: 'b', total: 5, definitionId: 'chapter-ii', finishedAt: 2_000, name: 'Ada II' })
    ];
    expect(foldBoard(facts, 'score/global')[0]).toMatchObject({ value: 15, name: 'Ada II' });
    expect(foldBoard(facts, 'score/chapter/chapter-i')).toMatchObject([{ value: 10, name: 'Ada' }]);
    expect(foldBoard(facts, 'score/chapter/chapter-ii')).toMatchObject([{ value: 5 }]);
  });

  it('sums silver and counts campaigns, including a zero-score finish', () => {
    const facts = [
      fact({ instanceId: 'a', silver: 2, total: 0 }),
      fact({ instanceId: 'b', silver: 3, total: 0, finishedAt: 2_000 })
    ];
    expect(foldBoard(facts, 'silver/global')[0]?.value).toBe(5);
    expect(foldBoard(facts, 'campaigns/global')[0]?.value).toBe(2);
    expect(foldBoard(facts, 'campaigns/chapter/chapter-ii')).toEqual([]);
  });

  it('keeps the earlier equal best time and shares the rank', () => {
    const rows = foldBoard([
      fact({
        instanceId: 'late',
        playerId: 'ada',
        name: 'Later',
        turns: 14,
        finishedAt: 300
      }),
      fact({
        instanceId: 'early',
        playerId: 'ada',
        name: 'Earlier',
        turns: 14,
        finishedAt: 100
      }),
      fact({
        instanceId: 'bea',
        playerId: 'bea',
        name: 'Bea',
        turns: 14,
        finishedAt: 200
      }),
      fact({
        instanceId: 'cy',
        playerId: 'cy',
        name: 'Cy',
        turns: 16,
        finishedAt: 400
      })
    ], 'record/chapter/chapter-i/time');

    const ada = rows.find(row => row.playerId === 'ada');
    const bea = rows.find(row => row.playerId === 'bea');
    const cy = rows.find(row => row.playerId === 'cy');
    expect(ada).toMatchObject({ value: 14, rank: 1, finishedAt: 100, instanceId: 'early', name: 'Earlier' });
    expect(bea).toMatchObject({ value: 14, rank: 1, finishedAt: 200 });
    expect(cy).toMatchObject({ value: 16, rank: 3 });
    expect(neighborWindow(rows, 'ada').map(row => row.playerId)).toEqual(['ada', 'bea', 'cy']);
  });

  it('keeps a better record even when it finishes later, and a higher score', () => {
    const rows = foldBoard([
      fact({ instanceId: 'slow', turns: 18, total: 100, silver: 1, copper: 1, finishedAt: 100 }),
      fact({ instanceId: 'fast', turns: 12, total: 100, silver: 4, copper: 0, finishedAt: 200, name: 'Fast' })
    ], 'record/chapter/chapter-i/time');
    expect(rows[0]).toMatchObject({ value: 12, finishedAt: 200, name: 'Fast' });

    const score = foldBoard([
      fact({ instanceId: 'low', total: 100, finishedAt: 100 }),
      fact({ instanceId: 'same', total: 100, finishedAt: 50 }),
      fact({ instanceId: 'high', total: 400, finishedAt: 300, name: 'High' })
    ], 'record/chapter/chapter-i/score');
    expect(score[0]).toMatchObject({ value: 400, instanceId: 'high', name: 'High' });

    const tied = foldBoard([
      fact({ instanceId: 'later', total: 100, finishedAt: 200 }),
      fact({ instanceId: 'sooner', total: 100, finishedAt: 50, name: 'Sooner' })
    ], 'record/chapter/chapter-i/score');
    expect(tied[0]).toMatchObject({ value: 100, finishedAt: 50, instanceId: 'sooner', name: 'Sooner' });
  });

  it('rejects an unknown board id', () => {
    expect(() => foldBoard([], 'score/global/week')).toThrow(ValidationError);
  });
});
