import { Campaign } from '../../domain/campaign/Campaign.js';
import { readUserSettings, User } from '../../domain/entity/User.js';
import { readPersonalBests } from '../../domain/player/PersonalBests.js';
import { PlayerInventory } from '../../domain/player/PlayerInventory.js';
import type { EntityMetadata } from '../../shared/types/common.js';
import { IUserRepository } from '../../application/services/UserService.js';
import { NotFoundError } from '../../shared/errors/index.js';
import type { AppConfig } from '../../config/environment.js';
import { LocalJsonStore } from './LocalJsonStore.js';

export class FileUserRepository implements IUserRepository {
  private readonly userPrefix: string;

  constructor(
    private readonly store: LocalJsonStore,
    private readonly config: AppConfig,
    private readonly userFactory: (id: string, name: string, externalId: number, etag?: string, metadata?: EntityMetadata) => User
  ) {
    this.userPrefix = `${config.s3.prefix}users/`;
  }

  async findById(id: string, ifNoneMatch?: string): Promise<User | null> {
    const stored = await this.store.get(this.keyFor(id), ifNoneMatch);
    if (!stored) {
      return null;
    }

    const data = stored.data as StoredUser;
    const metadata: EntityMetadata = {
      etag: stored.etag,
      size: stored.size,
      lastModified: stored.lastModified
    };

    return this.restore(id, data, stored.etag, metadata);
  }

  async save(user: User, opts?: { ifMatch?: string; ifNoneMatch?: string }): Promise<User> {
    const backingStore = user.internalGetBackingStore();
    const userData = backingStore.data as StoredUser;
    const stored = await this.store.put(this.keyFor(user.id), userData, opts);
    const metadata: EntityMetadata = {
      etag: stored.etag,
      size: stored.size,
      lastModified: stored.lastModified
    };

    return this.restore(user.id, userData, stored.etag, metadata);
  }

  async delete(id: string, opts?: { ifMatch?: string }): Promise<void> {
    await this.store.delete(this.keyFor(id), opts);
  }

  async findAll(prefix: string = '', limit: number = 100, cursor?: string): Promise<{ items: User[]; nextCursor?: string }> {
    const listed = await this.store.list(this.userPrefix + prefix, limit, cursor);
    const items: User[] = [];

    for (const obj of listed.keys) {
      const id = this.extractIdFromKey(obj.key);
      if (!id) {
        continue;
      }
      items.push(this.userFactory(id, 'Loading...', 1, undefined, {
        etag: undefined,
        size: obj.size,
        lastModified: obj.lastModified
      }));
    }

    return { items, nextCursor: listed.nextCursor };
  }

  async getMetadata(id: string): Promise<{ etag?: string; size?: number; lastModified?: string }> {
    const meta = await this.store.head(this.keyFor(id));
    if (!meta) {
      throw new NotFoundError(`User '${id}' not found`);
    }
    return {
      etag: meta.etag,
      size: meta.size,
      lastModified: meta.lastModified
    };
  }

  private restore(id: string, data: StoredUser, etag: string | undefined, metadata: EntityMetadata): User {
    return this.userFactory(id, data.name, data.externalId, etag, metadata)
      .withCampaigns(readCampaigns(data.campaigns))
      .withSettings(readUserSettings(data.settings))
      .withInventory(PlayerInventory.fromJSON(data.inventory))
      .withPersonalBests(readPersonalBests(data.personalBests));
  }

  private keyFor(id: string): string {
    return `${this.userPrefix}${encodeURIComponent(id)}.json`;
  }

  private extractIdFromKey(key: string): string | null {
    if (!key.startsWith(this.userPrefix)) {
      return null;
    }

    const idWithExt = key.slice(this.userPrefix.length);
    if (!idWithExt.endsWith('.json')) {
      return null;
    }

    const encoded = idWithExt.slice(0, -5);
    try {
      return decodeURIComponent(encoded);
    } catch {
      return encoded;
    }
  }
}

interface StoredUser {
  name: string;
  externalId: number;
  campaigns?: unknown;
  settings?: unknown;
  inventory?: unknown;
  personalBests?: unknown;
}

function readCampaigns(stored: unknown): Campaign[] {
  if (!Array.isArray(stored)) {
    return [];
  }
  return stored.map(item => Campaign.fromJSON(item));
}
