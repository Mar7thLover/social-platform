import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { createDbStub } from '../test-utils/drizzle-stub';
import { PermissionsService } from './permissions.service';

function makeService(queue: unknown[]) {
  const db = createDbStub(queue);
  return new PermissionsService(db as never);
}

describe('PermissionsService.effectivePermissions', () => {
  it('returns no permissions for a non-member', async () => {
    const service = makeService([[]]); // membership lookup empty
    const effective = await service.effectivePermissions('community-1', 'actor-1');
    expect(effective.size).toBe(0);
  });

  it('returns no permissions for a pending (non-active) membership', async () => {
    const service = makeService([[{ role: 'member', status: 'pending' }]]);
    const effective = await service.effectivePermissions('community-1', 'actor-1');
    expect(effective.size).toBe(0);
  });

  it('grants the full permission set to the community owner', async () => {
    const service = makeService([
      [{ role: 'member', status: 'active' }],
      [{ ownerActorId: 'actor-1' }],
    ]);
    const effective = await service.effectivePermissions('community-1', 'actor-1');
    expect(effective.has('ADMINISTRATOR')).toBe(true);
  });

  it('grants the full permission set to baseline admins even if not the owner', async () => {
    const service = makeService([
      [{ role: 'admin', status: 'active' }],
      [{ ownerActorId: 'someone-else' }],
    ]);
    const effective = await service.effectivePermissions('community-1', 'actor-1');
    expect(effective.has('ADMINISTRATOR')).toBe(true);
  });

  it('grants moderation powers to baseline moderators without ADMINISTRATOR', async () => {
    const service = makeService([
      [{ role: 'moderator', status: 'active' }],
      [{ ownerActorId: 'someone-else' }],
      [], // no custom role assignments
      [{ permissions: [] }], // default role grants nothing extra
    ]);
    const effective = await service.effectivePermissions('community-1', 'actor-1');
    expect(effective.has('MANAGE_MESSAGES')).toBe(true);
    expect(effective.has('KICK_MEMBERS')).toBe(true);
    expect(effective.has('ADMINISTRATOR')).toBe(false);
  });

  it('unions permissions from assigned custom roles for a plain member', async () => {
    const service = makeService([
      [{ role: 'member', status: 'active' }],
      [{ ownerActorId: 'someone-else' }],
      [{ id: 'role-1' }], // assigned custom role
      [{ permissions: ['CREATE_POSTS'] }], // default + assigned union
    ]);
    const effective = await service.effectivePermissions('community-1', 'actor-1');
    expect(effective.has('CREATE_POSTS')).toBe(true);
    expect(effective.has('KICK_MEMBERS')).toBe(false);
    expect(effective.has('ADMINISTRATOR')).toBe(false);
  });
});

describe('PermissionsService.can / assert', () => {
  it('can() reflects the effective permission set', async () => {
    const service = makeService([
      [{ role: 'member', status: 'active' }],
      [{ ownerActorId: 'someone-else' }],
      [],
      [{ permissions: ['CREATE_POSTS'] }],
    ]);
    expect(await service.can('community-1', 'actor-1', 'CREATE_POSTS')).toBe(true);
  });

  it('assert() throws ForbiddenException when the permission is missing', async () => {
    const service = makeService([[]]); // non-member
    await expect(service.assert('community-1', 'actor-1', 'BAN_MEMBERS')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
