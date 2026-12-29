import { describe, expect, it } from 'vitest';
import { readFinishNotice, type FinishNotice } from './FinishNotice.js';
import { ValidationError } from '../../shared/errors/index.js';

const notice: FinishNotice = {
  coins: { gold: 0, silver: 5 },
  medal: true,
  mastery: [{ metric: 'time', madeOf: 'Gold', threshold: 14 }],
  records: [{ metric: 'time', value: 15, gap: 1, madeOf: 'Gold' }],
  weekly: { before: 31, after: 18 },
  skippedClocks: []
};

describe('FinishNotice', () => {
  it('reads a finish notice and keeps an absent weekly.before', () => {
    expect(readFinishNotice(notice)).toEqual(notice);
    expect(readFinishNotice({
      ...notice,
      records: [{ metric: 'score', value: 10, gap: null, madeOf: null }],
      weekly: { after: 18 }
    })?.weekly).toEqual({ after: 18 });
    expect(readFinishNotice(undefined)).toBeUndefined();
    expect(readFinishNotice(null)).toBeUndefined();
  });

  it('rejects an invalid shape', () => {
    expect(() => readFinishNotice({ medal: true })).toThrow(ValidationError);
    expect(() => readFinishNotice({ ...notice, coins: { gold: -1, silver: 0 } })).toThrow(ValidationError);
    expect(() => readFinishNotice({ ...notice, mastery: [{ metric: 'time', madeOf: 'Copper', threshold: 14 }] })).toThrow(ValidationError);
    expect(() => readFinishNotice({ ...notice, skippedClocks: ['year'] })).toThrow(ValidationError);
  });
});
