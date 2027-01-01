import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError } from '@dawood/shared-kernel';
import { PrismaService } from '../../prisma/prisma.service';
import { OutboxService } from '../../shared/outbox.service';
import { AuditService } from '../../shared/audit.service';

@Injectable()
export class QualityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
    private readonly audit: AuditService,
  ) {}

  async create(actor: AuthUserDto, input: { workItemId: string; notes?: string }) {
    const workItem = await this.prisma.workItem.findUnique({ where: { id: input.workItemId } });
    if (!workItem) throw new DomainError('WORK_ITEM_NOT_FOUND', 'Work item not found');
    if (workItem.status !== 'PENDING_INSPECTION' && workItem.status !== 'REWORK_REQUIRED') {
      throw new DomainError('QUALITY_GATE', 'Quality check needs work waiting for inspection or rework');
    }
    const openFailed = await this.prisma.qualityCheck.findFirst({
      where: { workItemId: workItem.id, status: { in: ['FAILED', 'REQUIRES_REWORK'] } },
    });
    if (openFailed && workItem.status !== 'REWORK_REQUIRED' && workItem.status !== 'PENDING_INSPECTION') {
      throw new DomainError('QUALITY_GATE', 'Create a new check after rework. Do not edit a failed check.');
    }
    return this.prisma.qualityCheck.create({
      data: {
        workItemId: workItem.id,
        clientId: workItem.clientId,
        notes: input.notes,
        createdById: actor.id,
        status: 'PENDING',
      },
    });
  }

  async update(actor: AuthUserDto, id: string, input: { notes?: string }) {
    if (actor.role !== 'QUALITY_PROCUREMENT_ENGINEER' && actor.role !== 'SUPER_ADMIN') {
      throw new DomainError('FORBIDDEN', 'Only Quality & Procurement Engineer runs Quality Control');
    }
    const check = await this.prisma.qualityCheck.findUnique({ where: { id } });
    if (!check) throw new DomainError('QUALITY_NOT_FOUND', 'Quality check not found');
    if (check.status !== 'PENDING') {
      throw new DomainError('QUALITY_GATE', 'A finished check cannot be edited. Create a new check after rework.');
    }
    return this.prisma.qualityCheck.update({
      where: { id },
      data: { notes: input.notes === undefined ? check.notes : input.notes },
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
    const check = await this.prisma.qualityCheck.findUnique({ where: { id } });
    if (!check) throw new DomainError('QUALITY_NOT_FOUND', 'Quality check not found');
    if (check.status !== 'PENDING') {
      throw new DomainError('QUALITY_GATE', 'A finished check cannot be edited. Create a new check after rework.');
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
        await this.outbox.enqueue(tx, {
          eventType: 'quality.passed',
          aggregateType: 'QualityCheck',
          aggregateId: id,
          payload: { qualityCheckId: id, workItemId: check.workItemId },
        });
      } else {
        await tx.workItem.update({
          where: { id: check.workItemId },
          data: { status: input.status === 'FAILED' ? 'REJECTED' : 'REWORK_REQUIRED' },
        });
        await this.outbox.enqueue(tx, {
          eventType: 'quality.failed',
          aggregateType: 'QualityCheck',
          aggregateId: id,
          payload: { qualityCheckId: id, workItemId: check.workItemId, status: input.status },
        });
      }
      await this.audit.record(tx, {
        actorId: actor.id,
        action: `QUALITY_${input.status}`,
        resource: 'quality_check',
        resourceId: id,
      });
      return updated;
    });
  }
}
