import type { VictoryFact } from '../../domain/ladder/Board.js';
import type { Clock } from '../../domain/ladder/Period.js';
import { appendFact, openPeriod, type PeriodFile } from '../../domain/ladder/PeriodFile.js';
import { ConflictError, PreconditionFailedError } from '../../shared/errors/index.js';

const ATTEMPTS = 3;

type LoadedPeriod = { file: PeriodFile; etag: string };

/**
 * Load, append, and save with the loaded etag.
 * A 412 or a create that lost the race reloads and reapplies the same fact.
 * The stale copy is not written back.
 */
export async function retryAppendFact(
  load: () => Promise<LoadedPeriod | null>,
  save: (file: PeriodFile, etag?: string) => Promise<LoadedPeriod>,
  periodKey: string,
  clock: Clock,
  endAt: number,
  fact: VictoryFact
): Promise<LoadedPeriod & { skipped: boolean }> {
  let lastError: unknown;
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const loaded = await load();
    if (!loaded) {
      try {
        const saved = await save(openPeriod(periodKey, clock, endAt, fact));
        return { ...saved, skipped: false };
      } catch (error) {
        if (isRace(error)) {
          lastError = error;
          continue;
        }
        throw error;
      }
    }

    const applied = appendFact(loaded.file, fact);
    if (applied.skipped || applied.file === loaded.file) {
      return { file: applied.file, etag: loaded.etag, skipped: applied.skipped };
    }
    try {
      const saved = await save(applied.file, loaded.etag);
      return { ...saved, skipped: false };
    } catch (error) {
      if (isRace(error)) {
        lastError = error;
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

function isRace(error: unknown): boolean {
  return error instanceof PreconditionFailedError || error instanceof ConflictError;
}
