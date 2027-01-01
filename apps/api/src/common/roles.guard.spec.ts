import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

function contextWith(role?: string) {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({
        user: role ? { role, companyId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' } : undefined,
        method: 'GET',
        path: '/api/v1/leads',
      }),
    }),
  } as never;
}

describe('RolesGuard', () => {
  const prisma = {
    companyRole: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
  };

  it('lets SUPER_ADMIN through any role-protected route', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValueOnce(false).mockReturnValueOnce(['MANAGEMENT']),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector, prisma as never);
    await expect(guard.canActivate(contextWith('SUPER_ADMIN'))).resolves.toBe(true);
  });

  it('still blocks a role that is not listed', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValueOnce(false).mockReturnValueOnce(['MANAGEMENT']),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector, prisma as never);
    await expect(guard.canActivate(contextWith('FINANCE_ACCOUNTANT'))).rejects.toThrow(ForbiddenException);
  });
});
