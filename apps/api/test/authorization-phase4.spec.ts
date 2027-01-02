import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { PrismaClient } from "@prisma/client";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { DomainExceptionFilter } from "../src/common/domain-exception.filter";
import { RolesService } from "../src/modules/identity/application/roles.service";
import { DAWOOD_COMPANY_ID } from "../src/common/tenant";

const prisma = new PrismaClient();
const OTHER_COMPANY_ID = "ffffffff-ffff-4fff-8fff-ffffffffffff";
const PROPERTY_A = "33333333-3333-4333-8333-333333333333";
const PROPERTY_B = "44444444-4444-4444-8444-444444444444";
const PASSWORD = "DawoodLocal!2026";

describe("Authorization Phase 4 HTTP", () => {
  let app: INestApplication;
  const roles = new RolesService(prisma as never);

  async function login(email: string) {
    const response = await request(app.getHttpServer())
      .post("/api/v1/auth/login")
      .send({ email, password: PASSWORD })
      .expect(201);
    return response.body as {
      accessToken: string;
      user: { permissions: string[]; companyId: string; isPlatformAdmin?: boolean };
    };
  }

  function auth(token: string) {
    return { Authorization: `Bearer ${token}` };
  }

  beforeAll(async () => {
    await roles.ensureDefaults(DAWOOD_COMPANY_ID);
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api/v1");
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    app.useGlobalFilters(new DomainExceptionFilter());
    await app.init();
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
    await prisma.user.updateMany({
      where: { email: "worker@dawood.local" },
      data: { isPlatformAdmin: false },
    });
    const financeRole = await prisma.companyRole.findFirst({
      where: { companyId: DAWOOD_COMPANY_ID, code: "FINANCE_ACCOUNTANT" },
    });
    if (financeRole) {
      const grant = await prisma.companyPermission.findFirst({
        where: { roleId: financeRole.id, code: "finance.read" },
      });
      if (!grant) {
        await prisma.companyPermission.create({
          data: {
            companyId: DAWOOD_COMPANY_ID,
            roleId: financeRole.id,
            code: "finance.read",
          },
        });
      }
    }
    await app.close();
    await prisma.$disconnect();
  });

  it("allows finance list with finance.read and denies worker", async () => {
    const finance = await login("finance@dawood.local");
    const worker = await login("worker@dawood.local");
    await request(app.getHttpServer())
      .get("/api/v1/finance/transactions")
      .set(auth(finance.accessToken))
      .expect(200);
    await request(app.getHttpServer())
      .get("/api/v1/finance/transactions")
      .set(auth(worker.accessToken))
      .expect(403);
  });

  it("allows quality property lookup and denies the full property list", async () => {
    const quality = await login("quality@dawood.local");
    const lookup = await request(app.getHttpServer())
      .get("/api/v1/properties/lookup")
      .set(auth(quality.accessToken))
      .expect(200);
    expect(Array.isArray(lookup.body)).toBe(true);
    expect(lookup.body[0]).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        name: expect.any(String),
        clientId: expect.any(String),
        clientName: expect.any(String),
      }),
    );
    expect(lookup.body[0]).not.toHaveProperty("address");
    await request(app.getHttpServer())
      .get("/api/v1/properties")
      .set(auth(quality.accessToken))
      .expect(403);
  });

  it("denies users list without users.read and allows company admin", async () => {
    const management = await login("management@dawood.local");
    const admin = await login("admin@dawood.local");
    await request(app.getHttpServer())
      .get("/api/v1/users")
      .set(auth(management.accessToken))
      .expect(403);
    await request(app.getHttpServer())
      .get("/api/v1/users")
      .set(auth(admin.accessToken))
      .expect(200);
  });

  it("returns dashboard money for finance and omits it for worker and design", async () => {
    const finance = await login("finance@dawood.local");
    const worker = await login("worker@dawood.local");
    const design = await login("design@dawood.local");
    const financeDash = await request(app.getHttpServer())
      .get("/api/v1/reports/dashboard")
      .set(auth(finance.accessToken))
      .expect(200);
    const workerDash = await request(app.getHttpServer())
      .get("/api/v1/reports/dashboard")
      .set(auth(worker.accessToken))
      .expect(200);
    const designDash = await request(app.getHttpServer())
      .get("/api/v1/reports/dashboard")
      .set(auth(design.accessToken))
      .expect(200);
    expect(financeDash.body.money?.outstanding.amount).toMatch(/^\d+\.\d{4}$/);
    expect(workerDash.body.money).toBeUndefined();
    expect(designDash.body.money).toBeUndefined();
  });

  it("hides client B property from client A", async () => {
    const clientA = await login("client.a@dawood.local");
    const listed = await request(app.getHttpServer())
      .get("/api/v1/properties")
      .set(auth(clientA.accessToken))
      .expect(200);
    expect(listed.body.some((row: { id: string }) => row.id === PROPERTY_A)).toBe(
      true,
    );
    expect(listed.body.some((row: { id: string }) => row.id === PROPERTY_B)).toBe(
      false,
    );
    await request(app.getHttpServer())
      .get(`/api/v1/properties/${PROPERTY_B}`)
      .set(auth(clientA.accessToken))
      .expect(404);
  });

  it("does not let platform admin skip finance.read", async () => {
    const worker = await prisma.user.findUniqueOrThrow({
      where: { email: "worker@dawood.local" },
    });
    await prisma.user.update({
      where: { id: worker.id },
      data: { isPlatformAdmin: true },
    });
    try {
      const session = await login("worker@dawood.local");
      expect(session.user.isPlatformAdmin).toBe(true);
      expect(session.user.permissions).toContain("platform.companies.read");
      expect(session.user.permissions).not.toContain("finance.read");
      await request(app.getHttpServer())
        .get("/api/v1/finance/transactions")
        .set(auth(session.accessToken))
        .expect(403);
    } finally {
      await prisma.user.update({
        where: { id: worker.id },
        data: { isPlatformAdmin: false },
      });
    }
  });

  it("does not give management platform company permissions", async () => {
    const management = await login("management@dawood.local");
    const admin = await login("admin@dawood.local");
    expect(management.user.permissions).not.toContain("platform.companies.read");
    expect(admin.user.permissions).toContain("platform.companies.read");
    await request(app.getHttpServer())
      .get("/api/v1/companies")
      .set(auth(management.accessToken))
      .expect(404);
  });

  it("denies the next request after finance.read is removed", async () => {
    const session = await login("finance@dawood.local");
    const role = await prisma.companyRole.findFirstOrThrow({
      where: { companyId: DAWOOD_COMPANY_ID, code: "FINANCE_ACCOUNTANT" },
    });
    const grant = await prisma.companyPermission.findFirstOrThrow({
      where: { roleId: role.id, code: "finance.read" },
    });
    await prisma.companyPermission.delete({ where: { id: grant.id } });
    try {
      await request(app.getHttpServer())
        .get("/api/v1/finance/transactions")
        .set(auth(session.accessToken))
        .expect(403);
    } finally {
      await prisma.companyPermission.create({
        data: {
          companyId: DAWOOD_COMPANY_ID,
          roleId: role.id,
          code: "finance.read",
        },
      });
    }
    await request(app.getHttpServer())
      .get("/api/v1/finance/transactions")
      .set(auth(session.accessToken))
      .expect(200);
  });

  it("switches company for a second membership and denies a missing membership", async () => {
    await prisma.company.upsert({
      where: { id: OTHER_COMPANY_ID },
      update: { name: "Phase 4 Co", slug: "phase4-co", isActive: true },
      create: {
        id: OTHER_COMPANY_ID,
        name: "Phase 4 Co",
        slug: "phase4-co",
      },
    });
    await roles.ensureDefaults(OTHER_COMPANY_ID);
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
    await roles.ensureDefaults(OTHER_COMPANY_ID);
    const session = await login("finance@dawood.local");
    const switched = await request(app.getHttpServer())
      .post("/api/v1/auth/switch-company")
      .set(auth(session.accessToken))
      .send({ companyId: OTHER_COMPANY_ID })
      .expect(201);
    expect(switched.body.user.companyId).toBe(OTHER_COMPANY_ID);
    await request(app.getHttpServer())
      .post("/api/v1/auth/switch-company")
      .set(auth(switched.body.accessToken))
      .send({ companyId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" })
      .expect(403);
    await request(app.getHttpServer())
      .post("/api/v1/auth/switch-company")
      .set(auth(switched.body.accessToken))
      .send({ companyId: DAWOOD_COMPANY_ID })
      .expect(201);
  });
});
