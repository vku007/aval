import { describe, expect, it } from 'vitest';
import { isRewarded, rewardedBoardIds } from './Boards.js';

describe('Boards', () => {
  it('rewards day score and campaigns, both global', () => {
    expect(isRewarded('score/global', 'day')).toBe(true);
    expect(isRewarded('campaigns/global', 'day')).toBe(true);
    expect(isRewarded('score/chapter/chapter-i', 'day')).toBe(false);
    expect(isRewarded('campaigns/chapter/chapter-i', 'day')).toBe(false);
    expect(isRewarded('silver/global', 'day')).toBe(false);
    expect(isRewarded('record/chapter/chapter-i/time', 'day')).toBe(false);
    expect(rewardedBoardIds('day', ['chapter-i'])).toEqual(['score/global', 'campaigns/global']);
  });

  it('rewards week global score, each chapter score, and global campaigns', () => {
    expect(isRewarded('score/global', 'week')).toBe(true);
    expect(isRewarded('score/chapter/chapter-i', 'week')).toBe(true);
    expect(isRewarded('score/chapter/chapter-ii', 'week')).toBe(true);
    expect(isRewarded('campaigns/global', 'week')).toBe(true);
    expect(isRewarded('campaigns/chapter/chapter-i', 'week')).toBe(false);
    expect(isRewarded('campaigns/global', 'season')).toBe(false);
    expect(isRewarded('silver/chapter/chapter-i', 'week')).toBe(false);
    expect(isRewarded('record/chapter/chapter-i/score', 'season')).toBe(false);
    expect(rewardedBoardIds('week', ['chapter-i', 'chapter-ii'])).toEqual([
      'score/global',
      'score/chapter/chapter-i',
      'score/chapter/chapter-ii',
      'campaigns/global'
    ]);
  });

  it('rewards season global score and each chapter score', () => {
    expect(isRewarded('score/global', 'season')).toBe(true);
    expect(isRewarded('score/chapter/chapter-i', 'season')).toBe(true);
    expect(isRewarded('campaigns/global', 'season')).toBe(false);
    expect(isRewarded('score/chapter/chapter-i', 'day')).toBe(false);
    expect(rewardedBoardIds('season', ['chapter-i'])).toEqual([
      'score/global',
      'score/chapter/chapter-i'
    ]);
    expect(rewardedBoardIds('week', [])).toEqual(['score/global', 'campaigns/global']);
  });
});
