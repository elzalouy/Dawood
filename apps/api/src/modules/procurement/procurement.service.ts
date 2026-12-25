import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError, Money } from '@dawood/shared-kernel';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ProcurementService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.purchaseRecord.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async create(actor: AuthUserDto, input: { totalAmount: string; supplierId?: string; projectId?: string }) {
    const money = Money.from(input.totalAmount, 'EGP');
    let clientId: string | undefined;
    if (input.projectId) {
      const project = await this.prisma.project.findUnique({ where: { id: input.projectId } });
      if (!project) throw new DomainError('PROJECT_NOT_FOUND', 'Project not found');
      clientId = project.clientId;
    }
    return this.prisma.purchaseRecord.create({
      data: {
        totalAmount: new Prisma.Decimal(money.amount),
        supplierId: input.supplierId,
        projectId: input.projectId,
        clientId,
        createdById: actor.id,
        status: 'DRAFT',
      },
    });
  }

  async submit(id: string) {
    const row = await this.require(id);
    if (row.status !== 'DRAFT') throw new DomainError('PROCUREMENT_GATE', 'Only draft records can be submitted');
    return this.prisma.purchaseRecord.update({ where: { id }, data: { status: 'PENDING_APPROVAL' } });
  }

  async approve(actor: AuthUserDto, id: string) {
    const row = await this.require(id);
    if (row.createdById === actor.id) {
      throw new DomainError('SEGREGATION_OF_DUTIES', 'Creator cannot approve own transaction');
    }
    if (row.status !== 'PENDING_APPROVAL') {
      throw new DomainError('PROCUREMENT_GATE', 'Record is not pending approval');
    }
    return this.prisma.purchaseRecord.update({
      where: { id },
      data: { status: 'APPROVED', approvedById: actor.id },
    });
  }

  async pay(actor: AuthUserDto, id: string) {
    const row = await this.require(id);
    if (row.createdById === actor.id) {
      throw new DomainError('SEGREGATION_OF_DUTIES', 'Creator cannot pay own transaction');
    }
    if (row.status !== 'APPROVED') {
      throw new DomainError('PROCUREMENT_GATE', 'Payment needs an approved record');
    }
    return this.prisma.purchaseRecord.update({
      where: { id },
      data: { paidById: actor.id, status: 'ORDERED' },
    });
  }

  async receive(id: string) {
    const row = await this.require(id);
    if (row.status !== 'ORDERED' && row.status !== 'PARTIALLY_RECEIVED') {
      throw new DomainError('PROCUREMENT_GATE', 'Receive needs ORDERED status');
    }
    return this.prisma.purchaseRecord.update({
      where: { id },
      data: { status: 'RECEIVED' },
    });
  }

  private async require(id: string) {
    const row = await this.prisma.purchaseRecord.findUnique({ where: { id } });
    if (!row) throw new DomainError('PROCUREMENT_NOT_FOUND', 'Procurement record not found');
    return row;
  }
}
