import { Injectable } from '@nestjs/common';
import { AuthUserDto, DEFAULT_ROLE_PERMISSIONS, PERMISSIONS, Permission, ROLES, Role } from '@dawood/contracts';
import { DomainError } from '@dawood/shared-kernel';
import { PrismaService } from '../../../prisma/prisma.service';
import { companyIdOf } from '../../../common/tenant';

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    await this.ensureDefaults(companyId);
    const roles = await this.prisma.companyRole.findMany({
      where: { companyId },
      include: { permissions: true },
      orderBy: { code: 'asc' },
    });
    return roles.map((role) => ({
      id: role.id,
      code: role.code,
      name: role.name,
      isSystem: role.isSystem,
      permissions: role.permissions.map((row) => row.code).sort(),
    }));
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
    });
    if (!role) throw new DomainError('NOT_FOUND', 'Role not found');
    const name = (input.name ?? role.name).trim();
    if (!name) throw new DomainError('NOT_FOUND', 'Role name is required');
    const nextPermissions = input.permissions
      ? [...new Set(input.permissions)].filter((item): item is Permission =>
          (PERMISSIONS as readonly string[]).includes(item),
        )
      : null;
    if (nextPermissions && code === 'MANAGEMENT' && !nextPermissions.includes('roles.manage')) {
      throw new DomainError('FORBIDDEN', 'Management must keep role management');
    }
    if (nextPermissions && code === 'SUPER_ADMIN') {
      throw new DomainError('FORBIDDEN', 'Super Admin permissions cannot be reduced');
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
    return this.list(actor).then((rows) => rows.find((row) => row.code === code));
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
      const existing = await this.prisma.companyPermission.count({ where: { roleId: role.id } });
      if (existing > 0) continue;
      const defaults = DEFAULT_ROLE_PERMISSIONS[code as Role] ?? [];
      if (!defaults.length) continue;
      await this.prisma.companyPermission.createMany({
        data: defaults.map((permission) => ({
          companyId,
          roleId: role.id,
          code: permission,
        })),
        skipDuplicates: true,
      });
    }
  }
}
