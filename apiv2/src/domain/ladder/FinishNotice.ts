import { ValidationError } from '../../shared/errors/index.js';

export interface FinishNotice {
  coins: { gold: number; silver: number };
  medal: boolean;
  mastery: { metric: 'time' | 'score' | 'silver' | 'copper'; madeOf: 'Gold' | 'Silver'; threshold: number }[];
  records: { metric: 'time' | 'score' | 'silver' | 'copper'; value: number; gap: number | null; madeOf: 'Gold' | 'Silver' | null }[];
  weekly?: { before?: number; after: number };
  skippedClocks: Array<'day' | 'week' | 'season'>;
}

type Metric = FinishNotice['mastery'][number]['metric'];
type MasteryMetal = FinishNotice['mastery'][number]['madeOf'];
type ClockName = FinishNotice['skippedClocks'][number];

const NOTICE_KEYS = ['coins', 'medal', 'mastery', 'records', 'weekly', 'skippedClocks'];
const COIN_KEYS = ['gold', 'silver'];
const MASTERY_KEYS = ['metric', 'madeOf', 'threshold'];
const RECORD_KEYS = ['metric', 'value', 'gap', 'madeOf'];
const WEEKLY_KEYS = ['before', 'after'];

/** Missing data is absent. A present but invalid shape throws. */
export function readFinishNotice(data: unknown): FinishNotice | undefined {
  if (data == null) {
    return undefined;
  }
  if (!isRecord(data)) {
    throw new ValidationError('Finish notice must be an object');
  }
  assertKnownKeys(data, NOTICE_KEYS, 'Finish notice');
  requireKey(data, 'coins');
  requireKey(data, 'medal');
  requireKey(data, 'mastery');
  requireKey(data, 'records');
  requireKey(data, 'skippedClocks');

  const notice: FinishNotice = {
    coins: readCoins(data.coins),
    medal: readBoolean(data.medal, 'Finish notice medal'),
    mastery: readList(data.mastery, 'Finish notice mastery', readMastery),
    records: readList(data.records, 'Finish notice records', readRecordLine),
    skippedClocks: readList(data.skippedClocks, 'Finish notice skippedClocks', readClockName)
  };
  if (Object.prototype.hasOwnProperty.call(data, 'weekly')) {
    notice.weekly = readWeekly(data.weekly);
  }
  return notice;
}

function readCoins(data: unknown): FinishNotice['coins'] {
  if (!isRecord(data)) {
    throw new ValidationError('Finish notice coins must be an object');
  }
  assertKnownKeys(data, COIN_KEYS, 'Finish notice coins');
  return {
    gold: readNonNegative(data.gold, 'Finish notice coins.gold'),
    silver: readNonNegative(data.silver, 'Finish notice coins.silver')
  };
}

function readMastery(data: unknown): FinishNotice['mastery'][number] {
  if (!isRecord(data)) {
    throw new ValidationError('Finish notice mastery entry must be an object');
  }
  assertKnownKeys(data, MASTERY_KEYS, 'Finish notice mastery');
  return {
    metric: readMetric(data.metric, 'Finish notice mastery'),
    madeOf: readMetal(data.madeOf, 'Finish notice mastery madeOf'),
    threshold: readNonNegative(data.threshold, 'Finish notice mastery threshold')
  };
}

function readRecordLine(data: unknown): FinishNotice['records'][number] {
  if (!isRecord(data)) {
    throw new ValidationError('Finish notice record must be an object');
  }
  assertKnownKeys(data, RECORD_KEYS, 'Finish notice record');
  return {
    metric: readMetric(data.metric, 'Finish notice record'),
    value: readNonNegative(data.value, 'Finish notice record value'),
    gap: readGap(data.gap),
    madeOf: readMetalOrNull(data.madeOf, 'Finish notice record madeOf')
  };
}

function readWeekly(data: unknown): NonNullable<FinishNotice['weekly']> {
  if (!isRecord(data)) {
    throw new ValidationError('Finish notice weekly must be an object');
  }
  assertKnownKeys(data, WEEKLY_KEYS, 'Finish notice weekly');
  if (!Object.prototype.hasOwnProperty.call(data, 'after')) {
    throw new ValidationError('Finish notice weekly.after is required');
  }
  const weekly: NonNullable<FinishNotice['weekly']> = {
    after: readNonNegative(data.after, 'Finish notice weekly.after')
  };
  if (Object.prototype.hasOwnProperty.call(data, 'before')) {
    weekly.before = readNonNegative(data.before, 'Finish notice weekly.before');
  }
  return weekly;
}

function readList<T>(data: unknown, label: string, read: (entry: unknown) => T): T[] {
  if (!Array.isArray(data)) {
    throw new ValidationError(`${label} must be an array`);
  }
  return data.map(entry => read(entry));
}

function readGap(value: unknown): number | null {
  if (value === null) {
    return null;
  }
  return readInteger(value, 'Finish notice record gap');
}

function readMetric(value: unknown, label: string): Metric {
  if (value !== 'time' && value !== 'score' && value !== 'silver' && value !== 'copper') {
    throw new ValidationError(`${label} metric must be time, score, silver, or copper`);
  }
  return value;
}

function readMetal(value: unknown, label: string): MasteryMetal {
  if (value !== 'Gold' && value !== 'Silver') {
    throw new ValidationError(`${label} must be Gold or Silver`);
  }
  return value;
}

function readMetalOrNull(value: unknown, label: string): MasteryMetal | null {
  if (value === null) {
    return null;
  }
  return readMetal(value, label);
}

function readClockName(value: unknown): ClockName {
  if (value !== 'day' && value !== 'week' && value !== 'season') {
    throw new ValidationError('Finish notice skipped clock must be day, week, or season');
  }
  return value;
}

function readBoolean(value: unknown, label: string): boolean {
  if (typeof value !== 'boolean') {
    throw new ValidationError(`${label} must be a boolean`);
  }
  return value;
}

function readNonNegative(value: unknown, label: string): number {
  const parsed = readInteger(value, label);
  if (parsed < 0) {
    throw new ValidationError(`${label} must be a non-negative integer`);
  }
  return parsed;
}

function readInteger(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new ValidationError(`${label} must be an integer`);
  }
  return value;
}

function requireKey(record: Record<string, unknown>, key: string): void {
  if (!Object.prototype.hasOwnProperty.call(record, key)) {
    throw new ValidationError(`Finish notice ${key} is required`);
  }
}

function assertKnownKeys(record: Record<string, unknown>, allowed: readonly string[], label: string): void {
  for (const key of Object.keys(record)) {
    if (!allowed.includes(key)) {
      throw new ValidationError(`${label} has unknown key '${key}'`);
    }
  }
}

function isRecord(data: unknown): data is Record<string, unknown> {
  return typeof data === 'object' && data !== null && !Array.isArray(data);
}
