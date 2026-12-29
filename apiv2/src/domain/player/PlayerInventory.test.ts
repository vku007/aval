import { describe, expect, it } from 'vitest';
import { ITEM_KEYS } from '../value-object/GamePlayerInventory.js';
import { ValidationError } from '../../shared/errors/index.js';
import { boardIdFromLadderId, PlayerInventory } from './PlayerInventory.js';
import { medalId, PlayerMedal, type MedalSource } from './PlayerMedal.js';

function medal(
  suffix: string,
  madeOf: 'Copper' | 'Silver' | 'Gold',
  createdTime: number,
  source: MedalSource,
  weight = 1
): PlayerMedal {
  return new PlayerMedal(medalId(suffix), madeOf, weight, createdTime, source);
}

describe('PlayerInventory', () => {
  it('reads a missing inventory as zeros and a missing item key as 0', () => {
    const missing = PlayerInventory.fromJSON(undefined);
    expect(missing.gold).toBe(0);
    expect(missing.silver).toBe(0);
    expect(missing.copper).toBe(0);
    expect(missing.medals).toEqual([]);
    for (const key of ITEM_KEYS) {
      expect(missing.item(key)).toBe(0);
    }

    const partial = PlayerInventory.fromJSON({ silver: 4, items: { papers: 2 } });
    expect(partial.silver).toBe(4);
    expect(partial.gold).toBe(0);
    expect(partial.item('papers')).toBe(2);
    expect(partial.item('stones')).toBe(0);
    expect(partial.toJSON().items.NT_effect).toBe(0);
  });

  it('rejects an unknown item key', () => {
    expect(() => PlayerInventory.fromJSON({ items: { gems: 1 } })).toThrow(ValidationError);
    expect(() => PlayerInventory.empty().addItem('gems', 1)).toThrow(ValidationError);
  });

  it('adds coins and one item stack', () => {
    const next = PlayerInventory.empty().addCoins({ gold: 2, silver: 5 }).addItem('stones', 3);
    expect(next.gold).toBe(2);
    expect(next.silver).toBe(5);
    expect(next.item('stones')).toBe(3);
    expect(PlayerInventory.empty().gold).toBe(0);
  });

  it('melts one gold medal for its weight and removes it', () => {
    const gold = medal('g', 'Gold', 1, {
      type: 'mastery',
      definitionId: 'chapter-i',
      metric: 'time',
      threshold: 14
    });
    const next = PlayerInventory.empty().addMedal(gold).meltMedal(gold.id);
    expect(next.gold).toBe(1);
    expect(next.medals).toEqual([]);
    expect(() => PlayerInventory.empty().meltMedal('medal-missing')).toThrow(ValidationError);
  });

  it('melts a match medal that stored no weight as 1 copper', () => {
    const stored = PlayerMedal.fromJSON({
      id: 'medal-m1',
      madeOf: 'Copper',
      createdTime: 5,
      source: { type: 'match', issuerId: 1001, enemyId: 0, gameLength: 'BO5' }
    });
    const next = PlayerInventory.empty().addMedal(stored).meltMedal(stored.id);
    expect(next.copper).toBe(1);
    expect(next.medals).toEqual([]);
  });

  it('melts the oldest finish medals and rejects a count above the stack', () => {
    const inventory = PlayerInventory.empty()
      .addMedal(medal('a', 'Silver', 1, { type: 'campaign', definitionId: 'chapter-i', instanceId: 'a' }))
      .addMedal(medal('b', 'Silver', 2, { type: 'campaign', definitionId: 'chapter-i', instanceId: 'b' }))
      .addMedal(medal('c', 'Silver', 3, { type: 'campaign', definitionId: 'chapter-i', instanceId: 'c' }))
      .addMedal(medal('ladder', 'Gold', 4, {
        type: 'ladder',
        ladderId: 'score/global/week',
        periodKey: '2026-W50',
        rank: 1,
        topPercent: 10,
        bracket: 'top10'
      }));

    const melted = inventory.meltStack('campaign:chapter-i', 3);
    expect(melted.silver).toBe(3);
    expect(melted.medals.map(entry => entry.id)).toEqual(['medal-ladder']);

    expect(() => inventory.meltStack('campaign:chapter-i', 4)).toThrow(ValidationError);
    expect(inventory.medals).toHaveLength(4);
    expect(() => inventory.meltStack('ladder:score', 1)).toThrow(ValidationError);
    expect(() => inventory.meltStack('match:gold', 1)).toThrow(ValidationError);
  });

  it('removes the earlier medal when finish times tie', () => {
    const inventory = PlayerInventory.empty()
      .addMedal(medal('first', 'Silver', 5, { type: 'campaign', definitionId: 'chapter-i', instanceId: 'a' }))
      .addMedal(medal('second', 'Silver', 5, { type: 'campaign', definitionId: 'chapter-i', instanceId: 'b' }));
    const melted = inventory.meltStack('campaign:chapter-i', 1);
    expect(melted.medals.map(entry => entry.id)).toEqual(['medal-second']);
  });

  it('ranks gold mastery, gold ladder, silver mastery, silver ladder, finish stacks, then copper', () => {
    const masteryOld = medal('mastery-old', 'Gold', 1, {
      type: 'mastery', definitionId: 'chapter-i', metric: 'time', threshold: 14
    });
    const masteryNew = medal('mastery-new', 'Gold', 5, {
      type: 'mastery', definitionId: 'chapter-i', metric: 'score', threshold: 1000
    });
    const ladder = medal('ladder', 'Gold', 100, {
      type: 'ladder',
      ladderId: 'score/chapter/chapter-i/week',
      periodKey: '2026-W50',
      rank: 4,
      topPercent: 10,
      bracket: 'top10'
    });
    const silverMastery = medal('silver-mastery', 'Silver', 100, {
      type: 'mastery', definitionId: 'chapter-i', metric: 'time', threshold: 16
    });
    const silverLadder = medal('silver-ladder', 'Silver', 100, {
      type: 'ladder',
      ladderId: 'campaigns/global/day',
      periodKey: '2026-12-13',
      rank: 4,
      topPercent: 40,
      bracket: 'top50'
    });
    const finishEarly = medal('finish-1', 'Silver', 1, {
      type: 'campaign', definitionId: 'chapter-i', instanceId: 'a'
    });
    const finishLate = medal('finish-2', 'Silver', 9, {
      type: 'campaign', definitionId: 'chapter-i', instanceId: 'b'
    });
    const otherChapter = medal('finish-ii', 'Silver', 50, {
      type: 'campaign', definitionId: 'chapter-ii', instanceId: 'c'
    });
    const copperA = medal('copper-a', 'Copper', 1000, {
      type: 'match', issuerId: 1, enemyId: 0, gameLength: 'BO5'
    });
    const copperB = medal('copper-b', 'Copper', 1001, {
      type: 'match', issuerId: 1, enemyId: 0, gameLength: 'BO5'
    });

    const full = PlayerInventory.empty()
      .addMedal(masteryOld)
      .addMedal(ladder)
      .addMedal(silverMastery)
      .addMedal(silverLadder)
      .addMedal(finishEarly)
      .addMedal(finishLate)
      .addMedal(otherChapter)
      .addMedal(copperA)
      .addMedal(copperB)
      .addMedal(masteryNew);

    expect(full.mostValuable()).toEqual({
      type: 'mastery',
      madeOf: 'Gold',
      periodKey: null,
      boardId: null,
      definitionId: 'chapter-i',
      metric: 'score',
      threshold: 1000,
      count: 1
    });

    const withoutGoldMastery = full.meltMedal(masteryNew.id).meltMedal(masteryOld.id);
    expect(withoutGoldMastery.mostValuable()).toEqual({
      type: 'ladder',
      madeOf: 'Gold',
      periodKey: '2026-W50',
      boardId: 'score/chapter/chapter-i',
      definitionId: 'chapter-i',
      metric: null,
      threshold: null,
      count: 1
    });

    const silverMasteryLeft = withoutGoldMastery.meltMedal(ladder.id);
    expect(silverMasteryLeft.mostValuable()).toMatchObject({ type: 'mastery', madeOf: 'Silver', metric: 'time' });

    const silverLadderLeft = silverMasteryLeft.meltMedal(silverMastery.id);
    expect(silverLadderLeft.mostValuable()).toMatchObject({
      type: 'ladder',
      madeOf: 'Silver',
      boardId: 'campaigns/global',
      definitionId: null,
      periodKey: '2026-12-13'
    });

    const finishes = silverLadderLeft.meltMedal(silverLadder.id);
    expect(finishes.mostValuable()).toEqual({
      type: 'campaign',
      madeOf: 'Silver',
      periodKey: null,
      boardId: null,
      definitionId: 'chapter-ii',
      metric: null,
      threshold: null,
      count: 1
    });

    const chapterI = finishes.meltStack('campaign:chapter-ii', 1);
    expect(chapterI.mostValuable()).toEqual({
      type: 'campaign',
      madeOf: 'Silver',
      periodKey: null,
      boardId: null,
      definitionId: 'chapter-i',
      metric: null,
      threshold: null,
      count: 2
    });

    const copper = chapterI.meltStack('campaign:chapter-i', 2);
    expect(copper.mostValuable()).toEqual({
      type: 'match',
      madeOf: 'Copper',
      periodKey: null,
      boardId: null,
      definitionId: null,
      metric: null,
      threshold: null,
      count: 2
    });
    expect(PlayerInventory.empty().mostValuable()).toBeNull();
  });

  it('strips the clock suffix from a ladder id', () => {
    expect(boardIdFromLadderId('score/global/season')).toBe('score/global');
    expect(boardIdFromLadderId('score/chapter/chapter-i/day')).toBe('score/chapter/chapter-i');
  });
});
