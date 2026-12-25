import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthUserDto, Role } from '@dawood/contracts';
import { PrismaService } from '../../../prisma/prisma.service';

type JwtPayload = {
  sub: string;
  role: Role;
  clientId: string | null;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly prisma: PrismaService) {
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
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      clientId: user.clientId,
    };
  }
}
