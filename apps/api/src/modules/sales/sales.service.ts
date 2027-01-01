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

  async get(actor: AuthUserDto, id: string) {
    const row = await this.prisma.quotation.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!row) throw new DomainError('QUOTATION_NOT_FOUND', 'Quotation not found');
    if (actor.role === 'CLIENT') {
      if (row.clientId !== actor.clientId) throw new DomainError('NOT_FOUND', 'Quotation not found');
      if (!['SENT', 'ACCEPTED', 'REJECTED'].includes(row.status)) {
        throw new DomainError('NOT_FOUND', 'Quotation not found');
      }
    }
    return {
      ...this.toDto(actor, row),
      items: row.items.map((item) => this.toItemDto(actor, item, row.currency)),
    };
  }

  async create(
    actor: AuthUserDto,
    input: { designId: string; sellTotal?: string; internalCost?: string; currency?: string },
  ) {
    const design = await this.prisma.designPackage.findUnique({ where: { id: input.designId } });
    if (!design) throw new DomainError('DESIGN_NOT_FOUND', 'Design not found');
    if (design.status !== 'APPROVED') {
      throw new DomainError('DESIGN_NOT_APPROVED', 'BOQ/Quotation cannot start unless Design is APPROVED');
    }
    const currency = input.currency ?? 'EGP';
    const sell = Money.from(input.sellTotal ?? '0', currency);
    const cost = Money.from(input.internalCost ?? '0', currency);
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

  async update(
    actor: AuthUserDto,
    id: string,
    input: { validityDate?: string },
  ) {
    if (actor.role === 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Clients cannot edit staff records');
    }
    const quotation = await this.requireDraft(id);
    return this.get(
      actor,
      (
        await this.prisma.quotation.update({
          where: { id: quotation.id },
          data: {
            validityDate: input.validityDate ? new Date(input.validityDate) : quotation.validityDate,
          },
        })
      ).id,
    );
  }

  async addItem(
    actor: AuthUserDto,
    quotationId: string,
    input: { description: string; quantity: string; unit: string; unitSell: string; unitCost: string },
  ) {
    const quotation = await this.requireDraft(quotationId);
    this.assertMoney(input.quantity, input.unitSell, input.unitCost, quotation.currency);
    await this.prisma.boqItem.create({
      data: {
        quotationId,
        description: input.description,
        quantity: new Prisma.Decimal(Money.from(input.quantity, quotation.currency).amount),
        unit: input.unit,
        unitSell: new Prisma.Decimal(Money.from(input.unitSell, quotation.currency).amount),
        unitCost: new Prisma.Decimal(Money.from(input.unitCost, quotation.currency).amount),
      },
    });
    await this.recalc(quotationId);
    return this.get(actor, quotationId);
  }

  async updateItem(
    actor: AuthUserDto,
    quotationId: string,
    itemId: string,
    input: { description: string; quantity: string; unit: string; unitSell: string; unitCost: string },
  ) {
    const quotation = await this.requireDraft(quotationId);
    const item = await this.prisma.boqItem.findUnique({ where: { id: itemId } });
    if (!item || item.quotationId !== quotationId) throw new DomainError('BOQ_ITEM_NOT_FOUND', 'BOQ line not found');
    this.assertMoney(input.quantity, input.unitSell, input.unitCost, quotation.currency);
    await this.prisma.boqItem.update({
      where: { id: itemId },
      data: {
        description: input.description,
        quantity: new Prisma.Decimal(Money.from(input.quantity, quotation.currency).amount),
        unit: input.unit,
        unitSell: new Prisma.Decimal(Money.from(input.unitSell, quotation.currency).amount),
        unitCost: new Prisma.Decimal(Money.from(input.unitCost, quotation.currency).amount),
      },
    });
    await this.recalc(quotationId);
    return this.get(actor, quotationId);
  }

  async deleteItem(actor: AuthUserDto, quotationId: string, itemId: string) {
    await this.requireDraft(quotationId);
    const item = await this.prisma.boqItem.findUnique({ where: { id: itemId } });
    if (!item || item.quotationId !== quotationId) throw new DomainError('BOQ_ITEM_NOT_FOUND', 'BOQ line not found');
    await this.prisma.boqItem.delete({ where: { id: itemId } });
    await this.recalc(quotationId);
    return this.get(actor, quotationId);
  }

  async send(id: string) {
    const quotation = await this.prisma.quotation.findUnique({
      where: { id },
      include: { design: true, items: true },
    });
    if (!quotation) throw new DomainError('QUOTATION_NOT_FOUND', 'Quotation not found');
    if (quotation.design.status !== 'APPROVED') {
      throw new DomainError('DESIGN_NOT_APPROVED', 'Quotation cannot be sent unless Design is APPROVED');
    }
    if (quotation.status !== 'DRAFT') {
      throw new DomainError('QUOTATION_GATE', 'Only a draft quotation can be sent');
    }
    if (quotation.items.length === 0) {
      throw new DomainError('BOQ_GATE', 'Add at least one BOQ line before send');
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

  private async requireDraft(id: string) {
    const quotation = await this.prisma.quotation.findUnique({ where: { id } });
    if (!quotation) throw new DomainError('QUOTATION_NOT_FOUND', 'Quotation not found');
    if (quotation.status !== 'DRAFT') {
      throw new DomainError('QUOTATION_GATE', 'BOQ lines can change only on a draft quotation');
    }
    return quotation;
  }

  private async recalc(quotationId: string) {
    const items = await this.prisma.boqItem.findMany({ where: { quotationId } });
    let sell = new Prisma.Decimal(0);
    let cost = new Prisma.Decimal(0);
    for (const item of items) {
      sell = sell.add(item.quantity.mul(item.unitSell));
      cost = cost.add(item.quantity.mul(item.unitCost));
    }
    await this.prisma.quotation.update({
      where: { id: quotationId },
      data: { sellTotal: sell, internalCost: cost },
    });
  }

  private assertMoney(quantity: string, unitSell: string, unitCost: string, currency: string) {
    Money.from(quantity, currency);
    Money.from(unitSell, currency);
    Money.from(unitCost, currency);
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

  private toItemDto(
    actor: AuthUserDto,
    item: {
      id: string;
      description: string;
      quantity: Prisma.Decimal;
      unit: string;
      unitSell: Prisma.Decimal;
      unitCost: Prisma.Decimal;
    },
    currency: string,
  ) {
    const base = {
      id: item.id,
      description: item.description,
      quantity: item.quantity.toFixed(4),
      unit: item.unit,
      unitSell: { amount: item.unitSell.toFixed(4), currency },
    };
    if (actor.role === 'CLIENT') return base;
    return { ...base, unitCost: { amount: item.unitCost.toFixed(4), currency } };
  }
}
