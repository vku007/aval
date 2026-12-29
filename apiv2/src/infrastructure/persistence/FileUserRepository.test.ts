import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { User } from '../../domain/entity/User.js';
import { PlayerInventory } from '../../domain/player/PlayerInventory.js';
import { PlayerMedal } from '../../domain/player/PlayerMedal.js';
import type { EntityMetadata } from '../../shared/types/common.js';
import type { AppConfig } from '../../config/environment.js';
import { FileUserRepository } from './FileUserRepository.js';
import { LocalJsonStore } from './LocalJsonStore.js';

const config: AppConfig = {
  aws: { region: 'eu-north-1' },
  s3: { bucket: '', prefix: 'json/', maxBodyBytes: 1048576 },
  cors: { allowedOrigin: '*' },
  tags: { app: 'test', environment: 'test' }
};

describe('FileUserRepository', () => {
  let dir: string;
  let repository: FileUserRepository;

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'aval-file-user-'));
    repository = new FileUserRepository(
      new LocalJsonStore(dir),
      config,
      (id: string, name: string, externalId: number, etag?: string, metadata?: EntityMetadata) =>
        User.create(id, name, externalId, etag, metadata)
    );
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('keeps a medal and personal bests through save, reload, rename, and campaign replace', async () => {
    const medal = new PlayerMedal('medal-run-1', 'Silver', 1, 10, {
      type: 'campaign',
      definitionId: 'chapter-i',
      instanceId: 'run-1'
    });
    const created = await repository.save(User.create('user-123', 'Ada Lovelace', 17));
    const rich = created
      .withInventory(PlayerInventory.empty().addCoins({ silver: 5 }).addMedal(medal))
      .withPersonalBests({
        'chapter-i': { time: { value: 15, instanceId: 'run-1', finishedAt: 10 } }
      });
    const saved = await repository.save(rich, { ifMatch: created.metadata?.etag });
    expect(saved.inventory.medals.map(item => item.id)).toEqual(['medal-run-1']);

    const loaded = await repository.findById('user-123');
    expect(loaded?.inventory.silver).toBe(5);
    expect(loaded?.inventory.medals.map(item => item.toJSON())).toEqual([medal.toJSON()]);
    expect(loaded?.personalBests['chapter-i']?.time).toEqual({
      value: 15,
      instanceId: 'run-1',
      finishedAt: 10
    });

    const renamed = await repository.save(loaded!.updateName('Ada Renamed'), { ifMatch: loaded?.metadata?.etag });
    const replaced = await repository.save(renamed.withCampaigns([]), { ifMatch: renamed.metadata?.etag });
    const again = await repository.findById('user-123');
    expect(replaced.name).toBe('Ada Renamed');
    expect(again?.inventory.medals.map(item => item.id)).toEqual(['medal-run-1']);
    expect(again?.personalBests['chapter-i']?.time?.value).toBe(15);
    expect(again?.toJSON()).toEqual({ id: 'user-123', name: 'Ada Renamed', externalId: 17 });

    const onDisk = JSON.parse(await readFile(path.join(dir, 'json/users/user-123.json'), 'utf8'));
    expect(onDisk.inventory.medals).toHaveLength(1);
    expect(onDisk.personalBests['chapter-i'].time.value).toBe(15);
  });

  it('reads a user file with no inventory or personalBests as empty', async () => {
    const store = new LocalJsonStore(dir);
    await store.put('json/users/old-user.json', { name: 'Old File', externalId: 4 });
    const old = await repository.findById('old-user');
    expect(old?.inventory.toJSON()).toEqual(PlayerInventory.empty().toJSON());
    expect(old?.personalBests).toEqual({});
  });
});
