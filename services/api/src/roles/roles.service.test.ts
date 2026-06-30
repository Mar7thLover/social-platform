import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { createDbStub } from '../test-utils/drizzle-stub';
import { RolesService } from './roles.service';

const COMMUNITY_ROW = { id: 'community-1', slug: 'test-community' };

function fakePermissions(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    assert: vi.fn().mockResolvedValue(undefined),
    effectivePermissions: vi.fn().mockResolvedValue(new Set()),
    can: vi.fn(),
    ...overrides,
  };
}

function makeService(queue: unknown[], permissions: ReturnType<typeof fakePermissions>) {
  const db = createDbStub(queue);
  return new RolesService(db as never, permissions as never);
}

describe('RolesService.deleteRole', () => {
  it('refuses to delete the default @everyone role', async () => {
    const permissions = fakePermissions();
    const service = makeService(
      [
        [COMMUNITY_ROW], // findCommunityRow
        [{ id: 'role-1', communityId: 'community-1', isDefault: true, position: 0 }], // findRole
      ],
      permissions,
    );

    await expect(service.deleteRole('actor-1', 'test-community', 'role-1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});

describe('RolesService role hierarchy enforcement', () => {
  it("refuses to manage a role at or above the actor's own top role", async () => {
    const permissions = fakePermissions({
      // Actor holds no ADMINISTRATOR permission, so topPosition() falls back
      // to their highest assigned custom role position (queried below).
      effectivePermissions: vi.fn().mockResolvedValue(new Set()),
    });
    const service = makeService(
      [
        [COMMUNITY_ROW], // findCommunityRow
        [{ id: 'role-1', communityId: 'community-1', isDefault: false, position: 5 }], // findRole (target)
        [{ max: 5 }], // topPosition() max query — actor's top role is also position 5
      ],
      permissions,
    );

    await expect(
      service.updateRole('actor-1', 'test-community', 'role-1', { name: 'Renamed' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("allows managing a role strictly below the actor's own top role", async () => {
    const permissions = fakePermissions({
      effectivePermissions: vi.fn().mockResolvedValue(new Set()),
    });
    const service = makeService(
      [
        [COMMUNITY_ROW],
        [{ id: 'role-1', communityId: 'community-1', isDefault: false, position: 2 }],
        [{ max: 5 }], // actor's top role outranks the target role
        [
          {
            id: 'role-1',
            communityId: 'community-1',
            name: 'Renamed',
            color: null,
            position: 2,
            permissions: [],
            isDefault: false,
          },
        ], // update ... returning()
      ],
      permissions,
    );

    const result = await service.updateRole('actor-1', 'test-community', 'role-1', {
      name: 'Renamed',
    });
    expect(result.name).toBe('Renamed');
  });
});

describe('RolesService.createRole permission-grant guard', () => {
  it('refuses to grant a permission the actor does not personally hold', async () => {
    const permissions = fakePermissions({
      effectivePermissions: vi.fn().mockResolvedValue(new Set(['MANAGE_ROLES'])),
    });
    const service = makeService([[COMMUNITY_ROW]], permissions);

    await expect(
      service.createRole('actor-1', 'test-community', {
        name: 'Mods',
        permissions: ['BAN_MEMBERS'],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows an administrator to grant any valid permission', async () => {
    const permissions = fakePermissions({
      effectivePermissions: vi.fn().mockResolvedValue(new Set(['ADMINISTRATOR'])),
    });
    const service = makeService(
      [
        [COMMUNITY_ROW], // findCommunityRow
        [{ max: 3 }], // max position query
        [
          {
            id: 'role-new',
            communityId: 'community-1',
            name: 'Mods',
            color: null,
            position: 4,
            permissions: ['BAN_MEMBERS'],
            isDefault: false,
          },
        ], // insert ... returning()
      ],
      permissions,
    );

    const result = await service.createRole('actor-1', 'test-community', {
      name: 'Mods',
      permissions: ['BAN_MEMBERS'],
    });
    expect(result.position).toBe(4);
    expect(result.permissions).toEqual(['BAN_MEMBERS']);
  });
});
