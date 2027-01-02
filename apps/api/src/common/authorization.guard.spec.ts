import { ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AuthorizationGuard } from "./authorization.guard";
import { PermissionResolverService } from "../modules/identity/application/permission-resolver.service";

function contextWith(user?: Record<string, unknown>) {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({
        user,
        method: "GET",
        path: "/api/v1/finance",
      }),
    }),
  } as never;
}

describe("AuthorizationGuard", () => {
  const user = {
    id: "00000000-0000-4000-8000-000000000006",
    companyId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    role: "FINANCE_ACCOUNTANT",
  };

  it("allows a declared permission that the user has", async () => {
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValueOnce(false)
        .mockReturnValueOnce(false)
        .mockReturnValueOnce(["finance.read"])
        .mockReturnValueOnce(undefined),
    } as unknown as Reflector;
    const resolver = {
      resolve: jest.fn().mockResolvedValue({
        companyId: user.companyId,
        role: "FINANCE_ACCOUNTANT",
        isPlatformAdmin: false,
        permissions: ["finance.read"],
        memberships: [],
      }),
      hasAll: PermissionResolverService.prototype.hasAll,
      hasAny: PermissionResolverService.prototype.hasAny,
      featureEnabled: () => true,
    } as unknown as PermissionResolverService;
    const guard = new AuthorizationGuard(reflector, resolver);
    await expect(guard.canActivate(contextWith(user))).resolves.toBe(true);
  });

  it("denies a declared permission the user does not have, including platform admin", async () => {
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValueOnce(false)
        .mockReturnValueOnce(false)
        .mockReturnValueOnce(["finance.read"]),
    } as unknown as Reflector;
    const resolver = {
      resolve: jest.fn().mockResolvedValue({
        companyId: user.companyId,
        role: "SUPER_ADMIN",
        isPlatformAdmin: true,
        permissions: ["platform.companies.read"],
        memberships: [],
      }),
      hasAll: PermissionResolverService.prototype.hasAll,
      hasAny: PermissionResolverService.prototype.hasAny,
      featureEnabled: () => true,
    } as unknown as PermissionResolverService;
    const guard = new AuthorizationGuard(reflector, resolver);
    await expect(
      guard.canActivate(contextWith({ ...user, role: "SUPER_ADMIN" })),
    ).rejects.toThrow(ForbiddenException);
  });

  it("denies a protected route with no declared permission", async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(false),
    } as unknown as Reflector;
    const resolver = {
      resolve: jest.fn().mockResolvedValue({
        companyId: user.companyId,
        role: "MANAGEMENT",
        isPlatformAdmin: false,
        permissions: ["leads.read"],
        memberships: [],
      }),
      hasAll: PermissionResolverService.prototype.hasAll,
      hasAny: PermissionResolverService.prototype.hasAny,
      featureEnabled: () => true,
    } as unknown as PermissionResolverService;
    const guard = new AuthorizationGuard(reflector, resolver);
    await expect(
      guard.canActivate(contextWith({ ...user, role: "MANAGEMENT" })),
    ).rejects.toThrow(ForbiddenException);
  });
});
