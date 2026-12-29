import { describe, expect, it } from 'vitest';
import { medalId, PlayerMedal } from './PlayerMedal.js';
import { ValidationError } from '../../shared/errors/index.js';

describe('PlayerMedal', () => {
  it('builds an id from the caller suffix', () => {
    expect(medalId('run-1')).toBe('medal-run-1');
    expect(() => medalId('')).toThrow(ValidationError);
  });

  it('reads a match medal with no weight as weight 1', () => {
    const medal = PlayerMedal.fromJSON({
      id: 'medal-m1',
      madeOf: 'Copper',
      createdTime: 5,
      source: { type: 'match', issuerId: 1001, enemyId: 0, gameLength: 'BO5' }
    });
    expect(medal.weight).toBe(1);
    expect(medal.toJSON()).toMatchObject({
      id: 'medal-m1',
      madeOf: 'Copper',
      weight: 1,
      source: { type: 'match', issuerId: 1001, enemyId: 0, gameLength: 'BO5' }
    });
  });

  it('keeps campaign, ladder, and mastery sources', () => {
    const campaign = new PlayerMedal(medalId('run-1'), 'Silver', 1, 10, {
      type: 'campaign',
      definitionId: 'chapter-i',
      instanceId: 'run-1'
    });
    const ladder = new PlayerMedal(medalId('week'), 'Gold', 1, 11, {
      type: 'ladder',
      ladderId: 'score/chapter/chapter-i/week',
      periodKey: '2026-W50',
      rank: 4,
      topPercent: 10,
      bracket: 'top10'
    });
    const mastery = new PlayerMedal(medalId('time'), 'Gold', 1, 12, {
      type: 'mastery',
      definitionId: 'chapter-i',
      metric: 'time',
      threshold: 14
    });

    expect(PlayerMedal.fromJSON(campaign.toJSON()).source).toEqual(campaign.source);
    expect(PlayerMedal.fromJSON(ladder.toJSON()).source).toEqual(ladder.source);
    expect(PlayerMedal.fromJSON(mastery.toJSON()).source).toEqual(mastery.source);
  });

  it('requires a weight on medals that are not a match', () => {
    expect(() => PlayerMedal.fromJSON({
      id: 'medal-run-1',
      madeOf: 'Silver',
      createdTime: 1,
      source: { type: 'campaign', definitionId: 'chapter-i', instanceId: 'run-1' }
    })).toThrow(ValidationError);
    expect(() => new PlayerMedal('medal-x', 'Gold', 0, 1, {
      type: 'mastery',
      definitionId: 'chapter-i',
      metric: 'time',
      threshold: 14
    })).toThrow(ValidationError);
  });
});
