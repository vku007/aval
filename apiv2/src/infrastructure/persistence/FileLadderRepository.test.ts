import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { VictoryFact } from '../../domain/ladder/Board.js';
import { openPeriod, type PeriodFile, type PeriodResult } from '../../domain/ladder/PeriodFile.js';
import type { AppConfig } from '../../config/environment.js';
import { PreconditionFailedError } from '../../shared/errors/index.js';
import { FileLadderRepository } from './FileLadderRepository.js';
import { LocalJsonStore } from './LocalJsonStore.js';

const END = 1764547200000;

const config: AppConfig = {
  aws: { region: 'eu-north-1' },
  s3: { bucket: '', prefix: 'json/', maxBodyBytes: 1048576 },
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

function row(granted = false): PeriodResult {
  return {
    playerId: 'user-1',
    ladderId: 'score/global/week',
    periodKey: '2026-W50',
    endedAt: END,
    rank: 4,
    n: 40,
    topPercent: 10,
    bracket: 'top10',
    granted
  };
}

describe('FileLadderRepository', () => {
  let dir: string;
  let store: LocalJsonStore;
  let repository: FileLadderRepository;

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'aval-ladder-'));
    store = new LocalJsonStore(dir);
    repository = new FileLadderRepository(store, config);
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('does not create an empty period file on load, and saves a file that has facts', async () => {
    expect(await repository.loadPeriod('2026-W50')).toBeNull();
    await expect(readFile(path.join(dir, 'json/ladders/periods/2026-W50.json'))).rejects.toThrow();

    const saved = await repository.savePeriod(openPeriod('2026-W50', 'week', END, fact('a')));
    const onDisk = JSON.parse(await readFile(path.join(dir, 'json/ladders/periods/2026-W50.json'), 'utf8')) as PeriodFile;
    expect(onDisk.facts.map(item => item.instanceId)).toEqual(['a']);
    expect((await repository.loadPeriod('2026-W50'))?.file.facts).toEqual(saved.file.facts);
    expect(await repository.loadHistory('user-1')).toBeNull();
  });

  it('appends both facts, skips a closed file, and does not duplicate an instance id', async () => {
    await repository.appendFact('2026-W50', 'week', END, fact('a'));
    await repository.appendFact('2026-W50', 'week', END, fact('b'));
    const duplicate = await repository.appendFact('2026-W50', 'week', END, fact('b'));
    expect(duplicate.skipped).toBe(false);
    expect(duplicate.file.facts.map(item => item.instanceId)).toEqual(['a', 'b']);

    const closed = await repository.savePeriod({ ...duplicate.file, closed: true }, duplicate.etag);
    const skipped = await repository.appendFact('2026-W50', 'week', END, fact('c'));
    expect(skipped.skipped).toBe(true);
    expect(skipped.etag).toBe(closed.etag);
    expect(skipped.file.facts.map(item => item.instanceId)).toEqual(['a', 'b']);
    expect((await repository.loadPeriod('2026-W50'))?.file.facts.map(item => item.instanceId)).toEqual(['a', 'b']);
  });

  it('throws a stale period save and leaves the winner facts in place', async () => {
    const first = await repository.savePeriod(openPeriod('2026-W50', 'week', END, fact('a')));
    const winner = await repository.savePeriod({
      ...first.file,
      facts: [...first.file.facts, fact('b')]
    }, first.etag);
    await expect(repository.savePeriod({
      ...first.file,
      facts: [...first.file.facts, fact('c')]
    }, first.etag)).rejects.toBeInstanceOf(PreconditionFailedError);
    expect((await repository.loadPeriod('2026-W50'))?.etag).toBe(winner.etag);
    expect((await repository.loadPeriod('2026-W50'))?.file.facts.map(item => item.instanceId)).toEqual(['a', 'b']);
  });

  it('reloads and keeps both writers facts when the period save loses the race', async () => {
    const first = await repository.savePeriod(openPeriod('2026-W50', 'week', END, fact('a')));
    const originalPut = store.put.bind(store);
    let raced = false;
    store.put = async (key, data, opts) => {
      if (!raced && opts?.ifMatch && key.endsWith('ladders/periods/2026-W50.json')) {
        raced = true;
        const current = await store.get(key);
        const winner: PeriodFile = {
          ...(current?.data as PeriodFile),
          facts: [...(current?.data as PeriodFile).facts, fact('c')]
        };
        await originalPut(key, winner, { ifMatch: current?.etag });
      }
      return originalPut(key, data, opts);
    };

    const result = await repository.appendFact('2026-W50', 'week', END, fact('b'));
    expect(raced).toBe(true);
    expect(result.skipped).toBe(false);
    expect(result.file.facts.map(item => item.instanceId)).toEqual(['a', 'c', 'b']);
    expect(result.etag).not.toBe(first.etag);
    const loaded = await repository.loadPeriod('2026-W50');
    expect(loaded?.file.facts.map(item => item.instanceId)).toEqual(['a', 'c', 'b']);
  });

  it('saves history with a conditional etag', async () => {
    const saved = await repository.saveHistory('user-1', [row()]);
    const onDisk = JSON.parse(await readFile(path.join(dir, 'json/ladders/history/user-1.json'), 'utf8'));
    expect(onDisk).toEqual({ rows: [row()] });
    const loaded = await repository.loadHistory('user-1');
    expect(loaded?.rows).toEqual([row()]);
    expect(loaded?.etag).toBe(saved.etag);
    await expect(repository.saveHistory('user-1', [row(true)], `${saved.etag}-stale`)).rejects.toBeInstanceOf(PreconditionFailedError);
    expect((await repository.loadHistory('user-1'))?.rows).toEqual([row()]);
  });
});
