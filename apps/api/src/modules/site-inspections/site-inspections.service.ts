import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError } from '@dawood/shared-kernel';
import { PrismaService } from '../../prisma/prisma.service';
import { OutboxService } from '../../shared/outbox.service';

@Injectable()
export class SiteInspectionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
  ) {}

  list(actor: AuthUserDto) {
    if (actor.role === 'CLIENT') {
      return this.prisma.siteInspection.findMany({
        where: { clientId: actor.clientId ?? '' },
        orderBy: { createdAt: 'desc' },
      });
    }
    return this.prisma.siteInspection.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async create(
    actor: AuthUserDto,
    input: { propertyId: string; scheduledAt?: string; notes?: string },
  ) {
    const property = await this.prisma.property.findUnique({ where: { id: input.propertyId } });
    if (!property) throw new DomainError('PROPERTY_NOT_FOUND', 'Site inspection needs a property');
    return this.prisma.siteInspection.create({
      data: {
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
    const inspection = await this.prisma.siteInspection.findUnique({ where: { id } });
    if (!inspection) throw new DomainError('INSPECTION_NOT_FOUND', 'Inspection not found');
    if (inspection.status === 'CANCELLED') {
      throw new DomainError('INSPECTION_GATE', 'Cancelled inspections cannot be edited');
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
    const inspection = await this.prisma.siteInspection.findUnique({ where: { id } });
    if (!inspection) throw new DomainError('INSPECTION_NOT_FOUND', 'Inspection not found');
    if (inspection.status === 'COMPLETED') {
      throw new DomainError('INSPECTION_GATE', 'Inspection is already completed');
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
        payload: { inspectionId: id, propertyId: inspection.propertyId, actorId: actor.id },
      });
      return updated;
    });
  }
}
