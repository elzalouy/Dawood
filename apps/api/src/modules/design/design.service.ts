import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError } from '@dawood/shared-kernel';
import { PrismaService } from '../../prisma/prisma.service';
import { OutboxService } from '../../shared/outbox.service';
import { AuditService } from '../../shared/audit.service';
import { companyIdOf } from '../../common/tenant';

@Injectable()
export class DesignService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
    private readonly audit: AuditService,
  ) {}

  list(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    if (actor.role === 'CLIENT') {
      return this.prisma.designPackage.findMany({
        where: {
          companyId,
          clientId: actor.clientId ?? '',
          status: { in: ['PENDING_CLIENT_APPROVAL', 'APPROVED', 'REJECTED', 'REVISION_REQUESTED'] },
        },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          propertyId: true,
          clientId: true,
          title: true,
          revision: true,
          status: true,
          summary: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    }
    return this.prisma.designPackage.findMany({
      where: { companyId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(actor: AuthUserDto, input: { propertyId: string; title: string; summary?: string }) {
    const companyId = companyIdOf(actor);
    const property = await this.prisma.property.findFirst({
      where: { id: input.propertyId, companyId },
    });
    if (!property) throw new DomainError('PROPERTY_NOT_FOUND', 'Property not found');
    const completed = await this.prisma.siteInspection.findFirst({
      where: { companyId, propertyId: property.id, status: 'COMPLETED' },
    });
    if (!completed) {
      throw new DomainError('DESIGN_GATE', 'Design cannot start until Site Inspection is completed');
    }
    return this.prisma.designPackage.create({
      data: {
        companyId,
        propertyId: property.id,
        clientId: property.clientId,
        title: input.title,
        summary: input.summary,
        createdById: actor.id,
        status: 'DRAFT',
      },
    });
  }

  async update(
    actor: AuthUserDto,
    id: string,
    input: { title?: string; summary?: string },
  ) {
    if (actor.role === 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Clients cannot edit staff records');
    }
    const design = await this.require(actor, id);
    if (design.status !== 'DRAFT' && design.status !== 'REVISION_REQUESTED') {
      throw new DomainError('DESIGN_GATE', 'Only draft or revision designs can be edited');
    }
    return this.prisma.designPackage.update({
      where: { id },
      data: {
        title: input.title ?? design.title,
        summary: input.summary === undefined ? design.summary : input.summary,
      },
    });
  }

  async submitReview(actor: AuthUserDto, id: string) {
    const design = await this.require(actor, id);
    if (design.status !== 'DRAFT' && design.status !== 'REVISION_REQUESTED') {
      throw new DomainError('DESIGN_GATE', 'Only draft or revision designs can be submitted for review');
    }
    return this.prisma.designPackage.update({
      where: { id },
      data: { status: 'SUBMITTED_FOR_REVIEW' },
    });
  }

  async submitClient(actor: AuthUserDto, id: string) {
    const design = await this.require(actor, id);
    if (design.status !== 'SUBMITTED_FOR_REVIEW') {
      throw new DomainError('DESIGN_GATE', 'Client approval needs internal review first');
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.designPackage.update({
        where: { id },
        data: { status: 'PENDING_CLIENT_APPROVAL' },
      });
      await this.outbox.enqueue(tx, {
        eventType: 'design.submitted_for_client_approval',
        aggregateType: 'DesignPackage',
        aggregateId: id,
        companyId: companyIdOf(actor),
        payload: { designId: id, clientId: design.clientId },
      });
      await this.audit.record(tx, {
        actorId: actor.id,
        companyId: companyIdOf(actor),
        action: 'DESIGN_SUBMITTED_FOR_CLIENT',
        resource: 'design',
        resourceId: id,
      });
      return updated;
    });
  }

  async clientDecision(
    actor: AuthUserDto,
    id: string,
    decision: 'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED',
  ) {
    if (actor.role !== 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Only the Client role can record Client Approval');
    }
    const design = await this.require(actor, id);
    if (design.clientId !== actor.clientId) {
      throw new DomainError('NOT_FOUND', 'Design not found');
    }
    if (design.status !== 'PENDING_CLIENT_APPROVAL') {
      throw new DomainError('DESIGN_GATE', 'Design is not waiting for Client Approval');
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.designPackage.update({
        where: { id },
        data: {
          status: decision,
          revision: decision === 'REVISION_REQUESTED' ? design.revision + 1 : design.revision,
        },
      });
      if (decision === 'APPROVED') {
        await this.outbox.enqueue(tx, {
          eventType: 'design.approved',
          aggregateType: 'DesignPackage',
          aggregateId: id,
          companyId: companyIdOf(actor),
          payload: { designId: id, clientId: design.clientId },
        });
      }
      await this.audit.record(tx, {
        actorId: actor.id,
        companyId: companyIdOf(actor),
        action: `DESIGN_${decision}`,
        resource: 'design',
        resourceId: id,
      });
      return {
        id: updated.id,
        title: updated.title,
        status: updated.status,
        revision: updated.revision,
        summary: updated.summary,
      };
    });
  }

  private async require(actor: AuthUserDto, id: string) {
    const design = await this.prisma.designPackage.findFirst({
      where: { id, companyId: companyIdOf(actor) },
    });
    if (!design) throw new DomainError('DESIGN_NOT_FOUND', 'Design not found');
    return design;
  }
}
