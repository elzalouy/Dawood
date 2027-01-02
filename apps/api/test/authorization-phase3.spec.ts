import { PrismaClient } from "@prisma/client";
import { RolesService } from "../src/modules/identity/application/roles.service";
import { PermissionResolverService } from "../src/modules/identity/application/permission-resolver.service";
import { DAWOOD_COMPANY_ID } from "../src/common/tenant";

const prisma = new PrismaClient();

describe("Authorization Phase 3 roles", () => {
  const roles = new RolesService(prisma as never);
  const resolver = new PermissionResolverService(prisma as never);

  afterAll(async () => {
    const custom = await prisma.companyRole.findMany({
      where: { companyId: DAWOOD_COMPANY_ID, isSystem: false },
      select: { id: true },
    });
    const ids = custom.map((row) => row.id);
    if (ids.length) {
      await prisma.companyPermission.deleteMany({
        where: { roleId: { in: ids } },
      });
      await prisma.companyMembershipRole.deleteMany({
        where: { roleId: { in: ids } },
      });
      await prisma.companyRole.deleteMany({ where: { id: { in: ids } } });
    }
    await prisma.$disconnect();
  });

  it("lets company admin create a custom role", async () => {
    const admin = await prisma.user.findUniqueOrThrow({
      where: { email: "admin@dawood.local" },
    });
    const access = await resolver.resolve(admin.id, DAWOOD_COMPANY_ID);
    const created = await roles.create(
      {
        id: admin.id,
        email: admin.email,
        fullName: admin.fullName,
        role: access.role,
        clientId: admin.clientId,
        companyId: DAWOOD_COMPANY_ID,
        permissions: access.permissions,
      },
      { name: "Site Supervisor", copyFromCode: "EXECUTION_TEAM_WORKER" },
    );
    expect(created?.isSystem).toBe(false);
    expect(created?.name).toBe("Site Supervisor");
    expect(created?.permissions).toContain("work_items.read");
  });

  it("blocks management from granting a permission they do not hold", async () => {
    const manager = await prisma.user.findUniqueOrThrow({
      where: { email: "management@dawood.local" },
    });
    const access = await resolver.resolve(manager.id, DAWOOD_COMPANY_ID);
    await expect(
      roles.update(
        {
          id: manager.id,
          email: manager.email,
          fullName: manager.fullName,
          role: access.role,
          clientId: manager.clientId,
          companyId: DAWOOD_COMPANY_ID,
          permissions: access.permissions,
        },
        "INTERIOR_DESIGN_ENGINEER",
        { permissions: ["designs.read", "users.read"] },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
