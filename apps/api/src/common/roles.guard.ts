import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@dawood/contracts';
import { PrismaService } from '../prisma/prisma.service';
import { IS_PUBLIC_KEY } from './public.decorator';
import { ROLES_KEY } from './roles.decorator';
import { permissionForRequest } from './permission-map';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }
    const required = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) {
      throw new ForbiddenException({ code: 'MISSING_PERMISSION', message: 'No role is allowed on this route' });
    }
    const request = context.switchToHttp().getRequest() as {
      user?: { role?: Role; companyId?: string };
      method?: string;
      path?: string;
      url?: string;
    };
    const user = request.user;
    if (user?.role === 'SUPER_ADMIN') {
      return true;
    }
    if (!user?.role || !required.includes(user.role)) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Role is not allowed' });
    }
    const permission = permissionForRequest(request.method ?? 'GET', request.path ?? request.url ?? '');
    if (!permission || !user.companyId) {
      return true;
    }
    const role = await this.prisma.companyRole.findFirst({
      where: { companyId: user.companyId, code: user.role },
      include: { permissions: true },
    });
    if (!role || role.permissions.length === 0) {
      return true;
    }
    if (!role.permissions.some((row) => row.code === permission)) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Permission is not allowed' });
    }
    return true;
  }
}
