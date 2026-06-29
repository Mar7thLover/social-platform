import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, or, schema } from '@social/db';
import {
  type CommunityPermission,
  hasPermission,
  resolvePermissions,
} from '@social/types';
import { DB, type DbClient } from '../db/db.module';

/**
 * Resolves a member's *effective* permissions inside a community by unioning the
 * permission sets of every custom role ("身份组") they hold, plus the community's
 * default ("@everyone") role. The community owner and `admin` baseline-role
 * members implicitly get ADMINISTRATOR (full access) so the system is never
 * lockable-out before any custom roles exist.
 */
@Injectable()
export class PermissionsService {
  constructor(@Inject(DB) private readonly db: DbClient) {}

  /** Effective permission set for an actor in a community. Empty set if not a member. */
  async effectivePermissions(
    communityId: string,
    actorId: string,
  ): Promise<Set<CommunityPermission>> {
    const [membership] = await this.db
      .select({
        role: schema.memberships.role,
        status: schema.memberships.status,
      })
      .from(schema.memberships)
      .where(
        and(
          eq(schema.memberships.communityId, communityId),
          eq(schema.memberships.actorId, actorId),
        ),
      )
      .limit(1);

    // Non-members (or non-active) carry no permissions.
    if (!membership || membership.status !== 'active') {
      return new Set();
    }

    // Owner / admin baseline roles are implicit administrators.
    const [community] = await this.db
      .select({ ownerActorId: schema.communities.ownerActorId })
      .from(schema.communities)
      .where(eq(schema.communities.id, communityId))
      .limit(1);
    const isOwner =
      community?.ownerActorId === actorId ||
      membership.role === 'owner' ||
      membership.role === 'admin';
    if (isOwner) return resolvePermissions([], { isOwner: true });

    const effective = resolvePermissions([], {});

    // Baseline moderator carries core moderation powers even without custom roles.
    if (membership.role === 'moderator') {
      effective.add('MANAGE_MESSAGES');
      effective.add('KICK_MEMBERS');
    }

    // Union: the default role + every custom role the member is assigned.
    const assigned = await this.db
      .select({ id: schema.memberRoles.roleId })
      .from(schema.memberRoles)
      .where(
        and(
          eq(schema.memberRoles.communityId, communityId),
          eq(schema.memberRoles.actorId, actorId),
        ),
      );
    const roleIds = assigned.map((r) => r.id);

    // The default ("@everyone") role applies to all members; union with any
    // explicitly assigned custom roles.
    const roleRows = await this.db
      .select({ permissions: schema.roles.permissions })
      .from(schema.roles)
      .where(
        and(
          eq(schema.roles.communityId, communityId),
          roleIds.length > 0
            ? or(eq(schema.roles.isDefault, true), inArray(schema.roles.id, roleIds))
            : eq(schema.roles.isDefault, true),
        ),
      );

    const fromRoles = resolvePermissions(roleRows.map((r) => r.permissions));
    for (const p of fromRoles) effective.add(p);
    return effective;
  }

  /** Whether the actor has a given permission in the community. */
  async can(
    communityId: string,
    actorId: string,
    permission: CommunityPermission,
  ): Promise<boolean> {
    const effective = await this.effectivePermissions(communityId, actorId);
    return hasPermission(effective, permission);
  }

  /** Throw 403 unless the actor has the permission. Returns the resolved set. */
  async assert(
    communityId: string,
    actorId: string,
    permission: CommunityPermission,
  ): Promise<Set<CommunityPermission>> {
    const effective = await this.effectivePermissions(communityId, actorId);
    if (!hasPermission(effective, permission)) {
      throw new ForbiddenException(`missing permission: ${permission}`);
    }
    return effective;
  }
}
