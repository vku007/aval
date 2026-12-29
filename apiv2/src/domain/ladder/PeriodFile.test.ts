import { describe, expect, it } from 'vitest';
import type { VictoryFact } from './Board.js';
import { appendFact, openPeriod, readHistoryFile, readPeriodFile } from './PeriodFile.js';
import { ValidationError } from '../../shared/errors/index.js';

const END = 1764547200000;

function fact(instanceId: string, name = 'Ada'): VictoryFact {
  return {
    instanceId,
    playerId: 'user-1',
    name,
    definitionId: 'chapter-i',
    finishedAt: 1760000000000,
    total: 10,
    turns: 15,
    victories: 8,
    silver: 5,
    copper: 0
  };
}

function period(ids: string[], closed = false) {
  return readPeriodFile({
    periodKey: '2026-W50',
    clock: 'week',
    endAt: END,
    facts: ids.map(id => fact(id)),
    closed,
    results: []
  });
}

describe('PeriodFile', () => {
  it('appends a fact and keeps the facts already stored', () => {
    const file = period(['a']);
    const added = appendFact(file, fact('b', ''));
    expect(added.skipped).toBe(false);
    expect(added.file.facts.map(item => item.instanceId)).toEqual(['a', 'b']);
    expect(added.file.facts[1]?.name).toBe('');
    expect(file.facts.map(item => item.instanceId)).toEqual(['a']);
  });

  it('returns the same facts when the instance id is already present', () => {
    const file = period(['a', 'b']);
    const again = appendFact(file, fact('b'));
    expect(again.skipped).toBe(false);
    expect(again.file).toBe(file);
    expect(again.file.facts.map(item => item.instanceId)).toEqual(['a', 'b']);
  });

  it('does not add a fact to a closed file', () => {
    const file = period(['a'], true);
    const skipped = appendFact(file, fact('b'));
    expect(skipped).toEqual({ file, skipped: true });
    expect(skipped.file.facts.map(item => item.instanceId)).toEqual(['a']);
  });

  it('rejects a second instance id and an invalid shape', () => {
    expect(() => readPeriodFile({
      periodKey: '2026-W50',
      clock: 'week',
      endAt: END,
      facts: [fact('a'), fact('a')],
      closed: false,
      results: []
    })).toThrow(ValidationError);
    expect(() => openPeriod('2026-W50', 'week', END, { ...fact('a'), total: -1 })).toThrow(ValidationError);
  });

  it('reads a history file of period results', () => {
    const rows = readHistoryFile({
      rows: [{
        playerId: 'user-1',
        ladderId: 'score/global/week',
        periodKey: '2026-W50',
        endedAt: END,
        rank: 4,
        n: 40,
        topPercent: 10,
        bracket: null,
        granted: false
      }]
    }).rows;
    expect(rows[0]?.bracket).toBeNull();
    expect(() => readHistoryFile({ rows: [{ playerId: 'user-1' }] })).toThrow(ValidationError);
  });
});
