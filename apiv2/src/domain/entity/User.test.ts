import { describe, it, expect } from 'vitest';
import { User } from './User.js';
import { JsonEntity } from './JsonEntity.js';
import { PlayerInventory } from '../player/PlayerInventory.js';
import { PlayerMedal } from '../player/PlayerMedal.js';
import { ValidationError } from '../../shared/errors/index.js';
import type { EntityMetadata } from '../../shared/types/common.js';

function userDocument(
  name: string,
  externalId: number,
  extras: { campaigns?: unknown[]; settings?: Record<string, unknown> } = {}
) {
  return {
    name,
    externalId,
    campaigns: extras.campaigns ?? [],
    settings: extras.settings ?? {},
    inventory: PlayerInventory.empty().toJSON(),
    personalBests: {}
  };
}

describe('User Entity', () => {
  describe('Creation', () => {
    it('should create a valid user', () => {
      const user = User.create('user-123', 'John Doe', 1001);
      
      expect(user.id).toBe('user-123');
      expect(user.name).toBe('John Doe');
      expect(user.externalId).toBe(1001);
      
      // Test internal backing store (for persistence layer)
      const backingStore = user.internalGetBackingStore();
      expect(backingStore).toBeInstanceOf(JsonEntity);
      expect(backingStore.id).toBe('user-123');
      expect(backingStore.data).toEqual(userDocument('John Doe', 1001));
    });

    it('should create user with metadata', () => {
      const metadata: EntityMetadata = {
        etag: 'etag-123',
        size: 1024,
        lastModified: '2023-01-01T00:00:00Z'
      };
      
      const user = User.create('user-456', 'Jane Smith', 2002, 'etag-123', metadata);
      
      expect(user.id).toBe('user-456');
      expect(user.name).toBe('Jane Smith');
      expect(user.externalId).toBe(2002);
      expect(user.metadata).toEqual(metadata);
    });

    it('should create user with constructor', () => {
      const user = new User('user-456', 'Jane Smith', 2002);
      
      expect(user.id).toBe('user-456');
      expect(user.name).toBe('Jane Smith');
      expect(user.externalId).toBe(2002);
      
      // Test internal backing store
      const backingStore = user.internalGetBackingStore();
      expect(backingStore).toBeInstanceOf(JsonEntity);
      expect(backingStore.id).toBe('user-456');
      expect(backingStore.data).toEqual(userDocument('Jane Smith', 2002));
    });
  });

  describe('Validation', () => {
    it('should throw error for empty name', () => {
      expect(() => {
        User.create('user-123', '', 1001);
      }).toThrow(ValidationError);
    });

    it('should throw error for name too short', () => {
      expect(() => {
        User.create('user-123', 'A', 1001);
      }).toThrow('User name must be between 2 and 100 characters');
    });

    it('should throw error for name too long', () => {
      const longName = 'A'.repeat(101);
      expect(() => {
        User.create('user-123', longName, 1001);
      }).toThrow('User name must be between 2 and 100 characters');
    });

    it('should throw error for non-integer externalId', () => {
      expect(() => {
        User.create('user-123', 'John Doe', 1.5);
      }).toThrow('External ID must be an integer');
    });

    it('should throw error for negative externalId', () => {
      expect(() => {
        User.create('user-123', 'John Doe', -1);
      }).toThrow('External ID must be a positive integer');
    });

    it('should throw error for zero externalId', () => {
      expect(() => {
        User.create('user-123', 'John Doe', 0);
      }).toThrow('External ID must be a positive integer');
    });

    it('should accept valid name length', () => {
      const user = User.create('user-123', 'Jo', 1001); // 2 characters
      expect(user.name).toBe('Jo');
    });
  });

  describe('Updates', () => {
    it('should update name', () => {
      const user = User.create('user-123', 'John Doe', 1001);
      const updated = user.updateName('John Smith');
      
      expect(updated.name).toBe('John Smith');
      expect(updated.externalId).toBe(1001); // Unchanged
      expect(updated.id).toBe('user-123'); // Unchanged
      expect(updated.internalGetBackingStore().data).toEqual(userDocument('John Smith', 1001));
    });

    it('should preserve metadata during updates', () => {
      const metadata: EntityMetadata = {
        etag: 'etag-123',
        size: 1024,
        lastModified: '2023-01-01T00:00:00Z'
      };
      
      const user = User.create('user-123', 'John Doe', 1001, 'etag-123', metadata);
      const updated = user.updateName('John Smith');
      
      expect(updated.name).toBe('John Smith');
      expect(updated.metadata).toEqual(metadata); // Metadata preserved
      expect(updated.internalGetBackingStore().etag).toBe('etag-123'); // ETag preserved
    });

    it('should update externalId', () => {
      const user = User.create('user-123', 'John Doe', 1001);
      const updated = user.updateExternalId(2002);
      
      expect(updated.externalId).toBe(2002);
      expect(updated.name).toBe('John Doe'); // Unchanged
      expect(updated.id).toBe('user-123'); // Unchanged
      expect(updated.internalGetBackingStore().data).toEqual(userDocument('John Doe', 2002));
    });

    it('should create user from backing store', () => {
      const user = User.create('user-123', 'John Doe', 1001);
      const newBacked = new JsonEntity('user-123', { name: 'Updated Backed', externalId: 9999 });
      const updated = user.internalCreateFromBackingStore(newBacked);
      
      expect(updated.internalGetBackingStore().data).toEqual(userDocument('Updated Backed', 9999));
      expect(updated.name).toBe('Updated Backed');
      expect(updated.externalId).toBe(9999);
      expect(updated.id).toBe('user-123'); // Unchanged
    });

    it('should validate updated name', () => {
      const user = User.create('user-123', 'John Doe', 1001);
      
      expect(() => {
        user.updateName('A'); // Too short
      }).toThrow('User name must be between 2 and 100 characters');
    });

    it('should validate updated externalId', () => {
      const user = User.create('user-123', 'John Doe', 1001);
      
      expect(() => {
        user.updateExternalId(-1); // Negative
      }).toThrow('External ID must be a positive integer');
    });
  });

  describe('Entity Methods', () => {
    it('should have entity methods', () => {
      const user = User.create('user-123', 'John Doe', 1001);
      
      // Should have entity methods
      expect(typeof user.merge).toBe('function');
      expect(typeof user.toJSON).toBe('function');
    });

    it('should validate ID format', () => {
      expect(() => {
        User.create('invalid id with spaces', 'John Doe', 1001);
      }).toThrow('Invalid user id: invalid id with spaces. Must match pattern ^[a-zA-Z0-9._-]{1,128}$');
    });

    it('should serialize to JSON correctly', () => {
      const user = User.create('user-123', 'John Doe', 1001);
      const json = user.toJSON();
      
      expect(json).toEqual({
        id: 'user-123',
        name: 'John Doe',
        externalId: 1001
      });
    });

    it('should merge fields', () => {
      const user = User.create('user-123', 'John Doe', 1001);
      const merged = user.merge({ name: 'Merged Name' });
      
      expect(merged.name).toBe('Merged Name');
      expect(merged.externalId).toBe(1001); // Unchanged
      expect(merged.id).toBe('user-123'); // Unchanged
      expect(merged.internalGetBackingStore().data).toEqual(userDocument('Merged Name', 1001));
    });

    it('should preserve metadata during merge', () => {
      const metadata: EntityMetadata = {
        etag: 'etag-456',
        size: 2048,
        lastModified: '2023-02-01T00:00:00Z'
      };
      
      const user = User.create('user-123', 'John Doe', 1001, 'etag-456', metadata);
      const merged = user.merge({ externalId: 9999 });
      
      expect(merged.name).toBe('John Doe'); // Unchanged
      expect(merged.externalId).toBe(9999); // Updated
      expect(merged.metadata).toEqual(metadata); // Metadata preserved
      expect(merged.internalGetBackingStore().etag).toBe('etag-456'); // ETag preserved
    });
  });

  describe('settings', () => {
    it('keeps settings beside campaigns through a campaign replace and a name change', () => {
      const stored = User.fromJSON({
        id: 'user-123',
        name: 'John Doe',
        externalId: 1001,
        campaigns: [],
        settings: { hideAttackFeeNotice: true, theme: 'day' }
      });
      const replaced = stored.withCampaigns(stored.campaigns);
      const renamed = replaced.updateName('Jane Doe');

      expect(replaced.settings).toEqual({ hideAttackFeeNotice: true, theme: 'day' });
      expect(renamed.settings).toEqual({ hideAttackFeeNotice: true, theme: 'day' });
      expect(renamed.campaigns).toEqual([]);
      expect(renamed.internalGetBackingStore().data).toEqual(userDocument('Jane Doe', 1001, {
        settings: { hideAttackFeeNotice: true, theme: 'day' }
      }));
    });

    it('reads a document with no settings as an empty object', () => {
      const stored = User.fromJSON({
        id: 'user-123',
        name: 'John Doe',
        externalId: 1001
      });
      expect(stored.settings).toEqual({});
    });
  });

  describe('inventory and personalBests', () => {
    const medal = new PlayerMedal('medal-run-1', 'Silver', 1, 10, {
      type: 'campaign',
      definitionId: 'chapter-i',
      instanceId: 'run-1'
    });
    const bests = {
      'chapter-i': {
        time: { value: 15, instanceId: 'run-1', finishedAt: 1760000000000 }
      }
    };

    function rich(): User {
      return User.create('user-123', 'John Doe', 1001, 'etag-1', {
        etag: 'etag-1',
        size: 1,
        lastModified: '2026-01-01T00:00:00.000Z'
      }).withInventory(PlayerInventory.empty().addCoins({ silver: 5 }).addMedal(medal))
        .withPersonalBests(bests);
    }

    function expectKept(user: User): void {
      expect(user.inventory.silver).toBe(5);
      expect(user.inventory.medals.map(item => item.id)).toEqual(['medal-run-1']);
      expect(user.personalBests).toEqual(bests);
      expect(user.toJSON()).toEqual({
        id: 'user-123',
        name: user.name,
        externalId: user.externalId
      });
    }

    it('keeps a medal through campaign replace, settings, rename, merge, and reload', () => {
      const user = rich();
      expectKept(user);
      expectKept(user.withCampaigns(user.campaigns));
      expectKept(user.withSettings({ theme: 'day' }));
      const renamed = user.updateName('Jane Doe');
      expectKept(renamed);
      expect(renamed.internalGetBackingStore().etag).toBe('etag-1');
      expectKept(user.updateExternalId(2002));
      expectKept(user.merge({ name: 'Merged Name' }));
      const reloaded = User.fromJSON({
        id: user.id,
        ...(user.internalGetBackingStore().data as object)
      });
      expectKept(reloaded);
      expectKept(user.internalCreateFromBackingStore(user.internalGetBackingStore()));
    });

    it('reads a document with no inventory or personalBests as empty', () => {
      const stored = User.fromJSON({
        id: 'user-123',
        name: 'John Doe',
        externalId: 1001
      });
      expect(stored.inventory.toJSON()).toEqual(PlayerInventory.empty().toJSON());
      expect(stored.inventory.medals).toEqual([]);
      expect(stored.personalBests).toEqual({});
      expect(stored.internalGetBackingStore().data).toEqual(userDocument('John Doe', 1001));
      expect(stored.toJSON()).toEqual({ id: 'user-123', name: 'John Doe', externalId: 1001 });
    });
  });
});
