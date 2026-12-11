import { describe, expect, it } from 'vitest';
import chapterI from './chapter-i.json';
import { parseChapterSettings, safeParseChapterFile, safeParseChapterSettings } from './ChapterSettingsSchema.js';
import { inventoryCapsOf, turnCapsOf } from './Tile.js';

function clone(): any {
  return structuredClone(chapterI);
}

function issueFor(value: unknown) {
  const parsed = safeParseChapterSettings(value);
  expect(parsed.ok).toBe(false);
  if (parsed.ok) {
    throw new Error('expected settings to fail');
  }
  const issue = parsed.issues[0];
  expect(issue).toBeDefined();
  expect(() => parseChapterSettings(value)).toThrow(
    `Chapter settings ${issue.path.join('.')}: ${issue.message}`
  );
  return issue;
}

describe('ChapterSettingsSchema', () => {
  it('parses the bundled file unchanged', () => {
    expect(parseChapterSettings(chapterI)).toEqual(chapterI);
  });

  it('rejects a turn cap of 0 and still parses a file that omits the caps', () => {
    const zero = clone();
    zero.rules.maxStonePerTurn = 0;
    expect(issueFor(zero).path).toEqual(['rules', 'maxStonePerTurn']);

    const omitted = clone();
    delete omitted.rules.maxStonePerTurn;
    delete omitted.rules.maxScissorsPerTurn;
    delete omitted.rules.maxPaperPerTurn;
    expect(parseChapterSettings(omitted).rules.maxStonePerTurn).toBeUndefined();
    expect(turnCapsOf(omitted.rules)).toEqual({
      maxStonePerTurn: 9,
      maxScissorsPerTurn: 4,
      maxPaperPerTurn: 7
    });
    expect(turnCapsOf({ maxStonePerTurn: 2 }).maxStonePerTurn).toBe(2);
  });

  it('rejects a negative inventory cap and fills a file that omits them', () => {
    const negative = clone();
    negative.rules.inventoryCaps.stones = -1;
    expect(issueFor(negative).path).toEqual(['rules', 'inventoryCaps', 'stones']);

    const omitted = clone();
    delete omitted.rules.inventoryCaps;
    expect(parseChapterSettings(omitted).rules.inventoryCaps).toBeUndefined();
    expect(inventoryCapsOf(omitted.rules)).toEqual({
      stones: 24,
      scissors: 24,
      papers: 24,
      NA_effect_stone: 8,
      NA_effect_scissors: 8,
      NA_effect_papers: 8,
      NT_effect: 6
    });
    expect(inventoryCapsOf({ inventoryCaps: { stones: 0 } })).toMatchObject({
      stones: 0,
      scissors: 24,
      NT_effect: 6
    });
  });

  it('rejects a negative count', () => {
    const doc = clone();
    doc.tiles[7].mines = -1;
    expect(issueFor(doc).path).toEqual(['tiles', 7, 'mines']);
  });

  it('rejects a non-integer count', () => {
    const doc = clone();
    doc.rules.digCost = 1.5;
    expect(issueFor(doc).path).toEqual(['rules', 'digCost']);
  });

  it('rejects an unknown item key in a tile stash', () => {
    const doc = clone();
    const index = doc.tiles.findIndex((tile: { stash?: unknown }) => tile.stash);
    doc.tiles[index].stash.items.not_an_item = 1;
    const issue = issueFor(doc);
    expect(issue.path.at(-1)).toBe('not_an_item');
    expect(issue.path).toEqual(['tiles', index, 'stash', 'items', 'not_an_item']);
  });

  it('rejects an unknown currency key', () => {
    const doc = clone();
    doc.startingInventory.currencies.platinum = 1;
    expect(issueFor(doc).path).toEqual(['startingInventory', 'currencies', 'platinum']);
  });

  it('rejects an unknown top-level field', () => {
    const doc = clone();
    doc.author = 'designer';
    expect(issueFor(doc).path).toEqual(['author']);
  });

  it('rejects an unknown tile field', () => {
    const doc = clone();
    doc.tiles[0].note = 'camp note';
    expect(issueFor(doc).path).toEqual(['tiles', 0, 'note']);
  });

  it('rejects a bad rounds value', () => {
    const doc = clone();
    doc.rounds.easy = 'BO3';
    expect(issueFor(doc).path).toEqual(['rounds', 'easy']);
  });

  it('rejects an unknown difficulty', () => {
    const doc = clone();
    doc.tiles[1].difficulty = 'extreme';
    expect(issueFor(doc).path).toEqual(['tiles', 1, 'difficulty']);
  });

  it('rejects an owner other than player', () => {
    const doc = clone();
    doc.tiles[1].owner = 'npc';
    expect(issueFor(doc).path).toEqual(['tiles', 1, 'owner']);
  });

  it('rejects a linear score weight on a new chapter file', () => {
    const doc = clone();
    doc.rules.scoreWeights = { base: 200, perTurn: 50, perVictory: 20, perSilver: 20, perCopper: 1 };
    expect(issueFor(doc).path[0]).toBe('rules');
    expect(issueFor(doc).path[1]).toBe('scoreWeights');
  });

  it('accepts the deployed editor score weights on a file start', () => {
    const doc = clone();
    doc.rules.scoreWeights = { base: 200, perTurn: 50, perVictory: 20, perSilver: 20, perCopper: 1 };
    const parsed = safeParseChapterFile(doc);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.settings.rules.scoreWeights).toEqual(doc.rules.scoreWeights);
    }
  });

  it('rejects a file with no rules', () => {
    const doc = clone();
    delete doc.rules;
    expect(issueFor(doc).path).toEqual(['rules']);
  });

  it('parses a tile defender kit', () => {
    const doc = clone();
    doc.tiles[1].defenderKit = { scissors: 9 };
    expect(parseChapterSettings(doc)).toEqual(doc);
  });
});
