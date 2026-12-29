import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CHAPTER_I } from '../campaign/ChapterI.js';
import type { CampaignDefinition } from '../campaign/CampaignDefinition.js';
import { medalId, PlayerMedal } from '../player/PlayerMedal.js';
import type { VictoryFact } from './Board.js';
import { masteryGrants } from './Mastery.js';

function fact(overrides: Partial<VictoryFact> = {}): VictoryFact {
  return {
    instanceId: 'run-1',
    playerId: 'ada',
    name: 'Ada',
    definitionId: 'chapter-i',
    finishedAt: 1_000,
    total: 0,
    turns: 30,
    victories: 0,
    silver: 0,
    copper: 0,
    ...overrides
  };
}

function held(madeOf: 'Gold' | 'Silver', metric: 'time' | 'score' | 'silver' | 'copper', definitionId = 'chapter-i'): PlayerMedal {
  return new PlayerMedal(
    medalId(`${definitionId}-${metric}-${madeOf}`),
    madeOf,
    1,
    1,
    { type: 'mastery', definitionId, metric, threshold: 1 }
  );
}

describe('Mastery', () => {
  it('contains no Chapter I threshold literals', () => {
    const source = readFileSync(fileURLToPath(new URL('./Mastery.ts', import.meta.url)), 'utf8');
    expect(source).not.toMatch(/\b(3|5|14|16|500|1000)\b/);
  });

  it('grants silver time at 15 turns and both time metals at 14', () => {
    expect(masteryGrants(CHAPTER_I, fact({ turns: 15 }), [])).toEqual([
      { metric: 'time', madeOf: 'Silver', threshold: 16 }
    ]);
    expect(masteryGrants(CHAPTER_I, fact({ turns: 14 }), [])).toEqual([
      { metric: 'time', madeOf: 'Gold', threshold: 14 },
      { metric: 'time', madeOf: 'Silver', threshold: 16 }
    ]);
    expect(masteryGrants(CHAPTER_I, fact({ turns: 16 }), [])).toEqual([
      { metric: 'time', madeOf: 'Silver', threshold: 16 }
    ]);
    expect(masteryGrants(CHAPTER_I, fact({ turns: 17 }), [])).toEqual([]);
  });

  it('does not grant a second gold, and still grants silver when gold is already held', () => {
    expect(masteryGrants(CHAPTER_I, fact({ turns: 14 }), [held('Gold', 'time')])).toEqual([
      { metric: 'time', madeOf: 'Silver', threshold: 16 }
    ]);
    expect(masteryGrants(CHAPTER_I, fact({ turns: 14 }), [held('Gold', 'time'), held('Silver', 'time')])).toEqual([]);
    expect(masteryGrants(CHAPTER_I, fact({ turns: 14 }), [held('Silver', 'time')])).toEqual([
      { metric: 'time', madeOf: 'Gold', threshold: 14 }
    ]);
  });

  it('grants silver and gold for score and silver on one run, and grants no copper', () => {
    expect(masteryGrants(CHAPTER_I, fact({
      turns: 30,
      total: 1000,
      silver: 5,
      copper: 99
    }), [])).toEqual([
      { metric: 'score', madeOf: 'Gold', threshold: 1000 },
      { metric: 'score', madeOf: 'Silver', threshold: 500 },
      { metric: 'silver', madeOf: 'Gold', threshold: 5 },
      { metric: 'silver', madeOf: 'Silver', threshold: 3 }
    ]);
  });

  it('grants nothing when mastery is absent, a metal is null, or the fact is another chapter', () => {
    const { mastery: _mastery, ...without } = CHAPTER_I;
    expect(masteryGrants(without, fact({ turns: 14, total: 1000, silver: 5 }), [])).toEqual([]);

    const nullGold: CampaignDefinition = {
      ...CHAPTER_I,
      mastery: { time: { silver: 16, gold: null } }
    };
    expect(masteryGrants(nullGold, fact({ turns: 14 }), [])).toEqual([
      { metric: 'time', madeOf: 'Silver', threshold: 16 }
    ]);

    expect(masteryGrants(CHAPTER_I, fact({ definitionId: 'chapter-ii', turns: 14 }), [])).toEqual([]);
    expect(masteryGrants(CHAPTER_I, fact({ turns: 14 }), [held('Gold', 'time', 'chapter-ii')])).toEqual([
      { metric: 'time', madeOf: 'Gold', threshold: 14 },
      { metric: 'time', madeOf: 'Silver', threshold: 16 }
    ]);
  });
});
