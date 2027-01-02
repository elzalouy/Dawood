import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthUserDto } from '@dawood/contracts';
import { PermissionResolverService } from '../modules/identity/application/permission-resolver.service';
import { AUTHENTICATED_KEY } from './authenticated.decorator';
import { IS_PUBLIC_KEY } from './public.decorator';
import { ANY_PERMISSIONS_KEY, PERMISSIONS_KEY } from './permissions.decorator';

@Injectable()
export class AuthorizationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly resolver: PermissionResolverService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest() as { user?: AuthUserDto };
    const user = request.user;
    if (!user?.id || !user.companyId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'No active company membership' });
    }

    const access = await this.resolver.resolve(user.id, user.companyId);
    user.permissions = access.permissions;
    user.isPlatformAdmin = access.isPlatformAdmin;
    user.memberships = access.memberships;
    user.role = access.role;
    user.companyId = access.companyId;

    const authenticatedOnly = this.reflector.getAllAndOverride<boolean>(AUTHENTICATED_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const anyPermissions = this.reflector.getAllAndOverride<string[]>(ANY_PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (requiredPermissions?.length) {
      if (!this.resolver.hasAll(access.permissions, requiredPermissions)) {
        throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Permission is not allowed' });
      }
      if (!this.resolver.featureEnabled(user.companyId, requiredPermissions[0] ?? '')) {
        throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Feature is not available' });
      }
      return true;
    }

    if (anyPermissions?.length) {
      if (!this.resolver.hasAny(access.permissions, anyPermissions)) {
        throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Permission is not allowed' });
      }
      return true;
    }

    if (authenticatedOnly) return true;

    throw new ForbiddenException({
      code: 'MISSING_PERMISSION',
      message: 'No permission is declared on this route',
    });
  }
}
