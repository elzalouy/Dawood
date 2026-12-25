import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError, Money } from '@dawood/shared-kernel';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class SalesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(actor: AuthUserDto) {
    const rows = await this.prisma.quotation.findMany({
      where: actor.role === 'CLIENT' ? { clientId: actor.clientId ?? '', status: { in: ['SENT', 'ACCEPTED', 'REJECTED'] } } : undefined,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.toDto(actor, row));
  }

  async create(
    actor: AuthUserDto,
    input: { designId: string; sellTotal: string; internalCost: string; currency?: string },
  ) {
    const design = await this.prisma.designPackage.findUnique({ where: { id: input.designId } });
    if (!design) throw new DomainError('DESIGN_NOT_FOUND', 'Design not found');
    if (design.status !== 'APPROVED') {
      throw new DomainError('DESIGN_NOT_APPROVED', 'BOQ/Quotation cannot start unless Design is APPROVED');
    }
    const currency = input.currency ?? 'EGP';
    const sell = Money.from(input.sellTotal, currency);
    const cost = Money.from(input.internalCost, currency);
    const created = await this.prisma.quotation.create({
      data: {
        designId: design.id,
        clientId: design.clientId,
        sellTotal: new Prisma.Decimal(sell.amount),
        internalCost: new Prisma.Decimal(cost.amount),
        currency,
        createdById: actor.id,
        status: 'DRAFT',
      },
    });
    return this.toDto(actor, created);
  }

  async send(id: string) {
    const quotation = await this.prisma.quotation.findUnique({
      where: { id },
      include: { design: true },
    });
    if (!quotation) throw new DomainError('QUOTATION_NOT_FOUND', 'Quotation not found');
    if (quotation.design.status !== 'APPROVED') {
      throw new DomainError('DESIGN_NOT_APPROVED', 'Quotation cannot be sent unless Design is APPROVED');
    }
    if (quotation.status !== 'DRAFT') {
      throw new DomainError('QUOTATION_GATE', 'Only a draft quotation can be sent');
    }
    return this.prisma.quotation.update({ where: { id }, data: { status: 'SENT' } });
  }

  async clientRespond(actor: AuthUserDto, id: string, decision: 'ACCEPTED' | 'REJECTED') {
    const quotation = await this.prisma.quotation.findUnique({ where: { id } });
    if (!quotation) throw new DomainError('QUOTATION_NOT_FOUND', 'Quotation not found');
    if (quotation.clientId !== actor.clientId) throw new DomainError('NOT_FOUND', 'Quotation not found');
    if (quotation.status !== 'SENT') {
      throw new DomainError('QUOTATION_GATE', 'Only a sent quotation can be accepted or rejected');
    }
    const updated = await this.prisma.quotation.update({ where: { id }, data: { status: decision } });
    return this.toDto(actor, updated);
  }

  private toDto(
    actor: AuthUserDto,
    row: {
      id: string;
      designId: string;
      clientId: string;
      version: number;
      status: string;
      currency: string;
      sellTotal: Prisma.Decimal;
      internalCost: Prisma.Decimal;
    },
  ) {
    const base = {
      id: row.id,
      designId: row.designId,
      clientId: row.clientId,
      version: row.version,
      status: row.status,
      sellTotal: { amount: row.sellTotal.toFixed(4), currency: row.currency },
    };
    if (actor.role === 'CLIENT') return base;
    return {
      ...base,
      internalCost: { amount: row.internalCost.toFixed(4), currency: row.currency },
    };
  }
}
