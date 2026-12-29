import type { VictoryFact } from '../../domain/ladder/Board.js';
import type { Clock } from '../../domain/ladder/Period.js';
import {
  readHistoryFile,
  readPeriodFile,
  type PeriodFile,
  type PeriodResult
} from '../../domain/ladder/PeriodFile.js';
import type { AppConfig } from '../../config/environment.js';
import { LocalJsonStore } from './LocalJsonStore.js';
import { retryAppendFact } from './retryAppendFact.js';

export class FileLadderRepository {
  private readonly periodPrefix: string;
  private readonly historyPrefix: string;

  constructor(
    private readonly store: LocalJsonStore,
    config: AppConfig
  ) {
    this.periodPrefix = `${config.s3.prefix}ladders/periods/`;
    this.historyPrefix = `${config.s3.prefix}ladders/history/`;
  }

  async loadPeriod(periodKey: string): Promise<{ file: PeriodFile; etag: string } | null> {
    const stored = await this.store.get(this.periodKeyFor(periodKey));
    if (!stored) {
      return null;
    }
    return { file: readPeriodFile(stored.data), etag: stored.etag };
  }

  async savePeriod(file: PeriodFile, etag?: string): Promise<{ file: PeriodFile; etag: string }> {
    const body = readPeriodFile(file);
    const stored = await this.store.put(
      this.periodKeyFor(body.periodKey),
      body,
      etag !== undefined ? { ifMatch: etag } : { ifNoneMatch: '*' }
    );
    return { file: body, etag: stored.etag };
  }

  async appendFact(
    periodKey: string,
    clock: Clock,
    endAt: number,
    fact: VictoryFact
  ): Promise<{ file: PeriodFile; etag: string; skipped: boolean }> {
    return retryAppendFact(
      () => this.loadPeriod(periodKey),
      (file, loadedEtag) => this.savePeriod(file, loadedEtag),
      periodKey,
      clock,
      endAt,
      fact
    );
  }

  async loadHistory(playerId: string): Promise<{ rows: PeriodResult[]; etag: string } | null> {
    const stored = await this.store.get(this.historyKeyFor(playerId));
    if (!stored) {
      return null;
    }
    return { rows: readHistoryFile(stored.data).rows, etag: stored.etag };
  }

  async saveHistory(
    playerId: string,
    rows: PeriodResult[],
    etag?: string
  ): Promise<{ rows: PeriodResult[]; etag: string }> {
    const body = readHistoryFile({ rows });
    const stored = await this.store.put(
      this.historyKeyFor(playerId),
      body,
      etag !== undefined ? { ifMatch: etag } : { ifNoneMatch: '*' }
    );
    return { rows: body.rows, etag: stored.etag };
  }

  private periodKeyFor(periodKey: string): string {
    return `${this.periodPrefix}${encodeURIComponent(periodKey)}.json`;
  }

  private historyKeyFor(playerId: string): string {
    return `${this.historyPrefix}${encodeURIComponent(playerId)}.json`;
  }
}
