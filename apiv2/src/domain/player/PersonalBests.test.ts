import { describe, expect, it } from 'vitest';
import { CHAPTER_I } from '../campaign/ChapterI.js';
import type { VictoryFact } from '../ladder/Board.js';
import { medalId, PlayerMedal } from './PlayerMedal.js';
import { applyFact, emptyPersonalBests, gapToNextMetal, readPersonalBests } from './PersonalBests.js';
import { ValidationError } from '../../shared/errors/index.js';

function fact(overrides: Partial<VictoryFact> = {}): VictoryFact {
  return {
    instanceId: 'run-1',
    playerId: 'ada',
    name: 'Ada',
    definitionId: 'chapter-i',
    finishedAt: 100,
    total: 0,
    turns: 20,
    victories: 0,
    silver: 0,
    copper: 0,
    ...overrides
  };
}

function silverTime(): PlayerMedal {
  return new PlayerMedal(medalId('time-silver'), 'Silver', 1, 1, {
    type: 'mastery',
    definitionId: 'chapter-i',
    metric: 'time',
    threshold: 16
  });
}

function goldTime(): PlayerMedal {
  return new PlayerMedal(medalId('time-gold'), 'Gold', 1, 2, {
    type: 'mastery',
    definitionId: 'chapter-i',
    metric: 'time',
    threshold: 14
  });
}

describe('PersonalBests', () => {
  it('reads a missing document as an empty map', () => {
    expect(readPersonalBests(undefined)).toEqual({});
    expect(emptyPersonalBests()).toEqual({});
    expect(() => readPersonalBests({ 'chapter-i': { wins: { value: 1, instanceId: 'a', finishedAt: 1 } } }))
      .toThrow(ValidationError);
  });

  it('keeps the lower time, the higher other metrics, and the earlier equal finish', () => {
    const first = applyFact(emptyPersonalBests(), fact({
      instanceId: 'slow',
      turns: 18,
      total: 400,
      silver: 2,
      copper: 1,
      finishedAt: 200
    }));
    const better = applyFact(first, fact({
      instanceId: 'fast',
      turns: 15,
      total: 840,
      silver: 3,
      copper: 0,
      finishedAt: 300
    }));
    expect(better['chapter-i']?.time).toEqual({ value: 15, instanceId: 'fast', finishedAt: 300 });
    expect(better['chapter-i']?.score).toEqual({ value: 840, instanceId: 'fast', finishedAt: 300 });
    expect(better['chapter-i']?.silver).toEqual({ value: 3, instanceId: 'fast', finishedAt: 300 });
    expect(better['chapter-i']?.copper).toEqual({ value: 1, instanceId: 'slow', finishedAt: 200 });
    expect(first['chapter-i']?.time?.value).toBe(18);

    const tied = applyFact(better, fact({
      instanceId: 'earlier-same',
      turns: 15,
      total: 840,
      silver: 3,
      copper: 1,
      finishedAt: 50
    }));
    expect(tied['chapter-i']?.time).toEqual({ value: 15, instanceId: 'earlier-same', finishedAt: 50 });
    expect(tied['chapter-i']?.score).toEqual({ value: 840, instanceId: 'earlier-same', finishedAt: 50 });

    const laterTie = applyFact(tied, fact({
      instanceId: 'later-same',
      turns: 15,
      finishedAt: 400
    }));
    expect(laterTie['chapter-i']?.time?.instanceId).toBe('earlier-same');
  });

  it('does not replace another chapter', () => {
    const bests = applyFact(emptyPersonalBests(), fact({ definitionId: 'chapter-ii', turns: 9 }));
    const next = applyFact(bests, fact({ turns: 15 }));
    expect(next['chapter-ii']?.time?.value).toBe(9);
    expect(next['chapter-i']?.time?.value).toBe(15);
  });

  it('reports the next unreached metal, and no gap once gold is held', () => {
    const bests = applyFact(emptyPersonalBests(), fact({
      turns: 15,
      total: 840,
      silver: 3,
      copper: 4
    }));

    expect(gapToNextMetal(bests, CHAPTER_I, 'time', [])).toEqual({
      madeOf: 'Gold',
      gap: 1,
      threshold: 14
    });
    expect(gapToNextMetal(bests, CHAPTER_I, 'score', [])).toEqual({
      madeOf: 'Gold',
      gap: 160,
      threshold: 1000
    });
    expect(gapToNextMetal(bests, CHAPTER_I, 'silver', [])).toEqual({
      madeOf: 'Gold',
      gap: 2,
      threshold: 5
    });
    expect(gapToNextMetal(bests, CHAPTER_I, 'copper', [])).toBeNull();
    expect(gapToNextMetal(bests, CHAPTER_I, 'time', [goldTime()])).toBeNull();
    expect(gapToNextMetal(bests, CHAPTER_I, 'time', [silverTime()])).toEqual({
      madeOf: 'Gold',
      gap: 1,
      threshold: 14
    });

    const short = applyFact(emptyPersonalBests(), fact({ turns: 20, total: 400, silver: 2 }));
    expect(gapToNextMetal(short, CHAPTER_I, 'time', [])).toEqual({
      madeOf: 'Silver',
      gap: 4,
      threshold: 16
    });
    expect(gapToNextMetal(short, CHAPTER_I, 'score', [])).toEqual({
      madeOf: 'Silver',
      gap: 100,
      threshold: 500
    });
    expect(gapToNextMetal(emptyPersonalBests(), CHAPTER_I, 'time', [])).toBeNull();
  });
});
