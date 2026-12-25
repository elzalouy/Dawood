import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { DomainError } from '@dawood/shared-kernel';
import { AuthUserDto, Role } from '@dawood/contracts';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../../shared/audit.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
  ) {}

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!user || !ok || !user.isActive) {
      await this.audit.record(this.prisma, {
        action: 'LOGIN_FAILURE',
        resource: 'user',
        detail: { email },
      });
      throw new DomainError('UNAUTHENTICATED', 'Invalid email or password');
    }
    const dto = this.toDto(user);
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      role: user.role,
      clientId: user.clientId,
    });
    await this.audit.record(this.prisma, {
      actorId: user.id,
      action: 'LOGIN_SUCCESS',
      resource: 'user',
      resourceId: user.id,
    });
    return { accessToken, user: dto };
  }

  async listUsers() {
    const users = await this.prisma.user.findMany({
      orderBy: { email: 'asc' },
      select: { id: true, email: true, fullName: true, role: true, clientId: true, isActive: true },
    });
    return users;
  }

  async createUser(input: {
    email: string;
    password: string;
    fullName: string;
    role: Role;
    clientId?: string | null;
  }) {
    if (input.role === 'CLIENT' && !input.clientId) {
      throw new DomainError('CLIENT_ID_REQUIRED', 'Client users need a clientId');
    }
    if (input.role !== 'CLIENT' && input.clientId) {
      throw new DomainError('CLIENT_ID_FORBIDDEN', 'Staff users cannot have a clientId');
    }
    const passwordHash = await bcrypt.hash(input.password, 10);
    const user = await this.prisma.user.create({
      data: {
        email: input.email.toLowerCase(),
        passwordHash,
        fullName: input.fullName,
        role: input.role,
        clientId: input.clientId ?? null,
      },
    });
    await this.audit.record(this.prisma, {
      action: 'USER_CREATED',
      resource: 'user',
      resourceId: user.id,
      detail: { role: user.role },
    });
    return this.toDto(user);
  }

  private toDto(user: {
    id: string;
    email: string;
    fullName: string;
    role: Role;
    clientId: string | null;
  }): AuthUserDto {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      clientId: user.clientId,
    };
  }
}
