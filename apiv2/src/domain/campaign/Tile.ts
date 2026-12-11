import type { ItemStack, CurrencyStack, MineProduct } from './CampaignInventory.js';
import type { Garrison } from './Garrison.js';
import type { ScoreWeights } from './CampaignScore.js';
import { ITEM_KEYS, type InventoryItemKey } from '../value-object/GamePlayerInventory.js';

export type TileDifficulty = 'easy' | 'normal' | 'hard';
export type TileRounds = 'BO5' | 'BO7';
export type TileOwner = 'player' | 'neutral';

export interface Stash {
  id: string;
  items: ItemStack;
  currencies: CurrencyStack;
  found: boolean;
}

/**
 * Server tile. Never sent whole to the client.
 * `acquiredTurn` is the turnNumber when the player captured it.
 * Null means the player started with it, so the first End Turn pays it.
 */
export interface ServerTile {
  q: number;
  r: number;
  enabled: boolean;
  owner: TileOwner | null;
  revealed: boolean;
  objective: boolean;
  product: MineProduct | null;
  mines: number;
  maxMines: number;
  stashes: Stash[];
  difficulty: TileDifficulty | null;
  rounds: TileRounds | null;
  label: string;
  /** Present on every tile the player does not own. Cleared when the tile is captured. */
  garrison: Garrison | null;
  victoryReward: { items: ItemStack; currencies: CurrencyStack };
  dugThisTurn: boolean;
  searchedThisTurn: boolean;
  increasedThisTurn: boolean;
  acquiredTurn: number | null;
}

export type BattleEntry = 'fee' | 'wager';

export interface StoredRules {
  digCost: number;
  searchCost: number;
  increaseMinesCost: number;
  /**
   * Absent means `wager`, so a run stored before the fee still debits `battleKit`.
   * `fee` charges `attackFee` copper and moves every campaign item.
   */
  battleEntry?: BattleEntry;
  /** Copper charged when `battleEntry` is `fee`. */
  attackFee?: number;
  /** Present on a wager chapter. Chapter I omits it. */
  battleKit?: ItemStack;
  marketplace: ItemStack;
  scoreWeights: ScoreWeights;
  economyConsumesActionPoint: boolean;
  actionPointsPerTurn: number;
  /** Largest Stone size in one throw. Absent uses 9. */
  maxStonePerTurn?: number;
  /** Largest Scissors size in one throw. Absent uses 4. */
  maxScissorsPerTurn?: number;
  /** Largest Paper size in one throw. Absent uses 7. */
  maxPaperPerTurn?: number;
  /**
   * Largest count of each item the purse will accept.
   * A missing object or key uses the battle-table defaults.
   */
  inventoryCaps?: Partial<Record<InventoryItemKey, number>>;
}

/** Same numbers as an extended game that omits its turn caps. */
export const TURN_CAP_DEFAULTS = {
  maxStonePerTurn: 9,
  maxScissorsPerTurn: 4,
  maxPaperPerTurn: 7
} as const;

export interface TurnCaps {
  maxStonePerTurn: number;
  maxScissorsPerTurn: number;
  maxPaperPerTurn: number;
}

/**
 * Caps for a campaign battle. A missing or invalid stored value uses the default
 * for that gesture, so a run saved before these fields still throws 9, 4, and 7.
 */
export function turnCapsOf(rules?: {
  maxStonePerTurn?: unknown;
  maxScissorsPerTurn?: unknown;
  maxPaperPerTurn?: unknown;
} | null): TurnCaps {
  return {
    maxStonePerTurn: readTurnCap(rules?.maxStonePerTurn, TURN_CAP_DEFAULTS.maxStonePerTurn),
    maxScissorsPerTurn: readTurnCap(rules?.maxScissorsPerTurn, TURN_CAP_DEFAULTS.maxScissorsPerTurn),
    maxPaperPerTurn: readTurnCap(rules?.maxPaperPerTurn, TURN_CAP_DEFAULTS.maxPaperPerTurn)
  };
}

function readTurnCap(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 1) {
    return value;
  }
  return fallback;
}

/** Same numbers as the battle storage tables: items 4×6, NA 2×4, NT 2×3. */
export const INVENTORY_CAP_DEFAULTS: Record<InventoryItemKey, number> = {
  stones: 24,
  scissors: 24,
  papers: 24,
  NA_effect_stone: 8,
  NA_effect_scissors: 8,
  NA_effect_papers: 8,
  NT_effect: 6
};

export type InventoryCaps = Record<InventoryItemKey, number>;

/**
 * Caps for the player's campaign purse. A missing or invalid stored value uses
 * the default for that stack, so a run saved before these fields still holds
 * 24, 24, 24, 8, 8, 8, and 6.
 */
export function inventoryCapsOf(rules?: {
  inventoryCaps?: Partial<Record<string, unknown>> | null;
} | null): InventoryCaps {
  const stored = rules?.inventoryCaps;
  const caps = {} as InventoryCaps;
  for (const key of ITEM_KEYS) {
    caps[key] = readInventoryCap(stored?.[key], INVENTORY_CAP_DEFAULTS[key]);
  }
  return caps;
}

function readInventoryCap(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0) {
    return value;
  }
  return fallback;
}

export interface ActiveBattleState {
  attackId: string;
  battleSeed: number;
  gameId: string | null;
  q: number;
  r: number;
  /** Kit that left the campaign. Absent on a fee attack. */
  wager?: ItemStack;
  /** Every item that left the campaign on a fee attack. */
  committedItems?: ItemStack;
  /** Copper charged for a fee attack. Absent on a wager attack. */
  feeCopper?: number;
  resolved: boolean;
}

export interface ResolvedAttack {
  attackId: string;
  gameId: string;
}

export type CampaignLogType =
  | 'income'
  | 'dig'
  | 'search'
  | 'purchase'
  | 'attack'
  | 'battle_won'
  | 'battle_lost'
  | 'battle_refunded'
  | 'mines_increased'
  | 'left'
  | 'victory';

export interface CampaignLogEntry {
  at: number;
  turn: number;
  type: CampaignLogType;
  summary: string;
}
