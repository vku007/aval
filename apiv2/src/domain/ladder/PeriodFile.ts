import { ValidationError } from '../../shared/errors/index.js';
import type { VictoryFact } from './Board.js';
import type { Clock } from './Period.js';

export interface PeriodResult {
  playerId: string;
  ladderId: string;
  periodKey: string;
  endedAt: number;
  rank: number;
  n: number;
  topPercent: number;
  bracket: 'top10' | 'top50' | null;
  granted: boolean;
}

export interface PeriodFile {
  periodKey: string;
  clock: Clock;
  endAt: number;
  facts: VictoryFact[];
  closed: boolean;
  results: PeriodResult[];
}

export interface HistoryFile {
  rows: PeriodResult[];
}

const PERIOD_KEYS = ['periodKey', 'clock', 'endAt', 'facts', 'closed', 'results'];
const FACT_KEYS = ['instanceId', 'playerId', 'name', 'definitionId', 'finishedAt', 'total', 'turns', 'victories', 'silver', 'copper'];
const RESULT_KEYS = ['playerId', 'ladderId', 'periodKey', 'endedAt', 'rank', 'n', 'topPercent', 'bracket', 'granted'];

export function readPeriodFile(data: unknown): PeriodFile {
  if (!isRecord(data)) {
    throw new ValidationError('Period file must be an object');
  }
  assertKnownKeys(data, PERIOD_KEYS, 'Period file');
  const facts = readFactList(data.facts);
  return {
    periodKey: readText(data.periodKey, 'periodKey'),
    clock: readClock(data.clock),
    endAt: readNonNegative(data.endAt, 'endAt'),
    facts,
    closed: readBoolean(data.closed, 'closed'),
    results: readResultList(data.results)
  };
}

export function readHistoryFile(data: unknown): HistoryFile {
  if (!isRecord(data)) {
    throw new ValidationError('History file must be an object');
  }
  assertKnownKeys(data, ['rows'], 'History file');
  if (!Object.prototype.hasOwnProperty.call(data, 'rows')) {
    throw new ValidationError('History file rows is required');
  }
  return { rows: readResultList(data.rows) };
}

/** A new open period that already holds one fact. */
export function openPeriod(periodKey: string, clock: Clock, endAt: number, fact: VictoryFact): PeriodFile {
  return readPeriodFile({
    periodKey,
    clock,
    endAt,
    facts: [fact],
    closed: false,
    results: []
  });
}

/**
 * Closed files gain nothing. A fact whose instanceId is already stored is not added again.
 * Other facts stay.
 */
export function appendFact(file: PeriodFile, fact: VictoryFact): { file: PeriodFile; skipped: boolean } {
  const clean = readVictoryFact(fact);
  if (file.closed) {
    return { file, skipped: true };
  }
  if (file.facts.some(existing => existing.instanceId === clean.instanceId)) {
    return { file, skipped: false };
  }
  return {
    file: {
      periodKey: file.periodKey,
      clock: file.clock,
      endAt: file.endAt,
      facts: [...file.facts, clean],
      closed: file.closed,
      results: [...file.results]
    },
    skipped: false
  };
}

function readFactList(data: unknown): VictoryFact[] {
  if (!Array.isArray(data)) {
    throw new ValidationError('Period facts must be an array');
  }
  const facts: VictoryFact[] = [];
  const seen = new Set<string>();
  for (const entry of data) {
    const fact = readVictoryFact(entry);
    if (seen.has(fact.instanceId)) {
      throw new ValidationError(`Duplicate victory fact '${fact.instanceId}'`);
    }
    seen.add(fact.instanceId);
    facts.push(fact);
  }
  return facts;
}

function readVictoryFact(data: unknown): VictoryFact {
  if (!isRecord(data)) {
    throw new ValidationError('Victory fact must be an object');
  }
  assertKnownKeys(data, FACT_KEYS, 'Victory fact');
  return {
    instanceId: readText(data.instanceId, 'instanceId'),
    playerId: readText(data.playerId, 'playerId'),
    name: readName(data.name),
    definitionId: readText(data.definitionId, 'definitionId'),
    finishedAt: readNonNegative(data.finishedAt, 'finishedAt'),
    total: readNonNegative(data.total, 'total'),
    turns: readNonNegative(data.turns, 'turns'),
    victories: readNonNegative(data.victories, 'victories'),
    silver: readNonNegative(data.silver, 'silver'),
    copper: readNonNegative(data.copper, 'copper')
  };
}

function readResultList(data: unknown): PeriodResult[] {
  if (!Array.isArray(data)) {
    throw new ValidationError('Period results must be an array');
  }
  return data.map(entry => readPeriodResult(entry));
}

function readPeriodResult(data: unknown): PeriodResult {
  if (!isRecord(data)) {
    throw new ValidationError('Period result must be an object');
  }
  assertKnownKeys(data, RESULT_KEYS, 'Period result');
  return {
    playerId: readText(data.playerId, 'playerId'),
    ladderId: readText(data.ladderId, 'ladderId'),
    periodKey: readText(data.periodKey, 'periodKey'),
    endedAt: readNonNegative(data.endedAt, 'endedAt'),
    rank: readPositive(data.rank, 'rank'),
    n: readPositive(data.n, 'n'),
    topPercent: readPositive(data.topPercent, 'topPercent'),
    bracket: readBracket(data.bracket),
    granted: readBoolean(data.granted, 'granted')
  };
}

function readClock(value: unknown): Clock {
  if (value !== 'day' && value !== 'week' && value !== 'season') {
    throw new ValidationError('Period clock must be day, week, or season');
  }
  return value;
}

function readBracket(value: unknown): 'top10' | 'top50' | null {
  if (value === null) {
    return null;
  }
  if (value !== 'top10' && value !== 'top50') {
    throw new ValidationError('Period bracket must be top10, top50, or null');
  }
  return value;
}

function readName(value: unknown): string {
  if (typeof value !== 'string') {
    throw new ValidationError('Victory fact name must be a string');
  }
  return value;
}

function readText(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new ValidationError(`${label} is required`);
  }
  return value;
}

function readBoolean(value: unknown, label: string): boolean {
  if (typeof value !== 'boolean') {
    throw new ValidationError(`${label} must be a boolean`);
  }
  return value;
}

function readPositive(value: unknown, label: string): number {
  const parsed = readNonNegative(value, label);
  if (parsed < 1) {
    throw new ValidationError(`${label} must be a positive integer`);
  }
  return parsed;
}

function readNonNegative(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new ValidationError(`${label} must be a non-negative integer`);
  }
  return value;
}

function assertKnownKeys(record: Record<string, unknown>, allowed: readonly string[], label: string): void {
  for (const key of Object.keys(record)) {
    if (!allowed.includes(key)) {
      throw new ValidationError(`${label} has unknown key '${key}'`);
    }
  }
  for (const key of allowed) {
    if (!Object.prototype.hasOwnProperty.call(record, key)) {
      throw new ValidationError(`${label} ${key} is required`);
    }
  }
}

function isRecord(data: unknown): data is Record<string, unknown> {
  return typeof data === 'object' && data !== null && !Array.isArray(data);
}
