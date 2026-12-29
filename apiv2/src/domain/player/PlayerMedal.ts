import type { MasteryMetric } from '../campaign/CampaignDefinition.js';
import { ValidationError } from '../../shared/errors/index.js';

export const MEDAL_METALS = ['Copper', 'Silver', 'Gold'] as const;
export type MedalMetal = (typeof MEDAL_METALS)[number];

export interface MatchMedalSource {
  type: 'match';
  issuerId: number;
  enemyId: number;
  gameLength: string;
}

export interface CampaignMedalSource {
  type: 'campaign';
  definitionId: string;
  instanceId: string;
}

export interface LadderMedalSource {
  type: 'ladder';
  ladderId: string;
  periodKey: string;
  rank: number;
  topPercent: number;
  bracket: 'top10' | 'top50';
}

export interface MasteryMedalSource {
  type: 'mastery';
  definitionId: string;
  metric: MasteryMetric;
  threshold: number;
}

export type MedalSource = MatchMedalSource | CampaignMedalSource | LadderMedalSource | MasteryMedalSource;

/** `medal-` plus the suffix the caller passes. */
export function medalId(suffix: string): string {
  if (typeof suffix !== 'string' || suffix.length === 0 || /\s/.test(suffix)) {
    throw new ValidationError('Medal id suffix must be a non-empty string');
  }
  return `medal-${suffix}`;
}

export class PlayerMedal {
  readonly id: string;
  readonly madeOf: MedalMetal;
  readonly weight: number;
  readonly createdTime: number;
  readonly source: MedalSource;

  constructor(id: string, madeOf: MedalMetal, weight: number, createdTime: number, source: MedalSource) {
    this.id = readId(id);
    this.madeOf = readMetal(madeOf);
    this.weight = readPositiveInt(weight, 'Medal weight');
    this.createdTime = readTime(createdTime);
    this.source = readSource(source);
  }

  /**
   * A match medal with no weight reads as weight 1.
   * Every other medal requires a positive integer weight.
   */
  static fromJSON(data: unknown): PlayerMedal {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new ValidationError('Invalid medal data: must be an object');
    }
    const record = data as Record<string, unknown>;
    const source = readSource(record.source);
    const weight = record.weight === undefined || record.weight === null
      ? defaultWeight(source)
      : readPositiveInt(record.weight, 'Medal weight');
    return new PlayerMedal(
      readId(record.id),
      readMetal(record.madeOf),
      weight,
      readTime(record.createdTime),
      source
    );
  }

  toJSON(): {
    id: string;
    madeOf: MedalMetal;
    weight: number;
    createdTime: number;
    source: MedalSource;
  } {
    return {
      id: this.id,
      madeOf: this.madeOf,
      weight: this.weight,
      createdTime: this.createdTime,
      source: { ...this.source }
    };
  }
}

function defaultWeight(source: MedalSource): number {
  if (source.type === 'match') {
    return 1;
  }
  throw new ValidationError('Medal weight is required');
}

function readId(value: unknown): string {
  if (typeof value !== 'string' || !/^medal-\S+$/.test(value)) {
    throw new ValidationError('Medal id must be medal- followed by a suffix');
  }
  return value;
}

function readMetal(value: unknown): MedalMetal {
  if (value !== 'Copper' && value !== 'Silver' && value !== 'Gold') {
    throw new ValidationError('Medal madeOf must be Copper, Silver, or Gold');
  }
  return value;
}

function readPositiveInt(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    throw new ValidationError(`${label} must be a positive integer`);
  }
  return value;
}

function readTime(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new ValidationError('Medal createdTime must be a non-negative integer');
  }
  return value;
}

function readSource(value: unknown): MedalSource {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ValidationError('Medal source must be an object');
  }
  const source = value as Record<string, unknown>;
  if (source.type === 'match') {
    return {
      type: 'match',
      issuerId: readNonNegativeInt(source.issuerId, 'issuerId'),
      enemyId: readNonNegativeInt(source.enemyId, 'enemyId'),
      gameLength: readText(source.gameLength, 'gameLength')
    };
  }
  if (source.type === 'campaign') {
    return {
      type: 'campaign',
      definitionId: readText(source.definitionId, 'definitionId'),
      instanceId: readText(source.instanceId, 'instanceId')
    };
  }
  if (source.type === 'ladder') {
    return {
      type: 'ladder',
      ladderId: readText(source.ladderId, 'ladderId'),
      periodKey: readText(source.periodKey, 'periodKey'),
      rank: readPositiveInt(source.rank, 'rank'),
      topPercent: readPositiveInt(source.topPercent, 'topPercent'),
      bracket: readBracket(source.bracket)
    };
  }
  if (source.type === 'mastery') {
    return {
      type: 'mastery',
      definitionId: readText(source.definitionId, 'definitionId'),
      metric: readMetric(source.metric),
      threshold: readInteger(source.threshold, 'threshold')
    };
  }
  throw new ValidationError('Medal source type must be campaign, ladder, mastery, or match');
}

function readBracket(value: unknown): 'top10' | 'top50' {
  if (value !== 'top10' && value !== 'top50') {
    throw new ValidationError('Ladder bracket must be top10 or top50');
  }
  return value;
}

function readMetric(value: unknown): MasteryMetric {
  if (value !== 'time' && value !== 'score' && value !== 'silver' && value !== 'copper') {
    throw new ValidationError('Mastery metric must be time, score, silver, or copper');
  }
  return value;
}

function readText(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new ValidationError(`Medal ${label} is required`);
  }
  return value;
}

function readNonNegativeInt(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new ValidationError(`Medal ${label} must be a non-negative integer`);
  }
  return value;
}

function readInteger(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new ValidationError(`Medal ${label} must be an integer`);
  }
  return value;
}
