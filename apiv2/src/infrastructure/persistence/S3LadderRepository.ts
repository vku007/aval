import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { VictoryFact } from '../../domain/ladder/Board.js';
import type { Clock } from '../../domain/ladder/Period.js';
import {
  readHistoryFile,
  readPeriodFile,
  type PeriodFile,
  type PeriodResult
} from '../../domain/ladder/PeriodFile.js';
import type { AppConfig } from '../../config/environment.js';
import { ConflictError, PreconditionFailedError } from '../../shared/errors/index.js';
import { retryAppendFact } from './retryAppendFact.js';

export class S3LadderRepository {
  private readonly periodPrefix: string;
  private readonly historyPrefix: string;

  constructor(
    private readonly s3Client: S3Client,
    private readonly config: AppConfig
  ) {
    this.periodPrefix = `${config.s3.prefix}ladders/periods/`;
    this.historyPrefix = `${config.s3.prefix}ladders/history/`;
  }

  async loadPeriod(periodKey: string): Promise<{ file: PeriodFile; etag: string } | null> {
    const stored = await this.getJson(this.periodKeyFor(periodKey));
    if (!stored) {
      return null;
    }
    return { file: readPeriodFile(stored.data), etag: stored.etag };
  }

  async savePeriod(file: PeriodFile, etag?: string): Promise<{ file: PeriodFile; etag: string }> {
    const body = readPeriodFile(file);
    const savedEtag = await this.putJson(this.periodKeyFor(body.periodKey), body, etag);
    return { file: body, etag: savedEtag };
  }

  async appendFact(
    periodKey: string,
    clock: Clock,
    endAt: number,
    fact: VictoryFact
  ): Promise<{ file: PeriodFile; etag: string; skipped: boolean }> {
    return retryAppendFact(
      () => this.loadPeriod(periodKey),
      (next, loadedEtag) => this.savePeriod(next, loadedEtag),
      periodKey,
      clock,
      endAt,
      fact
    );
  }

  async loadHistory(playerId: string): Promise<{ rows: PeriodResult[]; etag: string } | null> {
    const stored = await this.getJson(this.historyKeyFor(playerId));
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
    const savedEtag = await this.putJson(this.historyKeyFor(playerId), body, etag);
    return { rows: body.rows, etag: savedEtag };
  }

  private async getJson(key: string): Promise<{ data: unknown; etag: string } | null> {
    try {
      const response = await this.s3Client.send(new GetObjectCommand({
        Bucket: this.config.s3.bucket,
        Key: key
      }));
      if (!response.Body) {
        return null;
      }
      const body = await streamToBuffer(response.Body);
      return {
        data: JSON.parse(body.toString()),
        etag: response.ETag ?? ''
      };
    } catch (error: any) {
      if (isMissing(error)) {
        return null;
      }
      throw error;
    }
  }

  private async putJson(key: string, body: unknown, etag?: string): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.config.s3.bucket,
      Key: key,
      Body: JSON.stringify(body),
      ContentType: 'application/json',
      ...(etag !== undefined ? { IfMatch: etag } : { IfNoneMatch: '*' })
    });
    try {
      const response = await this.s3Client.send(command);
      return response.ETag ?? '';
    } catch (error: any) {
      const status = error?.$metadata?.httpStatusCode;
      if (error?.name === 'PreconditionFailed' || status === 412) {
        throw new PreconditionFailedError(`Object '${key}' precondition failed`);
      }
      if (error?.name === 'ConditionalRequestConflict' || (status === 409 && etag !== undefined)) {
        throw new PreconditionFailedError(`Object '${key}' precondition failed`);
      }
      if (error?.name === 'Conflict' || status === 409) {
        throw new ConflictError(`Object '${key}' already exists`);
      }
      throw error;
    }
  }

  private periodKeyFor(periodKey: string): string {
    return `${this.periodPrefix}${encodeURIComponent(periodKey)}.json`;
  }

  private historyKeyFor(playerId: string): string {
    return `${this.historyPrefix}${encodeURIComponent(playerId)}.json`;
  }
}

function isMissing(error: any): boolean {
  return error?.name === 'NoSuchKey'
    || error?.name === 'NotFound'
    || error?.Code === 'NoSuchKey'
    || error?.$metadata?.httpStatusCode === 404;
}

async function streamToBuffer(stream: any): Promise<Buffer> {
  const chunks: Buffer[] = [];
  return new Promise((resolve, reject) => {
    stream.on('data', (chunk: Buffer) => chunks.push(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(Buffer.concat(chunks)));
  });
}
