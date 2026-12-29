import type { CampaignDefinition, MasteryMetric } from '../campaign/CampaignDefinition.js';
import type { MedalMetal, PlayerMedal } from '../player/PlayerMedal.js';
import type { VictoryFact } from './Board.js';

export interface MasteryGrant {
  metric: MasteryMetric;
  madeOf: 'Gold' | 'Silver';
  threshold: number;
}

const METRICS: readonly MasteryMetric[] = ['time', 'score', 'silver', 'copper'];
const METALS: readonly { key: 'gold' | 'silver'; madeOf: 'Gold' | 'Silver' }[] = [
  { key: 'gold', madeOf: 'Gold' },
  { key: 'silver', madeOf: 'Silver' }
];

/**
 * Medals this victory newly crosses. Thresholds come from the definition.
 * One run can grant silver and gold for the same metric. A metal already held is skipped.
 * Gold is listed before silver. Metrics follow time, score, silver, copper.
 */
export function masteryGrants(
  definition: CampaignDefinition,
  fact: VictoryFact,
  held: readonly PlayerMedal[]
): MasteryGrant[] {
  if (fact.definitionId !== definition.id) {
    return [];
  }
  const mastery = definition.mastery;
  if (!mastery) {
    return [];
  }
  const grants: MasteryGrant[] = [];
  for (const metric of METRICS) {
    const bar = mastery[metric];
    if (!bar) {
      continue;
    }
    for (const metal of METALS) {
      const threshold = bar[metal.key];
      if (threshold === null || threshold === undefined) {
        continue;
      }
      if (!crosses(metric, fact, threshold)) {
        continue;
      }
      if (holdsMastery(held, definition.id, metric, metal.madeOf)) {
        continue;
      }
      grants.push({ metric, madeOf: metal.madeOf, threshold });
    }
  }
  return grants;
}

/** True when `held` already contains this chapter, metric, and metal. */
export function holdsMastery(
  held: readonly PlayerMedal[],
  definitionId: string,
  metric: MasteryMetric,
  madeOf: MedalMetal
): boolean {
  return held.some(medal => {
    return medal.madeOf === madeOf
      && medal.source.type === 'mastery'
      && medal.source.definitionId === definitionId
      && medal.source.metric === metric;
  });
}

function crosses(metric: MasteryMetric, fact: VictoryFact, threshold: number): boolean {
  const value = factValue(metric, fact);
  if (metric === 'time') {
    return value <= threshold;
  }
  return value >= threshold;
}

function factValue(metric: MasteryMetric, fact: VictoryFact): number {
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
