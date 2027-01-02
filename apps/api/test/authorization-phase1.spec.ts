import { PrismaClient } from "@prisma/client";
import { expandRoleGrants } from "@dawood/contracts";
import { PermissionResolverService } from "../src/modules/identity/application/permission-resolver.service";
import { RolesService } from "../src/modules/identity/application/roles.service";
import { AuthService } from "../src/modules/identity/application/auth.service";
import { DAWOOD_COMPANY_ID } from "../src/common/tenant";

const OTHER_COMPANY_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const prisma = new PrismaClient();

describe("Authorization Phase 1", () => {
  const resolver = new PermissionResolverService(prisma as never);
  const roles = new RolesService(prisma as never);
  const auth = new AuthService(
    prisma as never,
    { signAsync: jest.fn().mockResolvedValue("token") } as never,
    { record: jest.fn() } as never,
    resolver,
    roles,
  );

  beforeAll(async () => {
    await roles.ensureDefaults(DAWOOD_COMPANY_ID);
    await prisma.company.upsert({
      where: { id: OTHER_COMPANY_ID },
      update: { name: "Other Co", slug: "other-co-auth", isActive: true },
      create: { id: OTHER_COMPANY_ID, name: "Other Co", slug: "other-co-auth" },
    });
    await roles.ensureDefaults(OTHER_COMPANY_ID);
  });

  afterAll(async () => {
    const finance = await prisma.user.findUnique({
      where: { email: "finance@dawood.local" },
    });
    if (finance) {
      await prisma.companyMembershipRole.deleteMany({
        where: {
          membership: { userId: finance.id, companyId: OTHER_COMPANY_ID },
        },
      });
      await prisma.companyMembership.deleteMany({
        where: { userId: finance.id, companyId: OTHER_COMPANY_ID },
      });
      await prisma.user.update({
        where: { id: finance.id },
        data: { companyId: DAWOOD_COMPANY_ID, role: "FINANCE_ACCOUNTANT" },
      });
    }
    await prisma.companyMembershipRole.deleteMany({
      where: { companyId: OTHER_COMPANY_ID },
    });
    await prisma.companyPermission.deleteMany({
      where: { companyId: OTHER_COMPANY_ID },
    });
    await prisma.companyRole.deleteMany({
      where: { companyId: OTHER_COMPANY_ID },
    });
    await prisma.company.deleteMany({ where: { id: OTHER_COMPANY_ID } });
    await prisma.$disconnect();
  });

  it("expands finance grants without adding approve", () => {
    const grants = expandRoleGrants("FINANCE_ACCOUNTANT", [
      "finance.read",
      "finance.write",
      "procurement.write",
      "reports.read",
    ]);
    expect(grants).toContain("finance.read");
    expect(grants).toContain("finance.create");
    expect(grants).not.toContain("finance.approve");
  });

  it("does not give Management user administration on expand", () => {
    const grants = expandRoleGrants("MANAGEMENT", [
      "roles.manage",
      "finance.read",
      "finance.write",
      "reports.read",
    ]);
    expect(grants).toContain("finance.approve");
    expect(grants).not.toContain("users.create");
  });

  it("resolves worker permissions without finance.read", async () => {
    const worker = await prisma.user.findUniqueOrThrow({
      where: { email: "worker@dawood.local" },
    });
    const access = await resolver.resolve(worker.id, DAWOOD_COMPANY_ID);
    expect(access.permissions).toContain("work_items.read");
    expect(access.permissions).not.toContain("finance.read");
    expect(
      access.memberships.some((row) => row.companyId === DAWOOD_COMPANY_ID),
    ).toBe(true);
  });

  it("resolves finance permissions with finance.read and without approve", async () => {
    const finance = await prisma.user.findUniqueOrThrow({
      where: { email: "finance@dawood.local" },
    });
    const access = await resolver.resolve(finance.id, DAWOOD_COMPANY_ID);
    expect(access.permissions).toContain("finance.read");
    expect(access.permissions).not.toContain("finance.approve");
  });

  it("returns permissions on login", async () => {
    const result = await auth.login("finance@dawood.local", "DawoodLocal!2026");
    expect(result.user.permissions).toContain("finance.read");
    expect(result.user.memberships?.length).toBeGreaterThan(0);
    expect(result.user.companyId).toBe(DAWOOD_COMPANY_ID);
  });

  it("switches company when a second membership exists and denies a missing membership", async () => {
    const finance = await prisma.user.findUniqueOrThrow({
      where: { email: "finance@dawood.local" },
    });
    await prisma.companyMembership.upsert({
      where: {
        companyId_userId: { companyId: OTHER_COMPANY_ID, userId: finance.id },
      },
      update: { role: "FINANCE_ACCOUNTANT", isActive: true },
      create: {
        companyId: OTHER_COMPANY_ID,
        userId: finance.id,
        role: "FINANCE_ACCOUNTANT",
        isActive: true,
      },
    });
    const actor = await auth.login("finance@dawood.local", "DawoodLocal!2026");
    const switched = await auth.switchCompany(actor.user, OTHER_COMPANY_ID);
    expect(switched.user.companyId).toBe(OTHER_COMPANY_ID);
    await expect(
      auth.switchCompany(switched.user, "cccccccc-cccc-4ccc-8ccc-cccccccccccc"),
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await auth.switchCompany(switched.user, DAWOOD_COMPANY_ID);
  });
});
