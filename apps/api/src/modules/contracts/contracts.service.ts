import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError } from '@dawood/shared-kernel';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ContractsService {
  constructor(private readonly prisma: PrismaService) {}

  list(actor: AuthUserDto) {
    return this.prisma.contract.findMany({
      where: actor.role === 'CLIENT' ? { clientId: actor.clientId ?? '' } : undefined,
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(actor: AuthUserDto, quotationId: string) {
    const quotation = await this.prisma.quotation.findUnique({ where: { id: quotationId } });
    if (!quotation) throw new DomainError('QUOTATION_NOT_FOUND', 'Quotation not found');
    if (quotation.status !== 'ACCEPTED') {
      throw new DomainError('CONTRACT_GATE', 'Contract DRAFT needs an accepted quotation');
    }
    return this.prisma.contract.create({
      data: {
        quotationId: quotation.id,
        clientId: quotation.clientId,
        totalAmount: quotation.sellTotal,
        currency: quotation.currency,
        createdById: actor.id,
        status: 'DRAFT',
      },
    });
  }

  listChangeOrders(actor: AuthUserDto) {
    return this.prisma.changeOrder.findMany({
      where: actor.role === 'CLIENT' ? { clientId: actor.clientId ?? '', clientFacing: true } : undefined,
      orderBy: { createdAt: 'desc' },
    });
  }
}
