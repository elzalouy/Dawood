import { ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PrismaClient } from "@prisma/client";
import { of, lastValueFrom } from "rxjs";
import { ListPageInterceptor } from "../src/common/list-page.interceptor";
import { AuthorizationGuard } from "../src/common/authorization.guard";
import { PermissionResolverService } from "../src/modules/identity/application/permission-resolver.service";
import { RolesService } from "../src/modules/identity/application/roles.service";
import { DAWOOD_COMPANY_ID } from "../src/common/tenant";

const prisma = new PrismaClient();

const management = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "management@dawood.local",
  fullName: "Local Management",
  role: "MANAGEMENT" as const,
  clientId: null,
  companyId: DAWOOD_COMPANY_ID,
  isPlatformAdmin: false,
  permissions: ["roles.manage"],
  memberships: [],
};

function guardContext(path: string, userId: string) {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({
        user: { id: userId, role: "MANAGEMENT", companyId: DAWOOD_COMPANY_ID },
        method: "GET",
        path,
      }),
    }),
  } as never;
}

function interceptorContext(query: Record<string, string>) {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ method: "GET", query }),
    }),
  } as never;
}

describe("Roles, pagination, and search", () => {
  const roles = new RolesService(prisma as never);
  const interceptor = new ListPageInterceptor();

  beforeAll(async () => {
    await roles.ensureDefaults(DAWOOD_COMPANY_ID);
  });

  afterAll(async () => {
    const role = await prisma.companyRole.findFirst({
      where: { companyId: DAWOOD_COMPANY_ID, code: "MANAGEMENT" },
    });
    if (role) {
      await prisma.companyPermission.upsert({
        where: { roleId_code: { roleId: role.id, code: "leads.read" } },
        update: {},
        create: {
          companyId: DAWOOD_COMPANY_ID,
          roleId: role.id,
          code: "leads.read",
        },
      });
    }
    await prisma.$disconnect();
  });

  it("keeps GET lists as arrays when page is omitted", async () => {
    const result = await lastValueFrom(
      interceptor.intercept(interceptorContext({}), {
        handle: () =>
          of([
            { id: "1", name: "Alpha" },
            { id: "2", name: "Beta" },
          ]),
      }),
    );
    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(2);
  });

  it("filters list rows by search text", async () => {
    const result = await lastValueFrom(
      interceptor.intercept(interceptorContext({ q: "beta" }), {
        handle: () =>
          of([
            { id: "1", name: "Alpha" },
            { id: "2", name: "Beta Lead" },
          ]),
      }),
    );
    expect(result).toEqual([{ id: "2", name: "Beta Lead" }]);
  });

  it("returns a page envelope when page is sent", async () => {
    const result = await lastValueFrom(
      interceptor.intercept(interceptorContext({ page: "1", pageSize: "1" }), {
        handle: () =>
          of([
            { id: "1", name: "Alpha" },
            { id: "2", name: "Beta" },
          ]),
      }),
    );
    expect(result).toEqual({
      items: [{ id: "1", name: "Alpha" }],
      total: 2,
      page: 1,
      pageSize: 1,
    });
  });

  it("denies a management request after leads.read is removed", async () => {
    const role = await prisma.companyRole.findFirstOrThrow({
      where: { companyId: DAWOOD_COMPANY_ID, code: "MANAGEMENT" },
    });
    await prisma.companyPermission.deleteMany({
      where: { roleId: role.id, code: "leads.read" },
    });
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValueOnce(false)
        .mockReturnValueOnce(false)
        .mockReturnValueOnce(["leads.read"]),
    } as unknown as Reflector;
    const guard = new AuthorizationGuard(
      reflector,
      new PermissionResolverService(prisma as never),
    );
    const manager = await prisma.user.findUniqueOrThrow({
      where: { email: "management@dawood.local" },
    });
    await expect(
      guard.canActivate(guardContext("/api/v1/leads", manager.id)),
    ).rejects.toThrow(ForbiddenException);
    await prisma.companyPermission.create({
      data: {
        companyId: DAWOOD_COMPANY_ID,
        roleId: role.id,
        code: "leads.read",
      },
    });
  });

  it("does not let management drop roles.manage", async () => {
    await expect(
      roles.update(management, "MANAGEMENT", {
        permissions: ["leads.read", "leads.write"],
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
