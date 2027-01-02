import { PrismaClient } from "@prisma/client";
import { randomUUID } from "crypto";
import { existsSync, unlinkSync } from "fs";
import { join } from "path";
import { DocumentsService } from "../src/modules/documents/documents.service";
import { NotificationsService } from "../src/modules/notifications/notifications.service";
import { ReportingService } from "../src/modules/reporting/reporting.service";
import { PermissionResolverService } from "../src/modules/identity/application/permission-resolver.service";
import { DAWOOD_COMPANY_ID } from "../src/common/tenant";

const prisma = new PrismaClient();
const PROPERTY_A = "33333333-3333-4333-8333-333333333333";
const PROPERTY_B = "44444444-4444-4444-8444-444444444444";
const CLIENT_A = "11111111-1111-4111-8111-111111111111";
const CLIENT_B = "22222222-2222-4222-8222-222222222222";

function file(name: string) {
  const buffer = Buffer.from(`phase5 ${name}`);
  return {
    originalname: name,
    mimetype: "text/plain",
    size: buffer.length,
    buffer,
  } as Express.Multer.File;
}

describe("Documents, notifications, and dashboards", () => {
  const documents = new DocumentsService(prisma as never);
  const notifications = new NotificationsService(prisma as never);
  const reporting = new ReportingService(
    prisma as never,
    new PermissionResolverService(prisma as never),
  );
  const createdDocIds: string[] = [];
  const createdStorageKeys: string[] = [];
  const createdOutboxIds: string[] = [];

  let management: {
    id: string;
    email: string;
    fullName: string;
    role: "MANAGEMENT";
    clientId: null;
    companyId: string;
  };
  let clientA: {
    id: string;
    email: string;
    fullName: string;
    role: "CLIENT";
    clientId: string;
    companyId: string;
  };
  let clientB: {
    id: string;
    email: string;
    fullName: string;
    role: "CLIENT";
    clientId: string;
    companyId: string;
  };

  beforeAll(async () => {
    const managementUser = await prisma.user.findUniqueOrThrow({
      where: { email: "management@dawood.local" },
    });
    const clientAUser = await prisma.user.findUniqueOrThrow({
      where: { email: "client.a@dawood.local" },
    });
    const clientBUser = await prisma.user.findUniqueOrThrow({
      where: { email: "client.b@dawood.local" },
    });
    management = {
      id: managementUser.id,
      email: managementUser.email,
      fullName: managementUser.fullName,
      role: "MANAGEMENT",
      clientId: null,
      companyId: DAWOOD_COMPANY_ID,
    };
    clientA = {
      id: clientAUser.id,
      email: clientAUser.email,
      fullName: clientAUser.fullName,
      role: "CLIENT",
      clientId: CLIENT_A,
      companyId: DAWOOD_COMPANY_ID,
    };
    clientB = {
      id: clientBUser.id,
      email: clientBUser.email,
      fullName: clientBUser.fullName,
      role: "CLIENT",
      clientId: CLIENT_B,
      companyId: DAWOOD_COMPANY_ID,
    };
  });

  afterAll(async () => {
    if (createdDocIds.length) {
      const rows = await prisma.document.findMany({
        where: { id: { in: createdDocIds } },
      });
      for (const row of rows) createdStorageKeys.push(row.storageKey);
      await prisma.document.deleteMany({
        where: { id: { in: createdDocIds } },
      });
    }
    for (const key of createdStorageKeys) {
      const path = join(process.cwd(), "../../storage/uploads", key);
      if (existsSync(path)) unlinkSync(path);
    }
    if (createdOutboxIds.length) {
      await prisma.notification.deleteMany({
        where: { outboxEventId: { in: createdOutboxIds } },
      });
      await prisma.outboxEvent.deleteMany({
        where: { id: { in: createdOutboxIds } },
      });
    }
    await prisma.$disconnect();
  });

  it("rejects a fake owner id and ignores a mismatched client id from the form", async () => {
    await expect(
      documents.upload(management, file("missing.txt"), {
        ownerType: "property",
        ownerId: randomUUID(),
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await expect(
      documents.upload(management, file("mismatch.txt"), {
        ownerType: "property",
        ownerId: PROPERTY_A,
        clientId: CLIENT_B,
      }),
    ).rejects.toMatchObject({ code: "DOCUMENT_GATE" });
  });

  it("hides internal files from clients and other customers", async () => {
    const internal = await documents.upload(management, file("internal.txt"), {
      ownerType: "property",
      ownerId: PROPERTY_A,
    });
    createdDocIds.push(internal.id);
    expect(internal.visibility).toBe("INTERNAL");
    expect(internal.clientId).toBe(CLIENT_A);
    expect(internal).not.toHaveProperty("storageKey");

    const shared = await documents.upload(management, file("shared.txt"), {
      ownerType: "property",
      ownerId: PROPERTY_A,
      visibility: "CLIENT",
    });
    createdDocIds.push(shared.id);

    const other = await documents.upload(management, file("other.txt"), {
      ownerType: "property",
      ownerId: PROPERTY_B,
      visibility: "CLIENT",
    });
    createdDocIds.push(other.id);

    const clientAList = await documents.list(clientA);
    expect(clientAList.some((row) => row.id === internal.id)).toBe(false);
    expect(clientAList.some((row) => row.id === shared.id)).toBe(true);
    expect(clientAList.some((row) => row.id === other.id)).toBe(false);
    expect(clientAList.every((row) => !("storageKey" in row))).toBe(true);

    await expect(
      documents.download(clientA, internal.id),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(documents.download(clientB, shared.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    const downloaded = await documents.download(clientA, shared.id);
    expect(downloaded.doc.id).toBe(shared.id);
  });

  it("writes one in-app notification per outbox event and user", async () => {
    const event = await prisma.outboxEvent.create({
      data: {
        companyId: DAWOOD_COMPANY_ID,
        eventType: "design.submitted_for_client_approval",
        aggregateType: "design",
        aggregateId: randomUUID(),
        payload: { clientId: CLIENT_A },
      },
    });
    createdOutboxIds.push(event.id);

    await notifications.handleOutbox(event);
    await notifications.handleOutbox(event);

    const rows = await prisma.notification.findMany({
      where: { outboxEventId: event.id },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].userId).toBe(clientA.id);

    const listed = await notifications.list(clientA);
    expect(listed.some((row) => row.outboxEventId === event.id)).toBe(true);
    const listedB = await notifications.list(clientB);
    expect(listedB.some((row) => row.outboxEventId === event.id)).toBe(false);

    const read = await notifications.markRead(clientA, rows[0].id);
    expect(read.readAt).toBeTruthy();
  });

  it("returns role dashboard money as 4-place strings and delay counts", async () => {
    const staff = await reporting.dashboard(management);
    expect(staff.money?.outstanding.amount).toMatch(/^\d+\.\d{4}$/);
    expect(staff.money?.collected.amount).toMatch(/^\d+\.\d{4}$/);
    expect(staff.money?.supplierPayments.amount).toMatch(/^\d+\.\d{4}$/);
    expect(staff.money?.expenses.amount).toMatch(/^\d+\.\d{4}$/);
    expect(typeof staff.delays.delayedWorkItems).toBe("number");
    expect(typeof staff.delays.overdueInstallments).toBe("number");
    expect(typeof staff.delays.openProjects).toBe("number");

    const client = await reporting.dashboard(clientA);
    expect(client.scope).toBe("client");
    expect(client.money?.outstanding.amount).toMatch(/^\d+\.\d{4}$/);
    expect(typeof client.delays.openProjects).toBe("number");

    const workerUser = await prisma.user.findUniqueOrThrow({
      where: { email: "worker@dawood.local" },
    });
    const worker = await reporting.dashboard({
      id: workerUser.id,
      email: workerUser.email,
      fullName: workerUser.fullName,
      role: "EXECUTION_TEAM_WORKER",
      clientId: null,
      companyId: DAWOOD_COMPANY_ID,
      isPlatformAdmin: false,
      permissions: [],
      memberships: [],
    });
    expect(worker.money).toBeUndefined();
    expect(worker.counts.assignedWork).toBeGreaterThanOrEqual(0);

    const financeUser = await prisma.user.findUniqueOrThrow({
      where: { email: "finance@dawood.local" },
    });
    const finance = await reporting.dashboard({
      id: financeUser.id,
      email: financeUser.email,
      fullName: financeUser.fullName,
      role: "FINANCE_ACCOUNTANT",
      clientId: null,
      companyId: DAWOOD_COMPANY_ID,
      isPlatformAdmin: false,
      permissions: [],
      memberships: [],
    });
    expect(finance.money?.outstanding.amount).toMatch(/^\d+\.\d{4}$/);

    const designUser = await prisma.user.findUniqueOrThrow({
      where: { email: "design@dawood.local" },
    });
    const design = await reporting.dashboard({
      id: designUser.id,
      email: designUser.email,
      fullName: designUser.fullName,
      role: "INTERIOR_DESIGN_ENGINEER",
      clientId: null,
      companyId: DAWOOD_COMPANY_ID,
      isPlatformAdmin: false,
      permissions: [],
      memberships: [],
    });
    expect(design.money).toBeUndefined();
  });
});
