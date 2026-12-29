import type { CampaignDefinition, MasteryMetric } from '../campaign/CampaignDefinition.js';
import type { VictoryFact } from '../ladder/Board.js';
import { holdsMastery } from '../ladder/Mastery.js';
import type { PlayerMedal } from './PlayerMedal.js';
import { ValidationError } from '../../shared/errors/index.js';

export interface BestMark {
  value: number;
  instanceId: string;
  finishedAt: number;
}

/** Lifetime best per definition id. Missing reads as `{}`. */
export type PersonalBests = Record<string, Partial<Record<MasteryMetric, BestMark>>>;

export interface MetalGap {
  madeOf: 'Silver' | 'Gold';
  /** Time is `yourBest - threshold`. Score and silver are `threshold - yourBest`. */
  gap: number;
  threshold: number;
}

const METRICS: readonly MasteryMetric[] = ['time', 'score', 'silver', 'copper'];

export function emptyPersonalBests(): PersonalBests {
  return {};
}

/** Missing data reads as `{}`. Unknown metric keys are rejected. */
export function readPersonalBests(data: unknown): PersonalBests {
  if (data == null) {
    return {};
  }
  if (typeof data !== 'object' || Array.isArray(data)) {
    throw new ValidationError('personalBests must be an object');
  }
  const result: PersonalBests = {};
  for (const [definitionId, chapter] of Object.entries(data)) {
    if (typeof chapter !== 'object' || chapter === null || Array.isArray(chapter)) {
      throw new ValidationError(`personalBests.${definitionId} must be an object`);
    }
    const marks: Partial<Record<MasteryMetric, BestMark>> = {};
    for (const [metric, mark] of Object.entries(chapter)) {
      if (!isMetric(metric)) {
        throw new ValidationError(`Unknown personal best metric '${metric}'`);
      }
      marks[metric] = readMark(mark, `${definitionId}.${metric}`);
    }
    result[definitionId] = marks;
  }
  return result;
}

/**
 * Keep the better value for each metric on the fact's chapter.
 * Time keeps the lower turn count. An equal value keeps the earlier `finishedAt`.
 */
export function applyFact(bests: PersonalBests, fact: VictoryFact): PersonalBests {
  const chapter: Partial<Record<MasteryMetric, BestMark>> = { ...(bests[fact.definitionId] ?? {}) };
  for (const metric of METRICS) {
    const value = metricValue(metric, fact);
    const current = chapter[metric];
    const next: BestMark = { value, instanceId: fact.instanceId, finishedAt: fact.finishedAt };
    if (!current || better(metric, value, fact.finishedAt, current)) {
      chapter[metric] = next;
    }
  }
  return { ...bests, [fact.definitionId]: chapter };
}

/**
 * Gap to the next mastery metal this player does not hold and has not already reached.
 * Silver is considered before gold. A gap above zero is still short of that metal.
 * Time is `yourBest - threshold`. Score, silver, and copper are `threshold - yourBest`.
 * Held gold reports no gap. A missing best or an absent bar returns null.
 * When every remaining metal is already reached, the last one's gap is returned.
 */
export function gapToNextMetal(
  bests: PersonalBests,
  definition: CampaignDefinition,
  metric: MasteryMetric,
  held: readonly PlayerMedal[]
): MetalGap | null {
  if (holdsMastery(held, definition.id, metric, 'Gold')) {
    return null;
  }
  const best = bests[definition.id]?.[metric];
  if (!best) {
    return null;
  }
  const bar = definition.mastery?.[metric];
  if (!bar) {
    return null;
  }
  const options: { madeOf: 'Silver' | 'Gold'; threshold: number }[] = [];
  const silver = metalThreshold(bar.silver);
  const gold = metalThreshold(bar.gold);
  if (silver !== null && !holdsMastery(held, definition.id, metric, 'Silver')) {
    options.push({ madeOf: 'Silver', threshold: silver });
  }
  if (gold !== null) {
    options.push({ madeOf: 'Gold', threshold: gold });
  }
  let last: MetalGap | null = null;
  for (const option of options) {
    const gap = metric === 'time' ? best.value - option.threshold : option.threshold - best.value;
    const result = { madeOf: option.madeOf, gap, threshold: option.threshold };
    if (gap > 0) {
      return result;
    }
    last = result;
  }
  return last;
}

function better(metric: MasteryMetric, value: number, finishedAt: number, current: BestMark): boolean {
  if (value === current.value) {
    return finishedAt < current.finishedAt;
  }
  if (metric === 'time') {
    return value < current.value;
  }
  return value > current.value;
}

function metricValue(metric: MasteryMetric, fact: VictoryFact): number {
  if (metric === 'time') {
    return fact.turns;
  }
  if (metric === 'score') {
    return fact.total;
  }
  if (metric === 'silver') {
    return fact.silver;
  }
  return fact.copper;
}

function metalThreshold(value: number | null | undefined): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  return value;
}

function isMetric(value: string): value is MasteryMetric {
  return value === 'time' || value === 'score' || value === 'silver' || value === 'copper';
}

function readMark(value: unknown, label: string): BestMark {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ValidationError(`personalBests.${label} must be an object`);
  }
  const mark = value as Record<string, unknown>;
  if (typeof mark.value !== 'number' || !Number.isInteger(mark.value)) {
    throw new ValidationError(`personalBests.${label}.value must be an integer`);
  }
  if (typeof mark.instanceId !== 'string' || mark.instanceId.length === 0) {
    throw new ValidationError(`personalBests.${label}.instanceId is required`);
  }
  if (typeof mark.finishedAt !== 'number' || !Number.isInteger(mark.finishedAt)) {
    throw new ValidationError(`personalBests.${label}.finishedAt must be an integer`);
  }
  return { value: mark.value, instanceId: mark.instanceId, finishedAt: mark.finishedAt };
}
