import { Injectable } from "@nestjs/common";
import {
  AuthMembershipDto,
  expandRoleGrants,
  isCatalogPermission,
  isLegacyPermission,
  PLATFORM_PERMISSIONS,
  Role,
} from "@dawood/contracts";
import { PrismaService } from "../../../prisma/prisma.service";

export type EffectiveAccess = {
  companyId: string;
  role: Role;
  isPlatformAdmin: boolean;
  permissions: string[];
  memberships: AuthMembershipDto[];
};

@Injectable()
export class PermissionResolverService {
  constructor(private readonly prisma: PrismaService) {}

  featureEnabled(_companyId: string, _feature: string): boolean {
    // Entitlements stay separate from permissions. Billing is not in this phase.
    return true;
  }

  async resolve(userId: string, companyId: string): Promise<EffectiveAccess> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    const memberships = await this.prisma.companyMembership.findMany({
      where: { userId, isActive: true, company: { isActive: true } },
      include: { company: true },
      orderBy: { createdAt: "asc" },
    });
    const membership = memberships.find((row) => row.companyId === companyId);
    if (!user || !membership) {
      return {
        companyId,
        role: user?.role ?? "CLIENT",
        isPlatformAdmin: Boolean(user?.isPlatformAdmin),
        permissions: [],
        memberships: memberships.map((row) => ({
          companyId: row.companyId,
          companyName: row.company.name,
          role: row.role,
        })),
      };
    }

    const assigned = await this.prisma.companyMembershipRole.findMany({
      where: { membershipId: membership.id, companyId },
      include: { role: { include: { permissions: true } } },
    });

    const stored = new Set<string>();
    if (assigned.length) {
      for (const row of assigned) {
        for (const code of this.effectiveRoleGrants(
          row.role.code,
          row.role.permissions.map((permission) => permission.code),
        )) {
          stored.add(code);
        }
      }
    } else {
      const fallback = await this.prisma.companyRole.findFirst({
        where: { companyId, code: membership.role },
        include: { permissions: true },
      });
      for (const code of this.effectiveRoleGrants(
        membership.role,
        (fallback?.permissions ?? []).map((permission) => permission.code),
      )) {
        stored.add(code);
      }
    }

    const permissions = [...stored].sort();
    if (user.isPlatformAdmin) {
      for (const code of PLATFORM_PERMISSIONS) {
        if (!permissions.includes(code)) permissions.push(code);
      }
      permissions.sort();
    }

    return {
      companyId,
      role: membership.role,
      isPlatformAdmin: user.isPlatformAdmin,
      permissions,
      memberships: memberships.map((row) => ({
        companyId: row.companyId,
        companyName: row.company.name,
        role: row.role,
      })),
    };
  }

  hasAll(effective: readonly string[], required: readonly string[]): boolean {
    return required.every((code) => effective.includes(code));
  }

  hasAny(effective: readonly string[], required: readonly string[]): boolean {
    return required.some((code) => effective.includes(code));
  }

  private effectiveRoleGrants(
    roleCode: string,
    stored: readonly string[],
  ): string[] {
    const catalog = stored.filter((code) => isCatalogPermission(code));
    const hasGranular = catalog.some((code) => !isLegacyPermission(code));
    return hasGranular ? catalog : expandRoleGrants(roleCode, catalog);
  }
}
