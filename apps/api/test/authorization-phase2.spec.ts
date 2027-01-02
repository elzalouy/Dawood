import { PrismaClient } from "@prisma/client";
import { PermissionResolverService } from "../src/modules/identity/application/permission-resolver.service";
import { RolesService } from "../src/modules/identity/application/roles.service";
import { PropertiesService } from "../src/modules/properties/properties.service";
import { DAWOOD_COMPANY_ID } from "../src/common/tenant";

const prisma = new PrismaClient();

describe("Authorization Phase 2", () => {
  const resolver = new PermissionResolverService(prisma as never);
  const roles = new RolesService(prisma as never);
  const properties = new PropertiesService(prisma as never);

  beforeAll(async () => {
    await roles.ensureDefaults(DAWOOD_COMPANY_ID);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("gives Quality lookup access and not full property read", async () => {
    const quality = await prisma.user.findUniqueOrThrow({
      where: { email: "quality@dawood.local" },
    });
    const access = await resolver.resolve(quality.id, DAWOOD_COMPANY_ID);
    expect(access.permissions).toContain("properties.lookup");
    expect(access.permissions).not.toContain("properties.read");
    expect(access.permissions).toContain("daily_reports.read");
    const rows = await properties.lookup({
      id: quality.id,
      email: quality.email,
      fullName: quality.fullName,
      role: "QUALITY_PROCUREMENT_ENGINEER",
      clientId: null,
      companyId: DAWOOD_COMPANY_ID,
      isPlatformAdmin: false,
      permissions: access.permissions,
      memberships: access.memberships,
    });
    expect(rows[0]).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        name: expect.any(String),
        clientId: expect.any(String),
        clientName: expect.any(String),
      }),
    );
    expect(rows[0]).not.toHaveProperty("address");
  });

  it("does not give Worker workforce list access", async () => {
    const worker = await prisma.user.findUniqueOrThrow({
      where: { email: "worker@dawood.local" },
    });
    const access = await resolver.resolve(worker.id, DAWOOD_COMPANY_ID);
    expect(access.permissions).not.toContain("workforce.read");
    expect(access.permissions).not.toContain(
      "dashboard.financial_metrics.read",
    );
  });

  it("lets Finance read finance and not approve it", async () => {
    const finance = await prisma.user.findUniqueOrThrow({
      where: { email: "finance@dawood.local" },
    });
    const access = await resolver.resolve(finance.id, DAWOOD_COMPANY_ID);
    expect(access.permissions).toContain("finance.read");
    expect(access.permissions).not.toContain("finance.approve");
    expect(access.permissions).toContain("properties.lookup");
    expect(access.permissions).not.toContain("properties.read");
  });
});
