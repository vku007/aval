import type { Clock } from './Period.js';

/**
 * The only copy of the rewarded set.
 * A `score/chapter/*` pattern is filled with the caller's definition ids.
 * Every other board is tracked and not rewarded.
 */
const REWARDED: Record<Clock, readonly string[]> = {
  day: ['score/global', 'campaigns/global'],
  week: ['score/global', 'score/chapter/*', 'campaigns/global'],
  season: ['score/global', 'score/chapter/*']
};

const CHAPTER_SCORE = /^score\/chapter\/([^/]+)$/;

export function isRewarded(boardId: string, clock: Clock): boolean {
  const patterns = REWARDED[clock];
  if (!patterns) {
    return false;
  }
  return patterns.some(pattern => matches(pattern, boardId));
}

/** Rewarded board ids for one clock, in table order. Chapter ids keep the caller's order. */
export function rewardedBoardIds(clock: Clock, definitionIds: readonly string[]): string[] {
  const patterns = REWARDED[clock];
  if (!patterns) {
    return [];
  }
  const ids: string[] = [];
  for (const pattern of patterns) {
    if (pattern === 'score/chapter/*') {
      for (const definitionId of definitionIds) {
        if (definitionId.length > 0) {
          ids.push(`score/chapter/${definitionId}`);
        }
      }
    } else {
      ids.push(pattern);
    }
  }
  return ids;
}

function matches(pattern: string, boardId: string): boolean {
  if (pattern === 'score/chapter/*') {
    return CHAPTER_SCORE.test(boardId);
  }
  return pattern === boardId;
}
