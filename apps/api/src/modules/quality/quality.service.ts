import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError } from '@dawood/shared-kernel';
import { PrismaService } from '../../prisma/prisma.service';
import { OutboxService } from '../../shared/outbox.service';
import { AuditService } from '../../shared/audit.service';
import { companyIdOf } from '../../common/tenant';
import { CHECKLIST_BY_CATEGORY } from '../../common/work-item-machine';

@Injectable()
export class QualityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
    private readonly audit: AuditService,
  ) {}

  async list(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    if (actor.role === 'CLIENT') {
      return this.prisma.qualityCheck.findMany({
        where: { companyId, clientId: actor.clientId ?? '', clientVisible: true },
        select: { id: true, workItemId: true, status: true, createdAt: true, isReinspection: true },
      });
    }
    return this.prisma.qualityCheck.findMany({
      where: { companyId },
      include: { checklistItems: { orderBy: { sequence: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(actor: AuthUserDto, input: { workItemId: string; notes?: string }) {
    const companyId = companyIdOf(actor);
    const workItem = await this.prisma.workItem.findFirst({
      where: { id: input.workItemId, companyId },
    });
    if (!workItem) throw new DomainError('WORK_ITEM_NOT_FOUND', 'Work item not found');
    if (workItem.status !== 'PENDING_INSPECTION') {
      throw new DomainError('QUALITY_GATE', 'Quality check needs work waiting for inspection');
    }
    const openTask = await this.prisma.correctiveTask.findFirst({
      where: { companyId, workItemId: workItem.id, status: 'OPEN' },
    });
    if (openTask) {
      throw new DomainError('QUALITY_GATE', 'Finish open corrective tasks before a new check');
    }
    const previous = await this.prisma.qualityCheck.findFirst({
      where: { companyId, workItemId: workItem.id, status: { in: ['FAILED', 'REQUIRES_REWORK'] } },
      orderBy: { createdAt: 'desc' },
    });
    const labels = CHECKLIST_BY_CATEGORY[workItem.category];
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.qualityCheck.create({
        data: {
          companyId,
          workItemId: workItem.id,
          clientId: workItem.clientId,
          notes: input.notes,
          createdById: actor.id,
          status: 'PENDING',
          isReinspection: Boolean(previous),
          previousCheckId: previous?.id,
        },
      });
      await tx.qualityChecklistItem.createMany({
        data: labels.map((label, index) => ({
          companyId,
          qualityCheckId: created.id,
          sequence: index + 1,
          label,
        })),
      });
      return tx.qualityCheck.findUniqueOrThrow({
        where: { id: created.id },
        include: { checklistItems: { orderBy: { sequence: 'asc' } } },
      });
    });
  }

  async update(actor: AuthUserDto, id: string, input: { notes?: string }) {
    if (actor.role !== 'QUALITY_PROCUREMENT_ENGINEER' && actor.role !== 'SUPER_ADMIN') {
      throw new DomainError('FORBIDDEN', 'Only Quality & Procurement Engineer runs Quality Control');
    }
    const check = await this.require(actor, id);
    if (check.status !== 'PENDING') {
      throw new DomainError('QUALITY_GATE', 'A finished check cannot be edited. Create a new check after rework.');
    }
    return this.prisma.qualityCheck.update({
      where: { id },
      data: { notes: input.notes === undefined ? check.notes : input.notes },
    });
  }

  async updateChecklist(
    actor: AuthUserDto,
    id: string,
    items: Array<{ id: string; passed: boolean; notes?: string }>,
  ) {
    if (actor.role !== 'QUALITY_PROCUREMENT_ENGINEER' && actor.role !== 'SUPER_ADMIN') {
      throw new DomainError('FORBIDDEN', 'Only Quality & Procurement Engineer runs Quality Control');
    }
    const check = await this.require(actor, id);
    if (check.status !== 'PENDING') {
      throw new DomainError('QUALITY_GATE', 'A finished check cannot be edited. Create a new check after rework.');
    }
    await this.prisma.$transaction(async (tx) => {
      for (const item of items) {
        const row = await tx.qualityChecklistItem.findFirst({
          where: { id: item.id, qualityCheckId: check.id, companyId: companyIdOf(actor) },
        });
        if (!row) throw new DomainError('QUALITY_NOT_FOUND', 'Checklist item not found');
        await tx.qualityChecklistItem.update({
          where: { id: item.id },
          data: { passed: item.passed, notes: item.notes ?? row.notes },
        });
      }
    });
    return this.prisma.qualityCheck.findUniqueOrThrow({
      where: { id },
      include: { checklistItems: { orderBy: { sequence: 'asc' } } },
    });
  }

  async decide(
    actor: AuthUserDto,
    id: string,
    input: { status: 'PASSED' | 'FAILED' | 'REQUIRES_REWORK'; clientVisible?: boolean; notes?: string },
  ) {
    if (actor.role !== 'QUALITY_PROCUREMENT_ENGINEER' && actor.role !== 'SUPER_ADMIN') {
      throw new DomainError('FORBIDDEN', 'Only Quality & Procurement Engineer runs Quality Control');
    }
    const check = await this.require(actor, id);
    if (check.status !== 'PENDING') {
      throw new DomainError('QUALITY_GATE', 'A finished check cannot be edited. Create a new check after rework.');
    }
    const workItem = await this.prisma.workItem.findFirst({
      where: { id: check.workItemId, companyId: companyIdOf(actor) },
    });
    if (!workItem) throw new DomainError('WORK_ITEM_NOT_FOUND', 'Work item not found');
    let checklist = await this.prisma.qualityChecklistItem.findMany({
      where: { qualityCheckId: check.id },
      orderBy: { sequence: 'asc' },
    });
    if (checklist.length === 0) {
      const labels = CHECKLIST_BY_CATEGORY[workItem.category];
      await this.prisma.qualityChecklistItem.createMany({
        data: labels.map((label, index) => ({
          companyId: companyIdOf(actor),
          qualityCheckId: check.id,
          sequence: index + 1,
          label,
        })),
      });
      checklist = await this.prisma.qualityChecklistItem.findMany({
        where: { qualityCheckId: check.id },
        orderBy: { sequence: 'asc' },
      });
    }
    const checklistStarted = checklist.some((item) => item.passed !== null);
    if (input.status === 'PASSED' && checklistStarted && checklist.some((item) => item.passed !== true)) {
      throw new DomainError('QUALITY_GATE', 'Pass needs every checklist item marked passed');
    }
    if (input.status === 'PASSED' && !checklistStarted && checklist.length > 0) {
      await this.prisma.qualityChecklistItem.updateMany({
        where: { qualityCheckId: check.id },
        data: { passed: true },
      });
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.qualityCheck.update({
        where: { id },
        data: {
          status: input.status,
          clientVisible: input.clientVisible ?? false,
          notes: input.notes ?? check.notes,
        },
      });
      if (input.status === 'PASSED') {
        await tx.workItem.update({ where: { id: check.workItemId }, data: { status: 'APPROVED' } });
        await tx.defect.updateMany({
          where: { workItemId: check.workItemId, status: { in: ['OPEN', 'CORRECTED'] } },
          data: { status: 'CLOSED' },
        });
        await this.outbox.enqueue(tx, {
          eventType: 'quality.passed',
          aggregateType: 'QualityCheck',
          aggregateId: id,
          companyId: companyIdOf(actor),
          payload: { qualityCheckId: id, workItemId: check.workItemId },
        });
      } else {
        await tx.workItem.update({
          where: { id: check.workItemId },
          data: { status: input.status === 'FAILED' ? 'REJECTED' : 'REWORK_REQUIRED' },
        });
        const defect = await tx.defect.create({
          data: {
            companyId: companyIdOf(actor),
            workItemId: check.workItemId,
            qualityCheckId: check.id,
            clientId: check.clientId,
            description: input.notes ?? check.notes ?? 'Quality check failed',
            status: 'OPEN',
          },
        });
        await tx.correctiveTask.create({
          data: {
            companyId: companyIdOf(actor),
            defectId: defect.id,
            workItemId: check.workItemId,
            title: `Correct: ${workItem.title}`,
            status: 'OPEN',
          },
        });
        await this.outbox.enqueue(tx, {
          eventType: 'quality.failed',
          aggregateType: 'QualityCheck',
          aggregateId: id,
          companyId: companyIdOf(actor),
          payload: { qualityCheckId: id, workItemId: check.workItemId, status: input.status },
        });
      }
      await this.audit.record(tx, {
        actorId: actor.id,
        companyId: companyIdOf(actor),
        action: `QUALITY_${input.status}`,
        resource: 'quality_check',
        resourceId: id,
      });
      return updated;
    });
  }

  private async require(actor: AuthUserDto, id: string) {
    const check = await this.prisma.qualityCheck.findFirst({
      where: { id, companyId: companyIdOf(actor) },
    });
    if (!check) throw new DomainError('QUALITY_NOT_FOUND', 'Quality check not found');
    return check;
  }
}
