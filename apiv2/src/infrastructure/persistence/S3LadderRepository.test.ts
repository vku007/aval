import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { VictoryFact } from '../../domain/ladder/Board.js';
import { openPeriod, type PeriodFile, type PeriodResult } from '../../domain/ladder/PeriodFile.js';
import type { AppConfig } from '../../config/environment.js';
import { ConflictError, PreconditionFailedError } from '../../shared/errors/index.js';
import { S3LadderRepository } from './S3LadderRepository.js';

vi.mock('@aws-sdk/client-s3', () => {
  class Command {
    readonly input: Record<string, unknown>;
    constructor(input: Record<string, unknown>) {
      this.input = input;
    }
  }
  return {
    S3Client: class S3Client {},
    GetObjectCommand: class GetObjectCommand extends Command {},
    PutObjectCommand: class PutObjectCommand extends Command {},
    DeleteObjectCommand: class DeleteObjectCommand extends Command {},
    HeadObjectCommand: class HeadObjectCommand extends Command {},
    ListObjectsV2Command: class ListObjectsV2Command extends Command {}
  };
});

const END = 1764547200000;

const config: AppConfig = {
  aws: { region: 'eu-north-1' },
  s3: { bucket: 'test-bucket', prefix: 'test/', maxBodyBytes: 1048576 },
  cors: { allowedOrigin: '*' },
  tags: { app: 'test', environment: 'test' }
};

function fact(instanceId: string): VictoryFact {
  return {
    instanceId,
    playerId: 'user-1',
    name: 'Ada',
    definitionId: 'chapter-i',
    finishedAt: 1760000000000,
    total: 10,
    turns: 15,
    victories: 8,
    silver: 5,
    copper: 0
  };
}

function asStream(text: string) {
  const encoded = Buffer.from(text);
  return {
    on(event: string, callback: (chunk?: Buffer) => void) {
      if (event === 'data') callback(encoded);
      if (event === 'end') callback();
    }
  };
}

const historyRow: PeriodResult = {
  playerId: 'user-1',
  ladderId: 'score/global/week',
  periodKey: '2026-W50',
  endedAt: END,
  rank: 4,
  n: 40,
  topPercent: 10,
  bracket: 'top10',
  granted: false
};

describe('S3LadderRepository', () => {
  let repository: S3LadderRepository;
  let mockS3Client: { send: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    mockS3Client = { send: vi.fn() };
    repository = new S3LadderRepository(mockS3Client as unknown as S3Client, config);
  });

  it('includes IfMatch on PutObject when an etag is passed', async () => {
    mockS3Client.send.mockResolvedValue({ ETag: '"next"' });
    await repository.savePeriod(openPeriod('2026-W50', 'week', END, fact('a')), '"prev"');
    const command = mockS3Client.send.mock.calls[0]?.[0] as PutObjectCommand;
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect(command.input.IfMatch).toBe('"prev"');
    expect(command.input.IfNoneMatch).toBeUndefined();
    expect(command.input.Key).toBe('test/ladders/periods/2026-W50.json');
    expect(command.input.Bucket).toBe('test-bucket');
  });

  it('includes IfMatch on a history put when an etag is passed', async () => {
    mockS3Client.send.mockResolvedValue({ ETag: '"next"' });
    await repository.saveHistory('user-1', [historyRow], '"prev"');
    const command = mockS3Client.send.mock.calls[0]?.[0] as PutObjectCommand;
    expect(command.input.IfMatch).toBe('"prev"');
    expect(command.input.Key).toBe('test/ladders/history/user-1.json');
  });

  it('uses IfNoneMatch for a new period and maps 412 to PreconditionFailedError', async () => {
    mockS3Client.send.mockResolvedValueOnce({ ETag: '"created"' });
    await repository.savePeriod(openPeriod('2026-W50', 'week', END, fact('a')));
    const created = mockS3Client.send.mock.calls[0]?.[0] as PutObjectCommand;
    expect(created.input.IfNoneMatch).toBe('*');
    expect(created.input.IfMatch).toBeUndefined();

    const denied = new Error('denied');
    denied.name = 'PreconditionFailed';
    mockS3Client.send.mockRejectedValueOnce(denied);
    await expect(
      repository.savePeriod(openPeriod('2026-W50', 'week', END, fact('a')), '"prev"')
    ).rejects.toBeInstanceOf(PreconditionFailedError);

    const conflict = new Error('exists');
    conflict.name = 'Conflict';
    mockS3Client.send.mockRejectedValueOnce(conflict);
    await expect(
      repository.savePeriod(openPeriod('2026-W50', 'week', END, fact('b')))
    ).rejects.toBeInstanceOf(ConflictError);

    const raced = new Error('raced');
    raced.name = 'ConditionalRequestConflict';
    mockS3Client.send.mockRejectedValueOnce(raced);
    await expect(
      repository.savePeriod(openPeriod('2026-W50', 'week', END, fact('c')), '"prev"')
    ).rejects.toBeInstanceOf(PreconditionFailedError);
  });

  it('does not create a period file when load misses', async () => {
    const missing = new Error('missing');
    missing.name = 'NoSuchKey';
    mockS3Client.send.mockRejectedValue(missing);
    expect(await repository.loadPeriod('2026-W49')).toBeNull();
    expect(mockS3Client.send).toHaveBeenCalledTimes(1);
    expect(mockS3Client.send.mock.calls[0]?.[0]).toBeInstanceOf(GetObjectCommand);
  });

  it('reloads after a 412 and appends onto the other writer facts', async () => {
    const base = openPeriod('2026-W50', 'week', END, fact('a'));
    let etag = '"e1"';
    let body = JSON.stringify(base);
    let puts = 0;
    mockS3Client.send.mockImplementation(async (command: { input: { Body?: string; IfMatch?: string } }) => {
      if (command instanceof GetObjectCommand) {
        return { Body: asStream(body), ETag: etag };
      }
      if (command instanceof PutObjectCommand) {
        puts += 1;
        expect(command.input.IfMatch).toBe(etag);
        if (puts === 1) {
          expect(JSON.parse(String(command.input.Body)).facts.map((item: VictoryFact) => item.instanceId)).toEqual(['a', 'b']);
          body = JSON.stringify({ ...base, facts: [fact('a'), fact('c')] });
          etag = '"e2"';
          const lost = new Error('PreconditionFailed');
          lost.name = 'PreconditionFailed';
          throw lost;
        }
        expect(JSON.parse(String(command.input.Body)).facts.map((item: VictoryFact) => item.instanceId)).toEqual(['a', 'c', 'b']);
        body = String(command.input.Body);
        etag = '"e3"';
        return { ETag: '"e3"' };
      }
      throw new Error('unexpected command');
    });

    const result = await repository.appendFact('2026-W50', 'week', END, fact('b'));
    expect(puts).toBe(2);
    expect(result.file.facts.map(item => item.instanceId)).toEqual(['a', 'c', 'b']);
    expect(result.etag).toBe('"e3"');
    const loaded = await repository.loadPeriod('2026-W50');
    expect(loaded?.file.facts.map(item => item.instanceId)).toEqual(['a', 'c', 'b']);
  });
});
