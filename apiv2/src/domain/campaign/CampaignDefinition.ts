import type { CurrencyStack, ItemStack } from './CampaignInventory.js';
import type { ServerTile, StoredRules } from './Tile.js';

/** Personal lines on one published chapter. Absent metals are not offered. */
export type MasteryMetric = 'time' | 'score' | 'silver' | 'copper';

export interface MasteryMetals {
  silver?: number | null;
  gold?: number | null;
}

export interface DefinitionMastery {
  time?: MasteryMetals | null;
  score?: MasteryMetals | null;
  silver?: MasteryMetals | null;
  copper?: MasteryMetals | null;
}

export interface CampaignDefinition {
  id: string;
  title: string;
  goal: string;
  rulesetVersion: number;
  rules: StoredRules;
  startingInventory: { items: ItemStack; currencies: CurrencyStack };
  tiles: ServerTile[];
  mastery?: DefinitionMastery | null;
}
