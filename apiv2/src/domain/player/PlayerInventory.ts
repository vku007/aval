import type { MasteryMetric } from '../campaign/CampaignDefinition.js';
import { chapterIdOf } from '../ladder/Board.js';
import { ValidationError } from '../../shared/errors/index.js';
import {
  ITEM_KEYS,
  type InventoryItemKey,
  type InventoryItems
} from '../value-object/GamePlayerInventory.js';
import { PlayerMedal, type MedalMetal, type MedalSource } from './PlayerMedal.js';

export interface ValuableMedal {
  type: MedalSource['type'];
  madeOf: MedalMetal;
  periodKey: string | null;
  boardId: string | null;
  definitionId: string | null;
  metric: MasteryMetric | null;
  threshold: number | null;
  count: number;
}

const ITEM_KEY_SET = new Set<string>(ITEM_KEYS);
const COIN_KEYS = ['gold', 'silver', 'copper'] as const;

/**
 * Coins, item stacks, and medals on the user.
 * A missing inventory reads as zeros and `medals: []`. A missing item key reads as 0.
 */
export class PlayerInventory {
  readonly gold: number;
  readonly silver: number;
  readonly copper: number;
  readonly items: InventoryItems;
  readonly medals: readonly PlayerMedal[];

  constructor(
    gold: number,
    silver: number,
    copper: number,
    items: InventoryItems,
    medals: readonly PlayerMedal[]
  ) {
    this.gold = readCount(gold, 'gold');
    this.silver = readCount(silver, 'silver');
    this.copper = readCount(copper, 'copper');
    this.items = { ...items };
    this.medals = [...medals];
  }

  static empty(): PlayerInventory {
    return new PlayerInventory(0, 0, 0, zeroItems(), []);
  }

  /** Missing data reads as an empty inventory. Unknown item keys are rejected. */
  static fromJSON(data: unknown): PlayerInventory {
    if (data == null) {
      return PlayerInventory.empty();
    }
    if (typeof data !== 'object' || Array.isArray(data)) {
      throw new ValidationError('Inventory must be an object');
    }
    const record = data as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (key !== 'items' && key !== 'medals' && !COIN_KEYS.includes(key as (typeof COIN_KEYS)[number])) {
        throw new ValidationError(`Unknown inventory key '${key}'`, key);
      }
    }
    const medals = record.medals == null ? [] : readMedals(record.medals);
    return new PlayerInventory(
      readOptionalCount(record.gold, 'gold'),
      readOptionalCount(record.silver, 'silver'),
      readOptionalCount(record.copper, 'copper'),
      readItems(record.items),
      medals
    );
  }

  toJSON(): {
    gold: number;
    silver: number;
    copper: number;
    items: InventoryItems;
    medals: ReturnType<PlayerMedal['toJSON']>[];
  } {
    return {
      gold: this.gold,
      silver: this.silver,
      copper: this.copper,
      items: { ...this.items },
      medals: this.medals.map(medal => medal.toJSON())
    };
  }

  item(key: string): number {
    if (!ITEM_KEY_SET.has(key)) {
      throw new ValidationError(`Unknown item key '${key}'`, key);
    }
    return this.items[key as InventoryItemKey];
  }

  addCoins(amounts: { gold?: number; silver?: number; copper?: number }): PlayerInventory {
    return new PlayerInventory(
      this.gold + readCount(amounts.gold ?? 0, 'gold'),
      this.silver + readCount(amounts.silver ?? 0, 'silver'),
      this.copper + readCount(amounts.copper ?? 0, 'copper'),
      this.items,
      this.medals
    );
  }

  addItem(key: string, count: number): PlayerInventory {
    if (!ITEM_KEY_SET.has(key)) {
      throw new ValidationError(`Unknown item key '${key}'`, key);
    }
    const added = readCount(count, key);
    const items = { ...this.items };
    items[key as InventoryItemKey] += added;
    return new PlayerInventory(this.gold, this.silver, this.copper, items, this.medals);
  }

  addMedal(medal: PlayerMedal): PlayerInventory {
    if (!(medal instanceof PlayerMedal)) {
      throw new ValidationError('Medal must be a PlayerMedal');
    }
    if (this.medals.some(held => held.id === medal.id)) {
      throw new ValidationError(`Medal '${medal.id}' is already in the inventory`);
    }
    return new PlayerInventory(this.gold, this.silver, this.copper, this.items, [...this.medals, medal]);
  }

  /** Add the medal's weight of its metal and remove it. */
  meltMedal(id: string): PlayerInventory {
    const medal = this.medals.find(held => held.id === id);
    if (!medal) {
      throw new ValidationError(`Unknown medal '${id}'`);
    }
    return this.without(new Set([medal.id]), [medal]);
  }

  /**
   * `campaign:{definitionId}` removes the oldest finish medals.
   * `match:copper` removes the oldest copper match medals.
   * Ladder and mastery medals have no stack melt.
   */
  meltStack(stack: string, count: number): PlayerInventory {
    if (!Number.isInteger(count) || count < 1) {
      throw new ValidationError('Melt count must be a positive integer');
    }
    const selected = this.stack(stack);
    if (count > selected.length) {
      throw new ValidationError('Melt count is above the stack');
    }
    const removed = selected.slice(0, count).map(item => item.medal);
    return this.without(new Set(removed.map(medal => medal.id)), removed);
  }

  /**
   * Gold mastery, gold ladder, silver mastery, silver ladder, silver finish stacks, then the copper stack.
   * Inside a group, newest first. Finish stacks and the copper stack report `count`.
   */
  mostValuable(): ValuableMedal | null {
    const rows = valuableRows(this.medals);
    rows.sort((a, b) => {
      if (a.priority !== b.priority) {
        return a.priority - b.priority;
      }
      if (a.newest !== b.newest) {
        return b.newest - a.newest;
      }
      return b.index - a.index;
    });
    const first = rows[0];
    return first ? toValuable(first) : null;
  }

  private stack(stack: string): { medal: PlayerMedal; index: number }[] {
    const parsed = parseStack(stack);
    const selected = this.medals
      .map((medal, index) => ({ medal, index }))
      .filter(item => inStack(item.medal, parsed));
    selected.sort((a, b) => {
      if (a.medal.createdTime !== b.medal.createdTime) {
        return a.medal.createdTime - b.medal.createdTime;
      }
      return a.index - b.index;
    });
    return selected;
  }

  private without(ids: ReadonlySet<string>, removed: readonly PlayerMedal[]): PlayerInventory {
    const credit = { gold: this.gold, silver: this.silver, copper: this.copper };
    for (const medal of removed) {
      credit[coinOf(medal.madeOf)] += medal.weight;
    }
    return new PlayerInventory(
      credit.gold,
      credit.silver,
      credit.copper,
      this.items,
      this.medals.filter(medal => !ids.has(medal.id))
    );
  }
}

interface StackKey {
  kind: 'campaign';
  definitionId: string;
}

function parseStack(stack: string): StackKey | 'match-copper' {
  if (stack === 'match:copper') {
    return 'match-copper';
  }
  const prefix = 'campaign:';
  if (stack.startsWith(prefix) && stack.length > prefix.length) {
    return { kind: 'campaign', definitionId: stack.slice(prefix.length) };
  }
  throw new ValidationError(`Unknown medal stack '${stack}'`);
}

function inStack(medal: PlayerMedal, stack: StackKey | 'match-copper'): boolean {
  if (stack === 'match-copper') {
    return medal.source.type === 'match' && medal.madeOf === 'Copper';
  }
  return medal.source.type === 'campaign' && medal.source.definitionId === stack.definitionId;
}

interface ValuableRow {
  priority: number;
  newest: number;
  index: number;
  count: number;
  medal: PlayerMedal;
  definitionId: string | null;
}

function valuableRows(medals: readonly PlayerMedal[]): ValuableRow[] {
  const finish = new Map<string, { medal: PlayerMedal; index: number }[]>();
  const copper: { medal: PlayerMedal; index: number }[] = [];
  const rows: ValuableRow[] = [];

  medals.forEach((medal, index) => {
    if (medal.madeOf === 'Silver' && medal.source.type === 'campaign') {
      const list = finish.get(medal.source.definitionId) ?? [];
      list.push({ medal, index });
      finish.set(medal.source.definitionId, list);
      return;
    }
    if (medal.madeOf === 'Copper' && medal.source.type === 'match') {
      copper.push({ medal, index });
      return;
    }
    rows.push({
      priority: priorityOf(medal),
      newest: medal.createdTime,
      index,
      count: 1,
      medal,
      definitionId: definitionIdOf(medal)
    });
  });

  for (const [definitionId, list] of finish) {
    rows.push(stackRow(4, list, definitionId));
  }
  if (copper.length > 0) {
    rows.push(stackRow(5, copper, null));
  }
  return rows;
}

function stackRow(
  priority: number,
  list: readonly { medal: PlayerMedal; index: number }[],
  definitionId: string | null
): ValuableRow {
  let newest = list[0];
  if (!newest) {
    throw new ValidationError('Medal stack is empty');
  }
  for (const item of list) {
    if (item.medal.createdTime > newest.medal.createdTime || (
      item.medal.createdTime === newest.medal.createdTime && item.index > newest.index
    )) {
      newest = item;
    }
  }
  return {
    priority,
    newest: newest.medal.createdTime,
    index: newest.index,
    count: list.length,
    medal: newest.medal,
    definitionId
  };
}

function priorityOf(medal: PlayerMedal): number {
  if (medal.madeOf === 'Gold' && medal.source.type === 'mastery') {
    return 0;
  }
  if (medal.madeOf === 'Gold' && medal.source.type === 'ladder') {
    return 1;
  }
  if (medal.madeOf === 'Silver' && medal.source.type === 'mastery') {
    return 2;
  }
  if (medal.madeOf === 'Silver' && medal.source.type === 'ladder') {
    return 3;
  }
  return 6;
}

function definitionIdOf(medal: PlayerMedal): string | null {
  if (medal.source.type === 'mastery' || medal.source.type === 'campaign') {
    return medal.source.definitionId;
  }
  if (medal.source.type === 'ladder') {
    return chapterIdOf(boardIdFromLadderId(medal.source.ladderId));
  }
  return null;
}

function toValuable(row: ValuableRow): ValuableMedal {
  const source = row.medal.source;
  const ladder = source.type === 'ladder';
  const mastery = source.type === 'mastery';
  return {
    type: source.type,
    madeOf: row.medal.madeOf,
    periodKey: ladder ? source.periodKey : null,
    boardId: ladder ? boardIdFromLadderId(source.ladderId) : null,
    definitionId: row.definitionId,
    metric: mastery ? source.metric : null,
    threshold: mastery ? source.threshold : null,
    count: row.count
  };
}

/** `score/chapter/chapter-i/week` becomes `score/chapter/chapter-i`. */
export function boardIdFromLadderId(ladderId: string): string {
  return ladderId.replace(/\/(?:day|week|season)$/, '');
}

function coinOf(madeOf: MedalMetal): 'gold' | 'silver' | 'copper' {
  if (madeOf === 'Gold') {
    return 'gold';
  }
  if (madeOf === 'Silver') {
    return 'silver';
  }
  return 'copper';
}

function zeroItems(): InventoryItems {
  const items = {} as InventoryItems;
  for (const key of ITEM_KEYS) {
    items[key] = 0;
  }
  return items;
}

function readItems(data: unknown): InventoryItems {
  const items = zeroItems();
  if (data == null) {
    return items;
  }
  if (typeof data !== 'object' || Array.isArray(data)) {
    throw new ValidationError('Inventory items must be an object');
  }
  const record = data as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (!ITEM_KEY_SET.has(key)) {
      throw new ValidationError(`Unknown item key '${key}'`, key);
    }
  }
  for (const key of ITEM_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(record, key)) {
      continue;
    }
    items[key] = readCount(record[key], `items.${key}`);
  }
  return items;
}

function readMedals(data: unknown): PlayerMedal[] {
  if (!Array.isArray(data)) {
    throw new ValidationError('Inventory medals must be an array');
  }
  return data.map(entry => entry instanceof PlayerMedal ? entry : PlayerMedal.fromJSON(entry));
}

function readOptionalCount(value: unknown, label: string): number {
  if (value == null) {
    return 0;
  }
  return readCount(value, label);
}

function readCount(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new ValidationError(`${label} must be a non-negative integer`);
  }
  return value;
}
