import { PrismaClient } from '@prisma/client';
import { ProjectsService } from '../src/modules/projects/projects.service';
import { QualityService } from '../src/modules/quality/quality.service';
import { OutboxService } from '../src/shared/outbox.service';
import { AuditService } from '../src/shared/audit.service';
import { DAWOOD_COMPANY_ID } from '../src/common/tenant';

const prisma = new PrismaClient();

describe('Delivery control', () => {
  const projects = new ProjectsService(
    prisma as never,
    new OutboxService(),
    new AuditService(prisma as never),
  );
  const quality = new QualityService(
    prisma as never,
    new OutboxService(),
    new AuditService(prisma as never),
  );

  const created = {
    customerIds: [] as string[],
    propertyIds: [] as string[],
    designIds: [] as string[],
    quotationIds: [] as string[],
    contractIds: [] as string[],
    projectIds: [] as string[],
    workItemIds: [] as string[],
    qualityIds: [] as string[],
    handoverIds: [] as string[],
  };

  let management: {
    id: string;
    email: string;
    fullName: string;
    role: 'MANAGEMENT';
    clientId: null;
    companyId: string;
  };
  let worker: {
    id: string;
    email: string;
    fullName: string;
    role: 'EXECUTION_TEAM_WORKER';
    clientId: null;
    companyId: string;
  };
  let qualityUser: {
    id: string;
    email: string;
    fullName: string;
    role: 'QUALITY_PROCUREMENT_ENGINEER';
    clientId: null;
    companyId: string;
  };
  let client: {
    id: string;
    email: string;
    fullName: string;
    role: 'CLIENT';
    clientId: string;
    companyId: string;
  };

  beforeAll(async () => {
    const managementUser = await prisma.user.findUniqueOrThrow({
      where: { email: 'management@dawood.local' },
    });
    const workerUser = await prisma.user.findUniqueOrThrow({
      where: { email: 'worker@dawood.local' },
    });
    const qualityRow = await prisma.user.findUniqueOrThrow({
      where: { email: 'quality@dawood.local' },
    });
    const clientUser = await prisma.user.findUniqueOrThrow({
      where: { email: 'client.a@dawood.local' },
    });
    management = {
      id: managementUser.id,
      email: managementUser.email,
      fullName: managementUser.fullName,
      role: 'MANAGEMENT',
      clientId: null,
      companyId: DAWOOD_COMPANY_ID,
    };
    worker = {
      id: workerUser.id,
      email: workerUser.email,
      fullName: workerUser.fullName,
      role: 'EXECUTION_TEAM_WORKER',
      clientId: null,
      companyId: DAWOOD_COMPANY_ID,
    };
    qualityUser = {
      id: qualityRow.id,
      email: qualityRow.email,
      fullName: qualityRow.fullName,
      role: 'QUALITY_PROCUREMENT_ENGINEER',
      clientId: null,
      companyId: DAWOOD_COMPANY_ID,
    };
    client = {
      id: clientUser.id,
      email: clientUser.email,
      fullName: clientUser.fullName,
      role: 'CLIENT',
      clientId: clientUser.clientId ?? '',
      companyId: DAWOOD_COMPANY_ID,
    };
  });

  afterAll(async () => {
    await prisma.maintenanceRecord.deleteMany({
      where: { projectId: { in: created.projectIds } },
    });
    await prisma.warranty.deleteMany({
      where: { projectId: { in: created.projectIds } },
    });
    await prisma.handover.deleteMany({
      where: { id: { in: created.handoverIds } },
    });
    await prisma.correctiveTask.deleteMany({
      where: { workItemId: { in: created.workItemIds } },
    });
    await prisma.defect.deleteMany({
      where: { workItemId: { in: created.workItemIds } },
    });
    await prisma.qualityChecklistItem.deleteMany({
      where: { qualityCheckId: { in: created.qualityIds } },
    });
    await prisma.qualityCheck.deleteMany({
      where: { id: { in: created.qualityIds } },
    });
    await prisma.workItem.deleteMany({
      where: { id: { in: created.workItemIds } },
    });
    await prisma.project.deleteMany({
      where: { id: { in: created.projectIds } },
    });
    await prisma.contractInstallment.deleteMany({
      where: { contractId: { in: created.contractIds } },
    });
    await prisma.contract.deleteMany({
      where: { id: { in: created.contractIds } },
    });
    await prisma.quotation.deleteMany({
      where: { id: { in: created.quotationIds } },
    });
    await prisma.designPackage.deleteMany({
      where: { id: { in: created.designIds } },
    });
    await prisma.property.deleteMany({
      where: { id: { in: created.propertyIds } },
    });
    await prisma.customer.deleteMany({
      where: { id: { in: created.customerIds } },
    });
    await prisma.$disconnect();
  });

  async function seedProject(outstanding: string) {
    const customer = await prisma.customer.create({
      data: {
        companyId: DAWOOD_COMPANY_ID,
        fullName: 'Delivery Test Customer',
        phone: '01000000999',
      },
    });
    created.customerIds.push(customer.id);
    const property = await prisma.property.create({
      data: {
        companyId: DAWOOD_COMPANY_ID,
        customerId: customer.id,
        clientId: customer.id,
        name: 'Delivery Test Property',
        address: 'Cairo',
      },
    });
    created.propertyIds.push(property.id);
    const design = await prisma.designPackage.create({
      data: {
        companyId: DAWOOD_COMPANY_ID,
        propertyId: property.id,
        clientId: customer.id,
        title: 'Delivery Test Design',
        status: 'APPROVED',
        createdById: management.id,
      },
    });
    created.designIds.push(design.id);
    const quotation = await prisma.quotation.create({
      data: {
        companyId: DAWOOD_COMPANY_ID,
        designId: design.id,
        clientId: customer.id,
        status: 'ACCEPTED',
        sellTotal: outstanding,
        internalCost: '0',
        createdById: management.id,
      },
    });
    created.quotationIds.push(quotation.id);
    const contract = await prisma.contract.create({
      data: {
        companyId: DAWOOD_COMPANY_ID,
        quotationId: quotation.id,
        clientId: customer.id,
        status: 'IN_PROGRESS',
        totalAmount: outstanding,
        currentAmount: outstanding,
        createdById: management.id,
      },
    });
    created.contractIds.push(contract.id);
    if (Number(outstanding) > 0) {
      await prisma.contractInstallment.create({
        data: {
          companyId: DAWOOD_COMPANY_ID,
          contractId: contract.id,
          sequence: 1,
          label: 'Balance',
          amount: outstanding,
          paidAmount: '0',
        },
      });
    }
    const project = await prisma.project.create({
      data: {
        companyId: DAWOOD_COMPANY_ID,
        contractId: contract.id,
        clientId: customer.id,
        name: 'Delivery Test Project',
        status: 'OPEN',
      },
    });
    created.projectIds.push(project.id);
    return { customer, contract, project };
  }

  async function addItem(
    projectId: string,
    clientId: string,
    title: string,
    category: 'GENERAL' | 'ELECTRICAL' | 'PLUMBING' | 'CONCEALMENT' | 'FINISHING',
  ) {
    const item = await projects.createWorkItem(management, { projectId, title, category });
    created.workItemIds.push(item.id);
    await projects.assignWorkItem(management, item.id, worker.id);
    return item;
  }

  async function passInspection(workItemId: string) {
    await projects.updateWorkItemStatus(worker, workItemId, 'IN_PROGRESS');
    await projects.updateWorkItemStatus(worker, workItemId, 'PENDING_INSPECTION');
    const check = await quality.create(qualityUser, { workItemId });
    created.qualityIds.push(check.id);
    expect(check.checklistItems.length).toBeGreaterThan(0);
    await quality.decide(qualityUser, check.id, { status: 'PASSED', clientVisible: true });
    await projects.updateWorkItemStatus(management, workItemId, 'COMPLETED');
    return check;
  }

  it('blocks illegal jumps, concealment before inspection, and handover with unpaid balance', async () => {
    const { project } = await seedProject('100.0000');
    const electrical = await addItem(project.id, project.clientId, 'Electrical', 'ELECTRICAL');
    const plumbing = await addItem(project.id, project.clientId, 'Plumbing', 'PLUMBING');
    const concealment = await addItem(project.id, project.clientId, 'Close walls', 'CONCEALMENT');

    await expect(
      projects.updateWorkItemStatus(management, electrical.id, 'COMPLETED'),
    ).rejects.toMatchObject({ code: 'WORK_ITEM_GATE' });

    await expect(
      projects.updateWorkItemStatus(worker, concealment.id, 'IN_PROGRESS'),
    ).rejects.toMatchObject({ code: 'WORK_ITEM_GATE' });

    await passInspection(electrical.id);
    await expect(
      projects.updateWorkItemStatus(worker, concealment.id, 'IN_PROGRESS'),
    ).rejects.toMatchObject({ code: 'WORK_ITEM_GATE' });

    await passInspection(plumbing.id);
    await projects.updateWorkItemStatus(worker, concealment.id, 'IN_PROGRESS');
    await projects.updateWorkItemStatus(worker, concealment.id, 'PENDING_INSPECTION');

    const failed = await quality.create(qualityUser, { workItemId: concealment.id, notes: 'Gap in wall' });
    created.qualityIds.push(failed.id);
    await quality.decide(qualityUser, failed.id, {
      status: 'FAILED',
      notes: 'Gap in wall',
      clientVisible: true,
    });
    const defect = await prisma.defect.findFirst({
      where: { workItemId: concealment.id, status: 'OPEN' },
    });
    const task = await prisma.correctiveTask.findFirst({
      where: { workItemId: concealment.id, status: 'OPEN' },
    });
    expect(defect).toBeTruthy();
    expect(task).toBeTruthy();

    await projects.updateWorkItemStatus(worker, concealment.id, 'IN_PROGRESS');
    await expect(
      projects.updateWorkItemStatus(worker, concealment.id, 'PENDING_INSPECTION'),
    ).rejects.toMatchObject({ code: 'WORK_ITEM_GATE' });

    await projects.completeCorrectiveTask(worker, task!.id);
    await projects.updateWorkItemStatus(worker, concealment.id, 'PENDING_INSPECTION');
    const recheck = await quality.create(qualityUser, { workItemId: concealment.id });
    created.qualityIds.push(recheck.id);
    expect(recheck.isReinspection).toBe(true);
    await quality.decide(qualityUser, recheck.id, { status: 'PASSED', clientVisible: true });
    await projects.updateWorkItemStatus(management, concealment.id, 'COMPLETED');

    await expect(projects.startHandover(management, project.id)).rejects.toMatchObject({
      code: 'HANDOVER_GATE',
    });
  });

  it('creates a warranty at handover and records maintenance', async () => {
    const { customer, project } = await seedProject('0');
    const item = await addItem(project.id, customer.id, 'Paint', 'FINISHING');
    await passInspection(item.id);

    const handover = await projects.startHandover(management, project.id);
    created.handoverIds.push(handover.id);
    await projects.passInternalReview(management, handover.id);
    const clientActor = { ...client, clientId: customer.id };
    await prisma.handover.update({
      where: { id: handover.id },
      data: { clientId: customer.id },
    });
    await projects.clientHandoverDecision(clientActor, handover.id, 'ACCEPTED');
    await projects.markHandedOver(management, handover.id);

    const warranty = await prisma.warranty.findFirst({
      where: { projectId: project.id, status: 'ACTIVE' },
    });
    expect(warranty).toBeTruthy();
    const months =
      (warranty!.endsAt.getFullYear() - warranty!.startsAt.getFullYear()) * 12 +
      (warranty!.endsAt.getMonth() - warranty!.startsAt.getMonth());
    expect(months).toBe(12);

    const maintenance = await projects.createMaintenance(management, warranty!.id, {
      title: 'Check paint',
    });
    const done = await projects.completeMaintenance(management, maintenance.id);
    expect(done.status).toBe('DONE');
  });
});
