import { Injectable } from "@nestjs/common";
import {
  AuthUserDto,
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_CATALOG,
  PERMISSIONS,
  PLATFORM_PERMISSIONS,
  ROLES,
  Role,
  expandRoleGrants,
  isCatalogPermission,
  isLegacyPermission,
} from "@dawood/contracts";
import { DomainError } from "@dawood/shared-kernel";
import { randomUUID } from "crypto";
import { PrismaService } from "../../../prisma/prisma.service";
import { companyIdOf } from "../../../common/tenant";

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  catalog() {
    return PERMISSION_CATALOG.filter(
      (row) => !(PLATFORM_PERMISSIONS as readonly string[]).includes(row.code),
    );
  }

  async list(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    await this.ensureDefaults(companyId);
    const roles = await this.prisma.companyRole.findMany({
      where: { companyId },
      include: {
        permissions: true,
        _count: { select: { memberships: true } },
      },
      orderBy: { code: "asc" },
    });
    return roles.map((role) => ({
      id: role.id,
      code: role.code,
      name: role.name,
      isSystem: role.isSystem,
      assignedUsers: role._count.memberships,
      permissions: role.permissions.map((row) => row.code).sort(),
    }));
  }

  async create(
    actor: AuthUserDto,
    input: { name: string; copyFromCode?: string; permissions?: string[] },
  ) {
    const companyId = companyIdOf(actor);
    await this.ensureDefaults(companyId);
    const name = input.name.trim();
    if (!name) throw new DomainError("NOT_FOUND", "Role name is required");
    const code = `CUSTOM_${randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()}`;
    let seed = input.permissions ?? [];
    if (input.copyFromCode) {
      const source = await this.prisma.companyRole.findFirst({
        where: { companyId, code: input.copyFromCode },
        include: { permissions: true },
      });
      if (!source) throw new DomainError("NOT_FOUND", "Role not found");
      seed = source.permissions.map((row) => row.code);
    }
    const nextPermissions = this.normalizeGrants(actor, code, seed, []);
    const role = await this.prisma.companyRole.create({
      data: {
        companyId,
        code,
        name,
        isSystem: false,
        permissions: {
          create: nextPermissions.map((permission) => ({
            companyId,
            code: permission,
          })),
        },
      },
    });
    return this.list(actor).then((rows) => rows.find((row) => row.id === role.id));
  }

  async update(
    actor: AuthUserDto,
    code: string,
    input: { name?: string; permissions?: string[] },
  ) {
    const companyId = companyIdOf(actor);
    await this.ensureDefaults(companyId);
    const role = await this.prisma.companyRole.findFirst({
      where: { companyId, code },
      include: { permissions: true },
    });
    if (!role) throw new DomainError("NOT_FOUND", "Role not found");
    const name = (input.name ?? role.name).trim();
    if (!name) throw new DomainError("NOT_FOUND", "Role name is required");
    const nextPermissions = input.permissions
      ? this.normalizeGrants(
          actor,
          code,
          input.permissions,
          role.permissions.map((row) => row.code),
        )
      : null;
    if (
      nextPermissions &&
      code === "MANAGEMENT" &&
      !nextPermissions.includes("roles.manage") &&
      !nextPermissions.includes("roles.assign_permissions")
    ) {
      throw new DomainError(
        "FORBIDDEN",
        "Management must keep role management",
      );
    }
    if (nextPermissions && code === "SUPER_ADMIN") {
      throw new DomainError(
        "FORBIDDEN",
        "Super Admin permissions cannot be reduced",
      );
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.companyRole.update({ where: { id: role.id }, data: { name } });
      if (nextPermissions) {
        await tx.companyPermission.deleteMany({ where: { roleId: role.id } });
        if (nextPermissions.length) {
          await tx.companyPermission.createMany({
            data: nextPermissions.map((permission) => ({
              companyId,
              roleId: role.id,
              code: permission,
            })),
          });
        }
      }
    });
    return this.list(actor).then((rows) =>
      rows.find((row) => row.code === code),
    );
  }

  async remove(actor: AuthUserDto, code: string) {
    const companyId = companyIdOf(actor);
    await this.ensureDefaults(companyId);
    const role = await this.prisma.companyRole.findFirst({
      where: { companyId, code },
      include: { _count: { select: { memberships: true } } },
    });
    if (!role) throw new DomainError("NOT_FOUND", "Role not found");
    if (role.isSystem) {
      throw new DomainError("FORBIDDEN", "System roles cannot be deleted");
    }
    if (role._count.memberships > 0) {
      throw new DomainError("FORBIDDEN", "Role is still assigned to users");
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.companyPermission.deleteMany({ where: { roleId: role.id } });
      await tx.companyRole.delete({ where: { id: role.id } });
    });
    return { ok: true };
  }

  async ensureDefaults(companyId: string) {
    for (const code of ROLES) {
      const role = await this.prisma.companyRole.upsert({
        where: { companyId_code: { companyId, code } },
        update: {},
        create: {
          companyId,
          code,
          name: code,
          isSystem: true,
        },
      });
      const existing = await this.prisma.companyPermission.findMany({
        where: { roleId: role.id },
      });
      const current = existing.map((row) => row.code);
      const hasGranular = current.some(
        (permission) =>
          isCatalogPermission(permission) && !isLegacyPermission(permission),
      );
      if (current.length > 0 && hasGranular) continue;
      const seeded = current.length
        ? current
        : (DEFAULT_ROLE_PERMISSIONS[code as Role] ?? []);
      const next = expandRoleGrants(code, seeded);
      const missing = next.filter(
        (permission) => !current.includes(permission),
      );
      if (!missing.length) continue;
      await this.prisma.companyPermission.createMany({
        data: missing.map((permission) => ({
          companyId,
          roleId: role.id,
          code: permission,
        })),
        skipDuplicates: true,
      });
    }

    const memberships = await this.prisma.companyMembership.findMany({
      where: { companyId },
      select: { id: true, role: true },
    });
    for (const membership of memberships) {
      const role = await this.prisma.companyRole.findFirst({
        where: { companyId, code: membership.role },
      });
      if (!role) continue;
      await this.prisma.companyMembershipRole.upsert({
        where: {
          membershipId_roleId: { membershipId: membership.id, roleId: role.id },
        },
        update: {},
        create: { companyId, membershipId: membership.id, roleId: role.id },
      });
    }
  }

  private normalizeGrants(
    actor: AuthUserDto,
    code: string,
    permissions: string[],
    existing: string[],
  ) {
    const filtered = [...new Set(permissions)].filter(
      (item) =>
        isCatalogPermission(item) ||
        (PERMISSIONS as readonly string[]).includes(item),
    );
    const next = expandRoleGrants(code, filtered).filter(
      (item) => !(PLATFORM_PERMISSIONS as readonly string[]).includes(item),
    );
    const actorPermissions = actor.permissions ?? [];
    const companyAdmin = actorPermissions.includes("roles.create");
    if (!companyAdmin) {
      const added = [
        ...filtered.filter((item) => !existing.includes(item)),
        ...next.filter((item) => !existing.includes(item)),
      ];
      const extra = added.filter((item) => !actorPermissions.includes(item));
      if (extra.length) {
        throw new DomainError(
          "FORBIDDEN",
          "You cannot grant a permission you do not hold",
        );
      }
    }
    return next;
  }
}
