import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthUserDto, Role } from '@dawood/contracts';
import { PrismaService } from '../../../prisma/prisma.service';
import { PermissionResolverService } from '../application/permission-resolver.service';

type JwtPayload = {
  sub: string;
  role: Role;
  clientId: string | null;
  companyId?: string;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly prisma: PrismaService,
    private readonly resolver: PermissionResolverService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: process.env.JWT_SECRET ?? 'local-dev-only-change-me',
    });
  }

  async validate(payload: JwtPayload): Promise<AuthUserDto> {
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Invalid session' });
    }
    const membership = await this.prisma.companyMembership.findFirst({
      where: {
        userId: user.id,
        companyId: payload.companyId ?? user.companyId,
        isActive: true,
        company: { isActive: true },
      },
    });
    if (!membership) {
      throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Invalid session' });
    }
    const access = await this.resolver.resolve(user.id, membership.companyId);
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: access.role,
      clientId: user.clientId,
      companyId: membership.companyId,
      isPlatformAdmin: access.isPlatformAdmin,
      permissions: access.permissions,
      memberships: access.memberships,
    };
  }
}
