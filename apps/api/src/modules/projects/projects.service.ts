import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError } from '@dawood/shared-kernel';
import { WorkItemStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { OutboxService } from '../../shared/outbox.service';
import { AuditService } from '../../shared/audit.service';

const WORKER_MOVES: Record<string, WorkItemStatus[]> = {
  READY: ['IN_PROGRESS'],
  IN_PROGRESS: ['PENDING_INSPECTION'],
  REWORK_REQUIRED: ['IN_PROGRESS'],
  REJECTED: ['IN_PROGRESS'],
};

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
    private readonly audit: AuditService,
  ) {}

  list(actor: AuthUserDto) {
    if (actor.role === 'CLIENT') {
      return this.prisma.project.findMany({
        where: { clientId: actor.clientId ?? '' },
        select: { id: true, name: true, status: true, clientId: true },
      });
    }
    if (actor.role === 'EXECUTION_TEAM_WORKER') {
      return this.prisma.project.findMany({
        where: {
          OR: [
            { workItems: { some: { assignedTo: actor.id } } },
            { assignments: { some: { worker: { userId: actor.id } } } },
          ],
        },
      });
    }
    return this.prisma.project.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async get(actor: AuthUserDto, id: string) {
    const project = await this.prisma.project.findUnique({ where: { id } });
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

  async create(contractId: string, name: string) {
    const contract = await this.prisma.contract.findUnique({ where: { id: contractId } });
    if (!contract) throw new DomainError('CONTRACT_NOT_FOUND', 'Contract not found');
    if (contract.status !== 'READY_FOR_EXECUTION') {
      throw new DomainError('PROJECT_GATE', 'Project cannot open unless Contract is READY_FOR_EXECUTION');
    }
    const approved = await this.prisma.designPackage.findFirst({
      where: { clientId: contract.clientId, status: 'APPROVED' },
    });
    if (!approved) {
      throw new DomainError('PROJECT_GATE', 'Design must already be APPROVED before Project open');
    }
    return this.prisma.$transaction(async (tx) => {
      const project = await tx.project.create({
        data: { contractId: contract.id, clientId: contract.clientId, name, status: 'OPEN' },
      });
      await tx.contract.update({ where: { id: contract.id }, data: { status: 'IN_PROGRESS' } });
      return project;
    });
  }

  listWorkItems(actor: AuthUserDto) {
    if (actor.role === 'EXECUTION_TEAM_WORKER') {
      return this.prisma.workItem.findMany({ where: { assignedTo: actor.id } });
    }
    if (actor.role === 'CLIENT') {
      return this.prisma.workItem.findMany({
        where: { clientId: actor.clientId ?? '' },
        select: { id: true, projectId: true, title: true, status: true },
      });
    }
    return this.prisma.workItem.findMany({ orderBy: { createdAt: 'desc' } });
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

  async createWorkItem(input: { projectId: string; title: string }) {
    const project = await this.prisma.project.findUnique({ where: { id: input.projectId } });
    if (!project) throw new DomainError('PROJECT_NOT_FOUND', 'Project not found');
    return this.prisma.workItem.create({
      data: {
        projectId: project.id,
        clientId: project.clientId,
        title: input.title,
        status: 'NOT_STARTED',
      },
    });
  }

  async updateWorkItem(actor: AuthUserDto, id: string, input: { title?: string }) {
    if (actor.role === 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Clients cannot edit staff records');
    }
    const item = await this.requireWorkItem(id);
    return this.prisma.workItem.update({
      where: { id: item.id },
      data: { title: input.title ?? item.title },
    });
  }

  async assignWorkItem(id: string, userId: string) {
    const item = await this.requireWorkItem(id);
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.role !== 'EXECUTION_TEAM_WORKER') {
      throw new DomainError('ASSIGN_GATE', 'Work items can be assigned only to Execution Team / Worker');
    }
    return this.prisma.workItem.update({
      where: { id: item.id },
      data: { assignedTo: user.id, status: item.status === 'NOT_STARTED' ? 'READY' : item.status },
    });
  }

  async updateWorkItemStatus(actor: AuthUserDto, id: string, status: WorkItemStatus) {
    const item = await this.requireWorkItem(id);
    if (actor.role === 'EXECUTION_TEAM_WORKER') {
      if (item.assignedTo !== actor.id) {
        throw new DomainError('FORBIDDEN', 'Workers can update only assigned work items');
      }
      const allowed = WORKER_MOVES[item.status] ?? [];
      if (!allowed.includes(status)) {
        throw new DomainError('WORK_ITEM_GATE', `Worker cannot move ${item.status} to ${status}`);
      }
    } else if (actor.role === 'MANAGEMENT' || actor.role === 'SUPER_ADMIN') {
      if (status === 'COMPLETED') {
        const passed = await this.prisma.qualityCheck.findFirst({
          where: { workItemId: item.id, status: 'PASSED' },
        });
        if (!passed || item.status !== 'APPROVED') {
          throw new DomainError('WORK_ITEM_GATE', 'Work item COMPLETED needs Quality PASSED and APPROVED');
        }
      }
      if (status === 'APPROVED') {
        throw new DomainError('WORK_ITEM_GATE', 'Work item APPROVED needs Quality status PASSED');
      }
    } else {
      throw new DomainError('FORBIDDEN', 'Role cannot update this work item');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.workItem.update({ where: { id }, data: { status } });
      if (status === 'PENDING_INSPECTION') {
        await this.outbox.enqueue(tx, {
          eventType: 'work_item.pending_inspection',
          aggregateType: 'WorkItem',
          aggregateId: id,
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
    const project = await this.prisma.project.findUnique({ where: { id: input.projectId } });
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
    const report = await this.prisma.dailyReport.findUnique({ where: { id } });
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
    if (actor.role === 'CLIENT') {
      return this.prisma.dailyReport.findMany({
        where: { clientId: actor.clientId ?? '' },
        select: { id: true, projectId: true, reportDate: true, summary: true, createdAt: true },
        orderBy: { reportDate: 'desc' },
      });
    }
    if (actor.role === 'EXECUTION_TEAM_WORKER') {
      return this.prisma.dailyReport.findMany({
        where: { authorId: actor.id },
        orderBy: { reportDate: 'desc' },
      });
    }
    return this.prisma.dailyReport.findMany({ orderBy: { reportDate: 'desc' } });
  }

  listHandovers(actor: AuthUserDto) {
    return this.prisma.handover.findMany({
      where: actor.role === 'CLIENT' ? { clientId: actor.clientId ?? '' } : undefined,
    });
  }

  async updateHandover(actor: AuthUserDto, id: string, input: { notes?: string }) {
    if (actor.role === 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Clients cannot edit staff records');
    }
    const handover = await this.requireHandover(id);
    return this.prisma.handover.update({
      where: { id },
      data: { notes: input.notes === undefined ? handover.notes : input.notes },
    });
  }

  async startHandover(projectId: string) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      include: { workItems: true },
    });
    if (!project) throw new DomainError('PROJECT_NOT_FOUND', 'Project not found');
    if (project.workItems.length === 0 || project.workItems.some((item) => item.status !== 'COMPLETED')) {
      throw new DomainError('HANDOVER_GATE', 'Internal review needs required work items COMPLETED');
    }
    const openQuality = await this.prisma.qualityCheck.findFirst({
      where: {
        workItemId: { in: project.workItems.map((item) => item.id) },
        status: { in: ['FAILED', 'REQUIRES_REWORK', 'PENDING'] },
      },
    });
    if (openQuality) {
      throw new DomainError('HANDOVER_GATE', 'Open FAILED or REQUIRES_REWORK quality blocks Final Handover');
    }
    const existing = await this.prisma.handover.findFirst({ where: { projectId } });
    if (existing) throw new DomainError('HANDOVER_GATE', 'Handover already started');
    return this.prisma.handover.create({
      data: { projectId: project.id, clientId: project.clientId, status: 'PENDING_INTERNAL_REVIEW' },
    });
  }

  async passInternalReview(actor: AuthUserDto, id: string) {
    const handover = await this.requireHandover(id);
    if (handover.status !== 'PENDING_INTERNAL_REVIEW') {
      throw new DomainError('HANDOVER_GATE', 'Handover is not waiting for internal review');
    }
    const updated = await this.prisma.handover.update({
      where: { id },
      data: { status: 'PENDING_CLIENT_ACCEPTANCE' },
    });
    await this.audit.record(this.prisma, {
      actorId: actor.id,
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
    const handover = await this.requireHandover(id);
    if (handover.clientId !== actor.clientId) throw new DomainError('NOT_FOUND', 'Handover not found');
    if (handover.status !== 'PENDING_CLIENT_ACCEPTANCE') {
      throw new DomainError('HANDOVER_GATE', 'Handover is not waiting for Client acceptance');
    }
    return this.prisma.handover.update({ where: { id }, data: { status: decision } });
  }

  async markHandedOver(actor: AuthUserDto, id: string) {
    const handover = await this.requireHandover(id);
    if (handover.status !== 'ACCEPTED') {
      throw new DomainError('HANDOVER_GATE', 'HANDED_OVER needs ACCEPTED');
    }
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
      await this.outbox.enqueue(tx, {
        eventType: 'handover.handed_over',
        aggregateType: 'Handover',
        aggregateId: id,
        payload: { handoverId: id, projectId: handover.projectId },
      });
      await this.audit.record(tx, {
        actorId: actor.id,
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

  private async requireWorkItem(id: string) {
    const item = await this.prisma.workItem.findUnique({ where: { id } });
    if (!item) throw new DomainError('WORK_ITEM_NOT_FOUND', 'Work item not found');
    return item;
  }

  private async requireHandover(id: string) {
    const row = await this.prisma.handover.findUnique({ where: { id } });
    if (!row) throw new DomainError('HANDOVER_NOT_FOUND', 'Handover not found');
    return row;
  }
}
