import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError } from '@dawood/shared-kernel';
import { PrismaService } from '../../prisma/prisma.service';
import { OutboxService } from '../../shared/outbox.service';
import { companyIdOf } from '../../common/tenant';

@Injectable()
export class SiteInspectionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
  ) {}

  list(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    if (actor.role === 'CLIENT') {
      return this.prisma.siteInspection.findMany({
        where: { clientId: actor.clientId ?? '', companyId },
        orderBy: { createdAt: 'desc' },
      });
    }
    return this.prisma.siteInspection.findMany({
      where: { companyId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(
    actor: AuthUserDto,
    input: { propertyId: string; scheduledAt?: string; notes?: string },
  ) {
    const companyId = companyIdOf(actor);
    const property = await this.prisma.property.findFirst({
      where: { id: input.propertyId, companyId },
    });
    if (!property) throw new DomainError('PROPERTY_NOT_FOUND', 'Site inspection needs a property');
    return this.prisma.siteInspection.create({
      data: {
        companyId,
        propertyId: property.id,
        clientId: property.clientId,
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
        notes: input.notes,
        createdById: actor.id,
        status: 'SCHEDULED',
      },
    });
  }

  async update(
    actor: AuthUserDto,
    id: string,
    input: { measurements?: string; notes?: string },
  ) {
    if (actor.role === 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Clients cannot edit staff records');
    }
    const inspection = await this.require(actor, id);
    if (inspection.status === 'CANCELLED') {
      throw new DomainError('INSPECTION_GATE', 'Cancelled inspections cannot be edited');
    }
    if (inspection.status === 'COMPLETED') {
      throw new DomainError('INSPECTION_GATE', 'Completed inspections cannot be edited. History must stay unchanged.');
    }
    return this.prisma.siteInspection.update({
      where: { id },
      data: {
        measurements: input.measurements === undefined ? inspection.measurements : input.measurements,
        notes: input.notes === undefined ? inspection.notes : input.notes,
      },
    });
  }

  async complete(
    actor: AuthUserDto,
    id: string,
    input: { measurements?: string; notes?: string },
  ) {
    const inspection = await this.require(actor, id);
    if (inspection.status === 'COMPLETED') {
      throw new DomainError('INSPECTION_GATE', 'Inspection is already completed');
    }
    if (inspection.status === 'CANCELLED') {
      throw new DomainError('INSPECTION_GATE', 'Cancelled inspections cannot be completed');
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.siteInspection.update({
        where: { id },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          measurements: input.measurements ?? inspection.measurements,
          notes: input.notes ?? inspection.notes,
        },
      });
      await this.outbox.enqueue(tx, {
        eventType: 'site_inspection.completed',
        aggregateType: 'SiteInspection',
        aggregateId: id,
        companyId: companyIdOf(actor),
        payload: { inspectionId: id, propertyId: inspection.propertyId, actorId: actor.id },
      });
      return updated;
    });
  }

  async cancel(actor: AuthUserDto, id: string, reason: string) {
    const inspection = await this.require(actor, id);
    if (inspection.status === 'COMPLETED') {
      throw new DomainError('INSPECTION_GATE', 'Completed inspections cannot be cancelled');
    }
    if (inspection.status === 'CANCELLED') {
      throw new DomainError('INSPECTION_GATE', 'Inspection is already cancelled');
    }
    if (!reason.trim()) {
      throw new DomainError('REASON_REQUIRED', 'Cancelled inspections need a reason');
    }
    return this.prisma.siteInspection.update({
      where: { id },
      data: { status: 'CANCELLED', skipReason: reason.trim() },
    });
  }

  private async require(actor: AuthUserDto, id: string) {
    const inspection = await this.prisma.siteInspection.findFirst({
      where: { id, companyId: companyIdOf(actor) },
    });
    if (!inspection) throw new DomainError('INSPECTION_NOT_FOUND', 'Inspection not found');
    return inspection;
  }
}
