import { ValidationError } from '../../shared/errors/index.js';
import { assignCompetitionRanks } from './Rank.js';

/** One published victory. The numbers are the frozen score. */
export interface VictoryFact {
  instanceId: string;
  playerId: string;
  name: string;
  definitionId: string;
  finishedAt: number;
  total: number;
  turns: number;
  victories: number;
  silver: number;
  copper: number;
}

/** One player on a folded board. Neighbors show `playerId`, `name`, `value`, and `rank`. */
export interface BoardRow {
  playerId: string;
  name: string;
  value: number;
  rank: number;
  /** Fact that owns the value. Records keep the earlier finish on an equal value. */
  finishedAt: number;
  instanceId: string;
}

type Reducer = 'sum' | 'count' | 'max' | 'min';

interface ParsedBoard {
  definitionId: string | null;
  reducer: Reducer;
  read: (fact: VictoryFact) => number;
  higherIsBetter: boolean;
}

const AGGREGATE = /^(score|silver|campaigns)\/chapter\/([^/]+)$/;
const RECORD = /^record\/chapter\/([^/]+)\/(score|time|silver|copper)$/;

/** Definition id of a chapter board, or null for a global board. */
export function chapterIdOf(boardId: string): string | null {
  const aggregate = AGGREGATE.exec(boardId);
  if (aggregate?.[2]) {
    return aggregate[2];
  }
  const record = RECORD.exec(boardId);
  if (record?.[1]) {
    return record[1];
  }
  return null;
}

/**
 * One row per player. Higher is better except time.
 * A second fact with the same `instanceId` is ignored. A total of 0 is still an entry.
 */
export function foldBoard(facts: readonly VictoryFact[], boardId: string): BoardRow[] {
  if (!Array.isArray(facts)) {
    throw new ValidationError('facts must be an array');
  }
  const parsed = parseBoard(boardId);
  const seen = new Set<string>();
  const byPlayer = new Map<string, BoardRow>();

  for (const fact of facts) {
    if (seen.has(fact.instanceId)) {
      continue;
    }
    seen.add(fact.instanceId);
    if (parsed.definitionId !== null && fact.definitionId !== parsed.definitionId) {
      continue;
    }

    const existing = byPlayer.get(fact.playerId);
    if (!existing) {
      byPlayer.set(fact.playerId, {
        playerId: fact.playerId,
        name: fact.name,
        value: parsed.reducer === 'count' ? 1 : parsed.read(fact),
        rank: 0,
        finishedAt: fact.finishedAt,
        instanceId: fact.instanceId
      });
      continue;
    }

    if (parsed.reducer === 'sum') {
      existing.value += parsed.read(fact);
      if (fact.finishedAt > existing.finishedAt) {
        existing.name = fact.name;
        existing.finishedAt = fact.finishedAt;
        existing.instanceId = fact.instanceId;
      }
    } else if (parsed.reducer === 'count') {
      existing.value += 1;
      if (fact.finishedAt > existing.finishedAt) {
        existing.name = fact.name;
        existing.finishedAt = fact.finishedAt;
        existing.instanceId = fact.instanceId;
      }
    } else if (keeps(parsed.reducer, parsed.read(fact), fact.finishedAt, existing.value, existing.finishedAt)) {
      existing.value = parsed.read(fact);
      existing.name = fact.name;
      existing.finishedAt = fact.finishedAt;
      existing.instanceId = fact.instanceId;
    }
  }

  return assignCompetitionRanks([...byPlayer.values()], parsed.higherIsBetter);
}

function keeps(reducer: 'max' | 'min', value: number, finishedAt: number, current: number, currentAt: number): boolean {
  if (reducer === 'max') {
    return value > current || (value === current && finishedAt < currentAt);
  }
  return value < current || (value === current && finishedAt < currentAt);
}

function parseBoard(boardId: string): ParsedBoard {
  if (boardId === 'score/global') {
    return aggregate(null, 'sum', fact => fact.total);
  }
  if (boardId === 'silver/global') {
    return aggregate(null, 'sum', fact => fact.silver);
  }
  if (boardId === 'campaigns/global') {
    return aggregate(null, 'count', () => 1);
  }

  const aggregateMatch = AGGREGATE.exec(boardId);
  if (aggregateMatch) {
    const metric = aggregateMatch[1];
    const definitionId = aggregateMatch[2] ?? '';
    if (metric === 'score') {
      return aggregate(definitionId, 'sum', fact => fact.total);
    }
    if (metric === 'silver') {
      return aggregate(definitionId, 'sum', fact => fact.silver);
    }
    return aggregate(definitionId, 'count', () => 1);
  }

  const recordMatch = RECORD.exec(boardId);
  if (recordMatch) {
    const definitionId = recordMatch[1] ?? '';
    const metric = recordMatch[2];
    if (metric === 'time') {
      return { definitionId, reducer: 'min', read: fact => fact.turns, higherIsBetter: false };
    }
    if (metric === 'score') {
      return { definitionId, reducer: 'max', read: fact => fact.total, higherIsBetter: true };
    }
    if (metric === 'silver') {
      return { definitionId, reducer: 'max', read: fact => fact.silver, higherIsBetter: true };
    }
    return { definitionId, reducer: 'max', read: fact => fact.copper, higherIsBetter: true };
  }

  throw new ValidationError(`Unknown board '${boardId}'`);
}

function aggregate(
  definitionId: string | null,
  reducer: 'sum' | 'count',
  read: (fact: VictoryFact) => number
): ParsedBoard {
  return { definitionId, reducer, read, higherIsBetter: true };
}
