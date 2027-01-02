import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError } from '@dawood/shared-kernel';
import { Prisma, WorkItemCategory, WorkItemStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { OutboxService } from '../../shared/outbox.service';
import { AuditService } from '../../shared/audit.service';
import { companyIdOf } from '../../common/tenant';
import { canMoveWorkItem, WORKER_WORK_ITEM_MOVES } from '../../common/work-item-machine';

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
    private readonly audit: AuditService,
  ) {}

  list(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    if (actor.role === 'CLIENT') {
      return this.prisma.project.findMany({
        where: { companyId, clientId: actor.clientId ?? '' },
        select: { id: true, name: true, status: true, clientId: true },
      });
    }
    if (actor.role === 'EXECUTION_TEAM_WORKER') {
      return this.prisma.project.findMany({
        where: {
          companyId,
          OR: [
            { workItems: { some: { assignedTo: actor.id } } },
            { assignments: { some: { worker: { userId: actor.id } } } },
          ],
        },
      });
    }
    return this.prisma.project.findMany({
      where: { companyId },
      orderBy: { createdAt: 'desc' },
    });
  }

  lookup(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    if (actor.role === 'CLIENT') {
      return this.prisma.project.findMany({
        where: { companyId, clientId: actor.clientId ?? '' },
        select: { id: true, name: true, status: true },
      });
    }
    if (actor.role === 'EXECUTION_TEAM_WORKER') {
      return this.prisma.project.findMany({
        where: {
          companyId,
          OR: [
            { workItems: { some: { assignedTo: actor.id } } },
            { assignments: { some: { worker: { userId: actor.id } } } },
          ],
        },
        select: { id: true, name: true, status: true },
      });
    }
    return this.prisma.project.findMany({
      where: { companyId },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, status: true },
    });
  }

  lookupWorkItems(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    if (actor.role === 'EXECUTION_TEAM_WORKER') {
      return this.prisma.workItem.findMany({
        where: { companyId, assignedTo: actor.id },
        select: { id: true, title: true, status: true, projectId: true },
      });
    }
    if (actor.role === 'CLIENT') {
      return this.prisma.workItem.findMany({
        where: { companyId, clientId: actor.clientId ?? '' },
        select: { id: true, title: true, status: true, projectId: true },
      });
    }
    return this.prisma.workItem.findMany({
      where: { companyId },
      orderBy: { title: 'asc' },
      select: { id: true, title: true, status: true, projectId: true },
    });
  }

  async get(actor: AuthUserDto, id: string) {
    const project = await this.prisma.project.findFirst({
      where: { id, companyId: companyIdOf(actor) },
    });
    if (!project) throw new DomainError('PROJECT_NOT_FOUND', 'Project not found');
    if (actor.role === 'CLIENT' && project.clientId !== actor.clientId) {
      throw new DomainError('NOT_FOUND', 'Project not found');
    }
    if (actor.role === 'EXECUTION_TEAM_WORKER') {
      const allowed = await this.workerCanSeeProject(actor.id, project.id);
      if (!allowed) throw new DomainError('NOT_FOUND', 'Project not found');
    }
    return project;
  }

  async create(actor: AuthUserDto, contractId: string, name: string) {
    const companyId = companyIdOf(actor);
    const contract = await this.prisma.contract.findFirst({
      where: { id: contractId, companyId },
    });
    if (!contract) throw new DomainError('CONTRACT_NOT_FOUND', 'Contract not found');
    if (contract.status !== 'READY_FOR_EXECUTION') {
      throw new DomainError('PROJECT_GATE', 'Project cannot open unless Contract is READY_FOR_EXECUTION');
    }
    const approved = await this.prisma.designPackage.findFirst({
      where: { companyId, clientId: contract.clientId, status: 'APPROVED' },
    });
    if (!approved) {
      throw new DomainError('PROJECT_GATE', 'Design must already be APPROVED before Project open');
    }
    return this.prisma.$transaction(async (tx) => {
      const project = await tx.project.create({
        data: { companyId, contractId: contract.id, clientId: contract.clientId, name, status: 'OPEN' },
      });
      await tx.contract.update({ where: { id: contract.id }, data: { status: 'IN_PROGRESS' } });
      return project;
    });
  }

  listWorkItems(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    if (actor.role === 'EXECUTION_TEAM_WORKER') {
      return this.prisma.workItem.findMany({ where: { companyId, assignedTo: actor.id } });
    }
    if (actor.role === 'CLIENT') {
      return this.prisma.workItem.findMany({
        where: { companyId, clientId: actor.clientId ?? '' },
        select: { id: true, projectId: true, title: true, status: true },
      });
    }
    return this.prisma.workItem.findMany({
      where: { companyId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async update(actor: AuthUserDto, id: string, input: { name?: string }) {
    if (actor.role === 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Clients cannot edit staff records');
    }
    const project = await this.get(actor, id);
    return this.prisma.project.update({
      where: { id: project.id },
      data: { name: input.name ?? project.name },
    });
  }

  async createWorkItem(
    actor: AuthUserDto,
    input: { projectId: string; title: string; category?: WorkItemCategory },
  ) {
    const companyId = companyIdOf(actor);
    const project = await this.prisma.project.findFirst({
      where: { id: input.projectId, companyId },
    });
    if (!project) throw new DomainError('PROJECT_NOT_FOUND', 'Project not found');
    return this.prisma.workItem.create({
      data: {
        companyId,
        projectId: project.id,
        clientId: project.clientId,
        title: input.title,
        category: input.category ?? 'GENERAL',
        status: 'NOT_STARTED',
      },
    });
  }

  async updateWorkItem(actor: AuthUserDto, id: string, input: { title?: string }) {
    if (actor.role === 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Clients cannot edit staff records');
    }
    const item = await this.requireWorkItem(actor, id);
    return this.prisma.workItem.update({
      where: { id: item.id },
      data: { title: input.title ?? item.title },
    });
  }

  async assignWorkItem(actor: AuthUserDto, id: string, userId: string) {
    const item = await this.requireWorkItem(actor, id);
    const user = await this.prisma.user.findFirst({
      where: { id: userId, companyId: companyIdOf(actor) },
    });
    if (!user || user.role !== 'EXECUTION_TEAM_WORKER') {
      throw new DomainError('ASSIGN_GATE', 'Work items can be assigned only to Execution Team / Worker');
    }
    return this.prisma.workItem.update({
      where: { id: item.id },
      data: { assignedTo: user.id, status: item.status === 'NOT_STARTED' ? 'READY' : item.status },
    });
  }

  async updateWorkItemStatus(actor: AuthUserDto, id: string, status: WorkItemStatus) {
    const item = await this.requireWorkItem(actor, id);
    if (actor.role === 'EXECUTION_TEAM_WORKER') {
      if (item.assignedTo !== actor.id) {
        throw new DomainError('FORBIDDEN', 'Workers can update only assigned work items');
      }
      const allowed = WORKER_WORK_ITEM_MOVES[item.status] ?? [];
      if (!allowed.includes(status)) {
        throw new DomainError('WORK_ITEM_GATE', `Worker cannot move ${item.status} to ${status}`);
      }
    } else if (actor.role === 'MANAGEMENT' || actor.role === 'SUPER_ADMIN') {
      if (!canMoveWorkItem(item.status, status)) {
        throw new DomainError('WORK_ITEM_GATE', `Cannot move ${item.status} to ${status}`);
      }
      if (status === 'APPROVED' || status === 'REJECTED' || status === 'REWORK_REQUIRED') {
        throw new DomainError('WORK_ITEM_GATE', 'Quality decide is required for inspection results');
      }
      if (status === 'COMPLETED') {
        const passed = await this.prisma.qualityCheck.findFirst({
          where: { companyId: companyIdOf(actor), workItemId: item.id, status: 'PASSED' },
        });
        if (!passed || item.status !== 'APPROVED') {
          throw new DomainError('WORK_ITEM_GATE', 'Work item COMPLETED needs Quality PASSED and APPROVED');
        }
      }
    } else {
      throw new DomainError('FORBIDDEN', 'Role cannot update this work item');
    }
    if (status === 'IN_PROGRESS') {
      await this.assertConcealmentReady(actor, item);
    }
    if (status === 'PENDING_INSPECTION') {
      const openTasks = await this.prisma.correctiveTask.findFirst({
        where: { companyId: companyIdOf(actor), workItemId: item.id, status: 'OPEN' },
      });
      if (openTasks) {
        throw new DomainError('WORK_ITEM_GATE', 'Finish open corrective tasks before inspection');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.workItem.update({ where: { id }, data: { status } });
      if (status === 'PENDING_INSPECTION') {
        await this.outbox.enqueue(tx, {
          eventType: 'work_item.pending_inspection',
          aggregateType: 'WorkItem',
          aggregateId: id,
          companyId: companyIdOf(actor),
          payload: { workItemId: id, projectId: item.projectId },
        });
      }
      return updated;
    });
  }

  async createDailyReport(
    actor: AuthUserDto,
    input: { projectId: string; workItemId?: string; reportDate: string; summary: string; progressNote?: string },
  ) {
    const companyId = companyIdOf(actor);
    const project = await this.prisma.project.findFirst({
      where: { id: input.projectId, companyId },
    });
    if (!project) throw new DomainError('PROJECT_NOT_FOUND', 'Project not found');
    if (actor.role === 'EXECUTION_TEAM_WORKER') {
      const allowed = await this.workerCanSeeProject(actor.id, project.id);
      if (!allowed) throw new DomainError('FORBIDDEN', 'Workers can report only on assigned projects');
    }
    if (!input.summary.trim()) {
      throw new DomainError('REPORT_GATE', 'Daily report summary is required');
    }
    return this.prisma.dailyReport.create({
      data: {
        companyId,
        projectId: project.id,
        clientId: project.clientId,
        authorId: actor.id,
        workItemId: input.workItemId,
        reportDate: new Date(input.reportDate),
        summary: input.summary,
        progressNote: input.progressNote,
      },
    });
  }

  async updateDailyReport(
    actor: AuthUserDto,
    id: string,
    input: { summary?: string; progressNote?: string },
  ) {
    if (actor.role === 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Clients cannot edit staff records');
    }
    const report = await this.prisma.dailyReport.findFirst({
      where: { id, companyId: companyIdOf(actor) },
    });
    if (!report) throw new DomainError('NOT_FOUND', 'Record not found');
    if (actor.role === 'EXECUTION_TEAM_WORKER' && report.authorId !== actor.id) {
      throw new DomainError('FORBIDDEN', 'Workers can report only on assigned projects');
    }
    const summary = input.summary ?? report.summary;
    if (!summary.trim()) {
      throw new DomainError('REPORT_GATE', 'Daily report summary is required');
    }
    return this.prisma.dailyReport.update({
      where: { id },
      data: {
        summary,
        progressNote: input.progressNote === undefined ? report.progressNote : input.progressNote,
      },
    });
  }

  listDailyReports(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    if (actor.role === 'CLIENT') {
      return this.prisma.dailyReport.findMany({
        where: { companyId, clientId: actor.clientId ?? '' },
        select: { id: true, projectId: true, reportDate: true, summary: true, createdAt: true },
        orderBy: { reportDate: 'desc' },
      });
    }
    if (actor.role === 'EXECUTION_TEAM_WORKER') {
      return this.prisma.dailyReport.findMany({
        where: { companyId, authorId: actor.id },
        orderBy: { reportDate: 'desc' },
      });
    }
    return this.prisma.dailyReport.findMany({
      where: { companyId },
      orderBy: { reportDate: 'desc' },
    });
  }

  listHandovers(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    return this.prisma.handover.findMany({
      where: actor.role === 'CLIENT' ? { companyId, clientId: actor.clientId ?? '' } : { companyId },
    });
  }

  async updateHandover(actor: AuthUserDto, id: string, input: { notes?: string }) {
    if (actor.role === 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Clients cannot edit staff records');
    }
    const handover = await this.requireHandover(actor, id);
    return this.prisma.handover.update({
      where: { id },
      data: { notes: input.notes === undefined ? handover.notes : input.notes },
    });
  }

  async startHandover(actor: AuthUserDto, projectId: string) {
    const companyId = companyIdOf(actor);
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, companyId },
      include: { workItems: true },
    });
    if (!project) throw new DomainError('PROJECT_NOT_FOUND', 'Project not found');
    if (project.workItems.length === 0 || project.workItems.some((item) => item.status !== 'COMPLETED')) {
      throw new DomainError('HANDOVER_GATE', 'Internal review needs required work items COMPLETED');
    }
    const openQuality = await this.prisma.qualityCheck.findFirst({
      where: {
        companyId,
        workItemId: { in: project.workItems.map((item) => item.id) },
        status: { in: ['FAILED', 'REQUIRES_REWORK', 'PENDING'] },
      },
    });
    if (openQuality) {
      throw new DomainError('HANDOVER_GATE', 'Open FAILED or REQUIRES_REWORK quality blocks Final Handover');
    }
    await this.assertHandoverPaymentClear(actor, project.contractId, project.workItems.map((item) => item.id));
    const existing = await this.prisma.handover.findFirst({ where: { companyId, projectId } });
    if (existing) throw new DomainError('HANDOVER_GATE', 'Handover already started');
    return this.prisma.handover.create({
      data: { companyId, projectId: project.id, clientId: project.clientId, status: 'PENDING_INTERNAL_REVIEW' },
    });
  }

  async passInternalReview(actor: AuthUserDto, id: string) {
    const handover = await this.requireHandover(actor, id);
    if (handover.status !== 'PENDING_INTERNAL_REVIEW') {
      throw new DomainError('HANDOVER_GATE', 'Handover is not waiting for internal review');
    }
    const updated = await this.prisma.handover.update({
      where: { id },
      data: { status: 'PENDING_CLIENT_ACCEPTANCE' },
    });
    await this.audit.record(this.prisma, {
      actorId: actor.id,
      companyId: companyIdOf(actor),
      action: 'HANDOVER_INTERNAL_PASS',
      resource: 'handover',
      resourceId: id,
    });
    return updated;
  }

  async clientHandoverDecision(actor: AuthUserDto, id: string, decision: 'ACCEPTED' | 'REJECTED') {
    if (actor.role !== 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Only the Client can accept or reject handover');
    }
    const handover = await this.requireHandover(actor, id);
    if (handover.clientId !== actor.clientId) throw new DomainError('NOT_FOUND', 'Handover not found');
    if (handover.status !== 'PENDING_CLIENT_ACCEPTANCE') {
      throw new DomainError('HANDOVER_GATE', 'Handover is not waiting for Client acceptance');
    }
    return this.prisma.handover.update({ where: { id }, data: { status: decision } });
  }

  async markHandedOver(actor: AuthUserDto, id: string) {
    const handover = await this.requireHandover(actor, id);
    if (handover.status !== 'ACCEPTED') {
      throw new DomainError('HANDOVER_GATE', 'HANDED_OVER needs ACCEPTED');
    }
    const projectRow = await this.prisma.project.findFirst({
      where: { id: handover.projectId, companyId: companyIdOf(actor) },
      include: { workItems: true },
    });
    if (!projectRow) throw new DomainError('PROJECT_NOT_FOUND', 'Project not found');
    await this.assertHandoverPaymentClear(
      actor,
      projectRow.contractId,
      projectRow.workItems.map((item) => item.id),
    );
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.handover.update({ where: { id }, data: { status: 'HANDED_OVER' } });
      const project = await tx.project.update({
        where: { id: handover.projectId },
        data: { status: 'HANDED_OVER' },
      });
      await tx.contract.update({
        where: { id: project.contractId },
        data: { status: 'HANDED_OVER' },
      });
      const startsAt = new Date();
      const endsAt = new Date(startsAt);
      endsAt.setMonth(endsAt.getMonth() + 12);
      await tx.warranty.create({
        data: {
          companyId: companyIdOf(actor),
          projectId: project.id,
          clientId: handover.clientId,
          handoverId: handover.id,
          startsAt,
          endsAt,
          status: 'ACTIVE',
          notes: 'Created at handover',
        },
      });
      await this.outbox.enqueue(tx, {
        eventType: 'handover.handed_over',
        aggregateType: 'Handover',
        aggregateId: id,
        companyId: companyIdOf(actor),
        payload: { handoverId: id, projectId: handover.projectId },
      });
      await this.audit.record(tx, {
        actorId: actor.id,
        companyId: companyIdOf(actor),
        action: 'HANDED_OVER',
        resource: 'handover',
        resourceId: id,
      });
      return updated;
    });
  }

  private async workerCanSeeProject(userId: string, projectId: string) {
    const item = await this.prisma.workItem.findFirst({ where: { projectId, assignedTo: userId } });
    if (item) return true;
    const assignment = await this.prisma.workerAssignment.findFirst({
      where: { projectId, worker: { userId } },
    });
    return Boolean(assignment);
  }

  private async requireWorkItem(actor: AuthUserDto, id: string) {
    const item = await this.prisma.workItem.findFirst({
      where: { id, companyId: companyIdOf(actor) },
    });
    if (!item) throw new DomainError('WORK_ITEM_NOT_FOUND', 'Work item not found');
    return item;
  }

  async listDefects(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    return this.prisma.defect.findMany({
      where: actor.role === 'CLIENT' ? { companyId, clientId: actor.clientId ?? '' } : { companyId },
      include: { correctiveTasks: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async listCorrectiveTasks(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    if (actor.role === 'EXECUTION_TEAM_WORKER') {
      return this.prisma.correctiveTask.findMany({
        where: { companyId, workItem: { assignedTo: actor.id } },
        orderBy: { createdAt: 'desc' },
      });
    }
    return this.prisma.correctiveTask.findMany({
      where: actor.role === 'CLIENT' ? { companyId, workItem: { clientId: actor.clientId ?? '' } } : { companyId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async completeCorrectiveTask(actor: AuthUserDto, id: string) {
    const task = await this.prisma.correctiveTask.findFirst({
      where: { id, companyId: companyIdOf(actor) },
      include: { workItem: true },
    });
    if (!task) throw new DomainError('NOT_FOUND', 'Corrective task not found');
    if (actor.role === 'EXECUTION_TEAM_WORKER' && task.workItem.assignedTo !== actor.id) {
      throw new DomainError('FORBIDDEN', 'Workers can update only assigned work items');
    }
    if (actor.role !== 'EXECUTION_TEAM_WORKER' && actor.role !== 'MANAGEMENT' && actor.role !== 'SUPER_ADMIN') {
      throw new DomainError('FORBIDDEN', 'Role cannot update this work item');
    }
    if (task.status !== 'OPEN') {
      throw new DomainError('WORK_ITEM_GATE', 'Corrective task is already done');
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.correctiveTask.update({
        where: { id },
        data: { status: 'DONE', completedAt: new Date() },
      });
      const open = await tx.correctiveTask.count({
        where: { defectId: task.defectId, status: 'OPEN' },
      });
      if (open === 0) {
        await tx.defect.update({ where: { id: task.defectId }, data: { status: 'CORRECTED' } });
      }
      return updated;
    });
  }

  async listWarranties(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    return this.prisma.warranty.findMany({
      where: actor.role === 'CLIENT' ? { companyId, clientId: actor.clientId ?? '' } : { companyId },
      include: { maintenanceRecords: { orderBy: { createdAt: 'desc' } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createMaintenance(
    actor: AuthUserDto,
    warrantyId: string,
    input: { title: string; notes?: string },
  ) {
    if (actor.role === 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Clients cannot edit staff records');
    }
    const warranty = await this.prisma.warranty.findFirst({
      where: { id: warrantyId, companyId: companyIdOf(actor) },
    });
    if (!warranty) throw new DomainError('NOT_FOUND', 'Warranty not found');
    if (!input.title.trim()) throw new DomainError('WORK_ITEM_GATE', 'Maintenance title is required');
    return this.prisma.maintenanceRecord.create({
      data: {
        companyId: companyIdOf(actor),
        warrantyId: warranty.id,
        projectId: warranty.projectId,
        clientId: warranty.clientId,
        title: input.title.trim(),
        notes: input.notes,
        recordedById: actor.id,
        status: 'OPEN',
      },
    });
  }

  async completeMaintenance(actor: AuthUserDto, id: string) {
    if (actor.role === 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Clients cannot edit staff records');
    }
    const row = await this.prisma.maintenanceRecord.findFirst({
      where: { id, companyId: companyIdOf(actor) },
    });
    if (!row) throw new DomainError('NOT_FOUND', 'Maintenance record not found');
    if (row.status !== 'OPEN') {
      throw new DomainError('WORK_ITEM_GATE', 'Maintenance record is already done');
    }
    return this.prisma.maintenanceRecord.update({
      where: { id },
      data: { status: 'DONE' },
    });
  }

  private async assertConcealmentReady(
    actor: AuthUserDto,
    item: { projectId: string; category: WorkItemCategory },
  ) {
    if (item.category !== 'CONCEALMENT') return;
    const companyId = companyIdOf(actor);
    const needed: WorkItemCategory[] = ['ELECTRICAL', 'PLUMBING'];
    for (const category of needed) {
      const inspected = await this.prisma.workItem.findFirst({
        where: {
          companyId,
          projectId: item.projectId,
          category,
          qualityChecks: { some: { status: 'PASSED' } },
        },
      });
      if (!inspected) {
        throw new DomainError(
          'WORK_ITEM_GATE',
          'Concealment work needs a passed electrical and plumbing inspection',
        );
      }
    }
  }

  private async assertHandoverPaymentClear(actor: AuthUserDto, contractId: string, workItemIds: string[]) {
    const companyId = companyIdOf(actor);
    const openDefect = await this.prisma.defect.findFirst({
      where: { companyId, workItemId: { in: workItemIds }, status: { in: ['OPEN', 'CORRECTED'] } },
    });
    if (openDefect) {
      throw new DomainError('HANDOVER_GATE', 'Open defects block final handover');
    }
    const contract = await this.prisma.contract.findFirst({
      where: { id: contractId, companyId },
      include: { installments: true },
    });
    if (!contract) throw new DomainError('CONTRACT_NOT_FOUND', 'Contract not found');
    const paid = contract.installments.reduce(
      (sum, item) => sum.add(item.paidAmount),
      new Prisma.Decimal(0),
    );
    if (contract.currentAmount.sub(paid).gt(0)) {
      throw new DomainError('HANDOVER_GATE', 'Handover needs a cleared outstanding balance');
    }
  }

  private async requireHandover(actor: AuthUserDto, id: string) {
    const row = await this.prisma.handover.findFirst({
      where: { id, companyId: companyIdOf(actor) },
    });
    if (!row) throw new DomainError('HANDOVER_NOT_FOUND', 'Handover not found');
    return row;
  }
}
