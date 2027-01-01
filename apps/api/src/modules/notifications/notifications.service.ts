import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError } from '@dawood/shared-kernel';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { companyIdOf } from '../../common/tenant';

type OutboxRow = {
  id: string;
  companyId: string | null;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  payload: Prisma.JsonValue;
};

const ROLE_TARGETS: Record<string, Role[]> = {
  'lead.converted': ['MANAGEMENT'],
  'site_inspection.completed': ['INTERIOR_DESIGN_ENGINEER', 'MANAGEMENT'],
  'design.submitted_for_client_approval': ['CLIENT'],
  'design.approved': ['MANAGEMENT', 'INTERIOR_DESIGN_ENGINEER'],
  'contract.signed': ['MANAGEMENT', 'FINANCE_ACCOUNTANT'],
  'contract.ready_for_execution': ['MANAGEMENT'],
  'change_order.approved': ['MANAGEMENT', 'FINANCE_ACCOUNTANT'],
  'work_item.pending_inspection': ['QUALITY_PROCUREMENT_ENGINEER'],
  'quality.passed': ['MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER'],
  'quality.failed': ['MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER', 'EXECUTION_TEAM_WORKER'],
  'handover.handed_over': ['CLIENT', 'MANAGEMENT'],
};

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  list(actor: AuthUserDto) {
    return this.prisma.notification.findMany({
      where: { userId: actor.id, companyId: companyIdOf(actor) },
      orderBy: { createdAt: 'desc' },
    });
  }

  async markRead(actor: AuthUserDto, id: string) {
    const row = await this.prisma.notification.findFirst({
      where: { id, userId: actor.id, companyId: companyIdOf(actor) },
    });
    if (!row) throw new DomainError('NOT_FOUND', 'Notification not found');
    if (row.readAt) return row;
    return this.prisma.notification.update({
      where: { id },
      data: { readAt: new Date() },
    });
  }

  async handleOutbox(event: OutboxRow) {
    if (!event.companyId) return;
    const payload = (event.payload ?? {}) as Record<string, unknown>;
    const clientId = await this.resolveClientId(event, payload);
    const roles = ROLE_TARGETS[event.eventType] ?? ['MANAGEMENT'];
    const users = await this.prisma.user.findMany({
      where: { companyId: event.companyId, isActive: true, role: { in: roles } },
    });
    const recipients = users.filter((user) => {
      if (user.role !== 'CLIENT') return true;
      return Boolean(clientId) && user.clientId === clientId;
    });
    if (event.eventType === 'quality.failed' || event.eventType === 'work_item.pending_inspection') {
      const workItemId = typeof payload.workItemId === 'string' ? payload.workItemId : null;
      if (workItemId) {
        const item = await this.prisma.workItem.findFirst({
          where: { id: workItemId, companyId: event.companyId },
        });
        if (item?.assignedTo) {
          const worker = await this.prisma.user.findFirst({
            where: { id: item.assignedTo, companyId: event.companyId, isActive: true },
          });
          if (worker && !recipients.some((row) => row.id === worker.id)) recipients.push(worker);
        }
      }
    }
    const title = this.titleFor(event.eventType);
    const body = this.bodyFor(event.eventType);
    for (const user of recipients) {
      await this.prisma.notification.upsert({
        where: { outboxEventId_userId: { outboxEventId: event.id, userId: user.id } },
        update: {},
        create: {
          companyId: event.companyId,
          userId: user.id,
          clientId: user.clientId,
          outboxEventId: event.id,
          eventType: event.eventType,
          title,
          body,
        },
      });
    }
  }

  private async resolveClientId(event: OutboxRow, payload: Record<string, unknown>) {
    if (typeof payload.clientId === 'string') return payload.clientId;
    const companyId = event.companyId!;
    if (typeof payload.workItemId === 'string') {
      const item = await this.prisma.workItem.findFirst({
        where: { id: payload.workItemId, companyId },
      });
      return item?.clientId ?? null;
    }
    if (typeof payload.contractId === 'string') {
      const contract = await this.prisma.contract.findFirst({
        where: { id: payload.contractId, companyId },
      });
      return contract?.clientId ?? null;
    }
    if (typeof payload.projectId === 'string') {
      const project = await this.prisma.project.findFirst({
        where: { id: payload.projectId, companyId },
      });
      return project?.clientId ?? null;
    }
    if (typeof payload.designId === 'string') {
      const design = await this.prisma.designPackage.findFirst({
        where: { id: payload.designId, companyId },
      });
      return design?.clientId ?? null;
    }
    return null;
  }

  private titleFor(eventType: string) {
    return eventType.replace(/[._]/g, ' ');
  }

  private bodyFor(eventType: string) {
    return `Update: ${eventType}`;
  }
}
