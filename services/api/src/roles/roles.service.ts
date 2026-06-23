import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq, schema, sql } from '@social/db';
import { sanitizePermissions } from '@social/types';
import { v7 as uuidv7 } from 'uuid';
import { serializeRole } from '../common/serializers';
import { DB, type DbClient } from '../db/db.module';
import { PermissionsService } from '../permissions/permissions.service';
import type { CreateRoleDto, ReorderRolesDto, UpdateRoleDto } from './dto';

@Injectable()
export class RolesService {
  constructor(
    @Inject(DB) private readonly db: DbClient,
    private readonly permissions: PermissionsService,
  ) {}

  /** List a community's roles, highest position first (default role sorts last). */
  async listRoles(slug: string) {
    const community = await this.findCommunityRow(slug);
    const rows = await this.db
      .select()
      .from(schema.roles)
      .where(eq(schema.roles.communityId, community.id))
      .orderBy(asc(schema.roles.isDefault), desc(schema.roles.position));
    return rows.map(serializeRole);
  }

  async createRole(currentActorId: string, slug: string, dto: CreateRoleDto) {
    const community = await this.findCommunityRow(slug);
    await this.permissions.assert(community.id, currentActorId, 'MANAGE_ROLES');

    const perms = sanitizePermissions(dto.permissions ?? []);
    // A non-owner cannot grant permissions they don't themselves hold.
    await this.assertCanGrant(community.id, currentActorId, perms);

    // New role sits just above the highest existing custom role.
    const maxRows = await this.db
      .select({ max: sql<number>`coalesce(max(${schema.roles.position}), 0)::int` })
      .from(schema.roles)
      .where(eq(schema.roles.communityId, community.id));
    const max = maxRows[0]?.max ?? 0;

    const [role] = await this.db
      .insert(schema.roles)
      .values({
        id: uuidv7(),
        communityId: community.id,
        name: dto.name,
        color: dto.color ?? null,
        position: max + 1,
        permissions: perms,
        isDefault: false,
      })
      .returning();
    return serializeRole(role!);
  }

  async updateRole(currentActorId: string, slug: string, roleId: string, dto: UpdateRoleDto) {
    const community = await this.findCommunityRow(slug);
    await this.permissions.assert(community.id, currentActorId, 'MANAGE_ROLES');
    const role = await this.findRole(community.id, roleId);
    await this.assertCanManageRole(community.id, currentActorId, role);

    const patch: Partial<typeof schema.roles.$inferInsert> = {};
    if (dto.name !== undefined) patch.name = dto.name;
    if (dto.color !== undefined) patch.color = dto.color;
    if (dto.permissions !== undefined) {
      const perms = sanitizePermissions(dto.permissions);
      await this.assertCanGrant(community.id, currentActorId, perms);
      patch.permissions = perms;
    }
    if (Object.keys(patch).length === 0) return serializeRole(role);

    const [updated] = await this.db
      .update(schema.roles)
      .set(patch)
      .where(eq(schema.roles.id, role.id))
      .returning();
    return serializeRole(updated!);
  }

  async deleteRole(currentActorId: string, slug: string, roleId: string) {
    const community = await this.findCommunityRow(slug);
    await this.permissions.assert(community.id, currentActorId, 'MANAGE_ROLES');
    const role = await this.findRole(community.id, roleId);
    if (role.isDefault) {
      throw new BadRequestException('cannot delete the default @everyone role');
    }
    await this.assertCanManageRole(community.id, currentActorId, role);
    await this.db.delete(schema.roles).where(eq(schema.roles.id, role.id));
    return { deleted: true };
  }

  async reorderRoles(currentActorId: string, slug: string, dto: ReorderRolesDto) {
    const community = await this.findCommunityRow(slug);
    await this.permissions.assert(community.id, currentActorId, 'MANAGE_ROLES');

    const existing = await this.db
      .select({ id: schema.roles.id, isDefault: schema.roles.isDefault })
      .from(schema.roles)
      .where(eq(schema.roles.communityId, community.id));
    const byId = new Map(existing.map((r) => [r.id, r]));

    await this.db.transaction(async (tx) => {
      for (const entry of dto.order) {
        const row = byId.get(entry.id);
        if (!row) throw new NotFoundException(`role not found: ${entry.id}`);
        if (row.isDefault) continue; // default role position is fixed
        await tx
          .update(schema.roles)
          .set({ position: entry.position })
          .where(eq(schema.roles.id, entry.id));
      }
    });
    return this.listRoles(slug);
  }

  // --- member ↔ role assignment ---

  async assignRole(currentActorId: string, slug: string, targetActorId: string, roleId: string) {
    const community = await this.findCommunityRow(slug);
    await this.permissions.assert(community.id, currentActorId, 'MANAGE_ROLES');
    const role = await this.findRole(community.id, roleId);
    if (role.isDefault) throw new BadRequestException('the default role applies to everyone');
    await this.assertCanManageRole(community.id, currentActorId, role);
    await this.assertActiveMember(community.id, targetActorId);

    await this.db
      .insert(schema.memberRoles)
      .values({
        id: uuidv7(),
        communityId: community.id,
        roleId: role.id,
        actorId: targetActorId,
      })
      .onConflictDoNothing();
    return { assigned: true };
  }

  async unassignRole(currentActorId: string, slug: string, targetActorId: string, roleId: string) {
    const community = await this.findCommunityRow(slug);
    await this.permissions.assert(community.id, currentActorId, 'MANAGE_ROLES');
    const role = await this.findRole(community.id, roleId);
    await this.assertCanManageRole(community.id, currentActorId, role);

    await this.db
      .delete(schema.memberRoles)
      .where(
        and(
          eq(schema.memberRoles.roleId, role.id),
          eq(schema.memberRoles.actorId, targetActorId),
        ),
      );
    return { assigned: false };
  }

  /** Roles held by a member (for member-list rendering), highest position first. */
  async listMemberRoles(slug: string, targetActorId: string) {
    const community = await this.findCommunityRow(slug);
    const rows = await this.db
      .select({ role: schema.roles })
      .from(schema.memberRoles)
      .innerJoin(schema.roles, eq(schema.roles.id, schema.memberRoles.roleId))
      .where(
        and(
          eq(schema.memberRoles.communityId, community.id),
          eq(schema.memberRoles.actorId, targetActorId),
        ),
      )
      .orderBy(desc(schema.roles.position));
    return rows.map((r) => serializeRole(r.role));
  }

  // --- helpers ---

  private async findCommunityRow(slug: string) {
    const [community] = await this.db
      .select()
      .from(schema.communities)
      .where(eq(schema.communities.slug, slug.toLowerCase()))
      .limit(1);
    if (!community) throw new NotFoundException('community not found');
    return community;
  }

  private async findRole(communityId: string, roleId: string) {
    const [role] = await this.db
      .select()
      .from(schema.roles)
      .where(and(eq(schema.roles.id, roleId), eq(schema.roles.communityId, communityId)))
      .limit(1);
    if (!role) throw new NotFoundException('role not found');
    return role;
  }

  private async assertActiveMember(communityId: string, actorId: string) {
    const [m] = await this.db
      .select({ id: schema.memberships.id })
      .from(schema.memberships)
      .where(
        and(
          eq(schema.memberships.communityId, communityId),
          eq(schema.memberships.actorId, actorId),
          eq(schema.memberships.status, 'active'),
        ),
      )
      .limit(1);
    if (!m) throw new NotFoundException('target is not an active member');
  }

  /**
   * The highest role position an actor controls. Administrators (owner/admin or
   * ADMINISTRATOR permission) sit above the entire hierarchy.
   */
  private async topPosition(communityId: string, actorId: string): Promise<number> {
    const effective = await this.permissions.effectivePermissions(communityId, actorId);
    if (effective.has('ADMINISTRATOR')) return Number.POSITIVE_INFINITY;
    const rows = await this.db
      .select({ max: sql<number>`coalesce(max(${schema.roles.position}), -1)::int` })
      .from(schema.memberRoles)
      .innerJoin(schema.roles, eq(schema.roles.id, schema.memberRoles.roleId))
      .where(
        and(
          eq(schema.memberRoles.communityId, communityId),
          eq(schema.memberRoles.actorId, actorId),
        ),
      );
    return rows[0]?.max ?? -1;
  }

  /** A manager may only act on roles strictly below their own top role. */
  private async assertCanManageRole(
    communityId: string,
    actorId: string,
    role: typeof schema.roles.$inferSelect,
  ) {
    const top = await this.topPosition(communityId, actorId);
    if (role.position >= top) {
      throw new ForbiddenException('cannot manage a role at or above your own');
    }
  }

  /** A non-admin manager cannot grant permissions they don't personally hold. */
  private async assertCanGrant(
    communityId: string,
    actorId: string,
    perms: readonly string[],
  ) {
    const effective = await this.permissions.effectivePermissions(communityId, actorId);
    if (effective.has('ADMINISTRATOR')) return;
    for (const p of perms) {
      if (!effective.has(p as never)) {
        throw new ForbiddenException(`cannot grant a permission you lack: ${p}`);
      }
    }
  }
}
