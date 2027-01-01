import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { DomainError } from '@dawood/shared-kernel';
import { AuthUserDto, Role } from '@dawood/contracts';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../../shared/audit.service';
import { companyIdOf } from '../../../common/tenant';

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
    const dto = await this.toDto(user);
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      role: user.role,
      clientId: user.clientId,
    });
    await this.audit.record(this.prisma, {
      actorId: user.id,
      companyId: dto.companyId,
      action: 'LOGIN_SUCCESS',
      resource: 'user',
      resourceId: user.id,
    });
    return { accessToken, user: dto };
  }

  async listUsers(actor: AuthUserDto) {
    const users = await this.prisma.user.findMany({
      where: { companyId: companyIdOf(actor) },
      orderBy: { email: 'asc' },
      select: { id: true, email: true, fullName: true, role: true, clientId: true, isActive: true, companyId: true },
    });
    return users;
  }

  async updateUser(
    actor: AuthUserDto,
    id: string,
    input: { fullName?: string; role?: Role; isActive?: boolean },
  ) {
    const user = await this.prisma.user.findFirst({ where: { id, companyId: companyIdOf(actor) } });
    if (!user) throw new DomainError('NOT_FOUND', 'Record not found');
    if (id === actor.id && input.isActive === false) {
      throw new DomainError('FORBIDDEN', 'You cannot deactivate your own account');
    }
    if (input.role === 'CLIENT' && !user.clientId) {
      throw new DomainError('CLIENT_ID_REQUIRED', 'Client users need a clientId');
    }
    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        fullName: input.fullName ?? user.fullName,
        role: input.role ?? user.role,
        isActive: input.isActive ?? user.isActive,
        clientId: input.role && input.role !== 'CLIENT' ? null : user.clientId,
      },
    });
    if (input.role || input.isActive !== undefined) {
      await this.prisma.companyMembership.updateMany({
        where: { userId: user.id, companyId: user.companyId },
        data: {
          role: updated.role,
          isActive: updated.isActive,
        },
      });
    }
    await this.audit.record(this.prisma, {
      actorId: actor.id,
      companyId: actor.companyId,
      action: 'USER_UPDATED',
      resource: 'user',
      resourceId: user.id,
      detail: { role: updated.role, isActive: updated.isActive },
    });
    return {
      id: updated.id,
      email: updated.email,
      fullName: updated.fullName,
      role: updated.role,
      clientId: updated.clientId,
      isActive: updated.isActive,
      companyId: updated.companyId,
    };
  }

  async createUser(
    actor: AuthUserDto,
    input: {
      email: string;
      password: string;
      fullName: string;
      role: Role;
      clientId?: string | null;
    },
  ) {
    if (input.role === 'CLIENT' && !input.clientId) {
      throw new DomainError('CLIENT_ID_REQUIRED', 'Client users need a clientId');
    }
    if (input.role !== 'CLIENT' && input.clientId) {
      throw new DomainError('CLIENT_ID_FORBIDDEN', 'Staff users cannot have a clientId');
    }
    const companyId = companyIdOf(actor);
    if (input.clientId) {
      const customer = await this.prisma.customer.findFirst({
        where: { id: input.clientId, companyId },
      });
      if (!customer) throw new DomainError('CUSTOMER_NOT_FOUND', 'Customer not found');
    }
    const passwordHash = await bcrypt.hash(input.password, 10);
    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: input.email.toLowerCase(),
          passwordHash,
          fullName: input.fullName,
          role: input.role,
          clientId: input.clientId ?? null,
          companyId,
        },
      });
      await tx.companyMembership.create({
        data: {
          companyId,
          userId: created.id,
          role: created.role,
          isActive: true,
        },
      });
      return created;
    });
    await this.audit.record(this.prisma, {
      actorId: actor.id,
      companyId,
      action: 'USER_CREATED',
      resource: 'user',
      resourceId: user.id,
      detail: { role: user.role },
    });
    return this.toDto(user);
  }

  async resolveMembership(userId: string) {
    const membership = await this.prisma.companyMembership.findFirst({
      where: {
        userId,
        isActive: true,
        company: { isActive: true },
      },
      orderBy: { createdAt: 'asc' },
    });
    if (!membership) {
      throw new DomainError('UNAUTHENTICATED', 'No active company membership');
    }
    return membership;
  }

  private async toDto(user: {
    id: string;
    email: string;
    fullName: string;
    role: Role;
    clientId: string | null;
    companyId: string;
  }): Promise<AuthUserDto> {
    const membership = await this.resolveMembership(user.id);
    if (membership.companyId !== user.companyId) {
      throw new DomainError('UNAUTHENTICATED', 'Company membership does not match this user');
    }
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: membership.role,
      clientId: user.clientId,
      companyId: membership.companyId,
    };
  }
}
