import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError, Money } from '@dawood/shared-kernel';
import { PaymentDueRule, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { companyIdOf } from '../../common/tenant';
import { moneyJson, taxBreakdown } from '../../common/money';

const DEFAULT_TERMS: Array<{
  sequence: number;
  label: string;
  percent: string;
  dueRule: PaymentDueRule;
}> = [
  { sequence: 1, label: 'Initial payment', percent: '30.0000', dueRule: 'ON_SIGN' },
  { sequence: 2, label: 'Handover payment', percent: '70.0000', dueRule: 'ON_HANDOVER' },
];

@Injectable()
export class SalesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    const rows = await this.prisma.quotation.findMany({
      where:
        actor.role === 'CLIENT'
          ? { companyId, clientId: actor.clientId ?? '', status: { in: ['SENT', 'ACCEPTED', 'REJECTED'] } }
          : { companyId },
      include: { paymentTerms: { orderBy: { sequence: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.toDto(actor, row));
  }

  async get(actor: AuthUserDto, id: string) {
    const row = await this.prisma.quotation.findFirst({
      where: { id, companyId: companyIdOf(actor) },
      include: { items: true, paymentTerms: { orderBy: { sequence: 'asc' } } },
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
    const companyId = companyIdOf(actor);
    const design = await this.prisma.designPackage.findFirst({
      where: { id: input.designId, companyId },
    });
    if (!design) throw new DomainError('DESIGN_NOT_FOUND', 'Design not found');
    if (design.status !== 'APPROVED') {
      throw new DomainError('DESIGN_NOT_APPROVED', 'BOQ/Quotation cannot start unless Design is APPROVED');
    }
    const currency = input.currency ?? 'EGP';
    const taxRate = await this.companyVatRate(companyId);
    const created = await this.prisma.$transaction(async (tx) => {
      const quotation = await tx.quotation.create({
        data: {
          companyId,
          designId: design.id,
          clientId: design.clientId,
          subtotal: new Prisma.Decimal(0),
          taxRate: new Prisma.Decimal(taxRate),
          taxAmount: new Prisma.Decimal(0),
          sellTotal: new Prisma.Decimal(0),
          internalCost: new Prisma.Decimal(0),
          currency,
          createdById: actor.id,
          status: 'DRAFT',
        },
      });
      await tx.quotationPaymentTerm.createMany({
        data: DEFAULT_TERMS.map((term) => ({
          companyId,
          quotationId: quotation.id,
          sequence: term.sequence,
          label: term.label,
          percent: new Prisma.Decimal(term.percent),
          dueRule: term.dueRule,
        })),
      });
      return quotation;
    });
    return this.get(actor, created.id);
  }

  async update(actor: AuthUserDto, id: string, input: { validityDate?: string }) {
    if (actor.role === 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Clients cannot edit staff records');
    }
    const quotation = await this.requireDraft(actor, id);
    await this.prisma.quotation.update({
      where: { id: quotation.id },
      data: {
        validityDate: input.validityDate ? new Date(input.validityDate) : quotation.validityDate,
      },
    });
    return this.get(actor, quotation.id);
  }

  async replacePaymentTerms(
    actor: AuthUserDto,
    id: string,
    terms: Array<{ label: string; percent: string; dueRule: PaymentDueRule; dueDays?: number }>,
  ) {
    const quotation = await this.requireDraft(actor, id);
    this.assertTerms(terms);
    const companyId = companyIdOf(actor);
    await this.prisma.$transaction(async (tx) => {
      await tx.quotationPaymentTerm.deleteMany({ where: { quotationId: quotation.id, companyId } });
      await tx.quotationPaymentTerm.createMany({
        data: terms.map((term, index) => ({
          companyId,
          quotationId: quotation.id,
          sequence: index + 1,
          label: term.label.trim(),
          percent: new Prisma.Decimal(Money.from(term.percent, quotation.currency).amount),
          dueRule: term.dueRule,
          dueDays: term.dueDays,
        })),
      });
    });
    return this.get(actor, quotation.id);
  }

  async addItem(
    actor: AuthUserDto,
    quotationId: string,
    input: { description: string; quantity: string; unit: string; unitSell: string; unitCost: string },
  ) {
    const quotation = await this.requireDraft(actor, quotationId);
    this.assertMoney(input.quantity, input.unitSell, input.unitCost, quotation.currency);
    await this.prisma.$transaction(async (tx) => {
      await tx.boqItem.create({
        data: {
          companyId: companyIdOf(actor),
          quotationId,
          description: input.description,
          quantity: new Prisma.Decimal(Money.from(input.quantity, quotation.currency).amount),
          unit: input.unit,
          unitSell: new Prisma.Decimal(Money.from(input.unitSell, quotation.currency).amount),
          unitCost: new Prisma.Decimal(Money.from(input.unitCost, quotation.currency).amount),
        },
      });
      await this.recalc(tx, quotationId);
    });
    return this.get(actor, quotationId);
  }

  async updateItem(
    actor: AuthUserDto,
    quotationId: string,
    itemId: string,
    input: { description: string; quantity: string; unit: string; unitSell: string; unitCost: string },
  ) {
    const quotation = await this.requireDraft(actor, quotationId);
    const item = await this.prisma.boqItem.findFirst({
      where: { id: itemId, companyId: companyIdOf(actor) },
    });
    if (!item || item.quotationId !== quotationId) throw new DomainError('BOQ_ITEM_NOT_FOUND', 'BOQ line not found');
    this.assertMoney(input.quantity, input.unitSell, input.unitCost, quotation.currency);
    await this.prisma.$transaction(async (tx) => {
      await tx.boqItem.update({
        where: { id: itemId },
        data: {
          description: input.description,
          quantity: new Prisma.Decimal(Money.from(input.quantity, quotation.currency).amount),
          unit: input.unit,
          unitSell: new Prisma.Decimal(Money.from(input.unitSell, quotation.currency).amount),
          unitCost: new Prisma.Decimal(Money.from(input.unitCost, quotation.currency).amount),
        },
      });
      await this.recalc(tx, quotationId);
    });
    return this.get(actor, quotationId);
  }

  async deleteItem(actor: AuthUserDto, quotationId: string, itemId: string) {
    await this.requireDraft(actor, quotationId);
    const item = await this.prisma.boqItem.findFirst({
      where: { id: itemId, companyId: companyIdOf(actor) },
    });
    if (!item || item.quotationId !== quotationId) throw new DomainError('BOQ_ITEM_NOT_FOUND', 'BOQ line not found');
    await this.prisma.$transaction(async (tx) => {
      await tx.boqItem.delete({ where: { id: itemId } });
      await this.recalc(tx, quotationId);
    });
    return this.get(actor, quotationId);
  }

  async send(actor: AuthUserDto, id: string) {
    const quotation = await this.prisma.quotation.findFirst({
      where: { id, companyId: companyIdOf(actor) },
      include: { design: true, items: true, paymentTerms: true },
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
    this.assertTerms(
      quotation.paymentTerms.map((term) => ({
        label: term.label,
        percent: term.percent.toFixed(4),
        dueRule: term.dueRule,
        dueDays: term.dueDays ?? undefined,
      })),
    );
    await this.prisma.quotation.update({ where: { id }, data: { status: 'SENT' } });
    return this.get(actor, id);
  }

  async clientRespond(actor: AuthUserDto, id: string, decision: 'ACCEPTED' | 'REJECTED') {
    const quotation = await this.prisma.quotation.findFirst({
      where: { id, companyId: companyIdOf(actor) },
    });
    if (!quotation) throw new DomainError('QUOTATION_NOT_FOUND', 'Quotation not found');
    if (quotation.clientId !== actor.clientId) throw new DomainError('NOT_FOUND', 'Quotation not found');
    if (quotation.status !== 'SENT') {
      throw new DomainError('QUOTATION_GATE', 'Only a sent quotation can be accepted or rejected');
    }
    await this.prisma.quotation.update({ where: { id }, data: { status: decision } });
    return this.get(actor, id);
  }

  private async requireDraft(actor: AuthUserDto, id: string) {
    const quotation = await this.prisma.quotation.findFirst({
      where: { id, companyId: companyIdOf(actor) },
    });
    if (!quotation) throw new DomainError('QUOTATION_NOT_FOUND', 'Quotation not found');
    if (quotation.status !== 'DRAFT') {
      throw new DomainError('QUOTATION_GATE', 'BOQ lines can change only on a draft quotation');
    }
    return quotation;
  }

  private async recalc(tx: Prisma.TransactionClient, quotationId: string) {
    const quotation = await tx.quotation.findUniqueOrThrow({ where: { id: quotationId } });
    const items = await tx.boqItem.findMany({ where: { quotationId } });
    let sell = new Prisma.Decimal(0);
    let cost = new Prisma.Decimal(0);
    for (const item of items) {
      sell = sell.add(item.quantity.mul(item.unitSell));
      cost = cost.add(item.quantity.mul(item.unitCost));
    }
    const taxRate = await this.companyVatRate(quotation.companyId, tx);
    const totals = taxBreakdown(sell, taxRate, quotation.currency);
    await tx.quotation.update({
      where: { id: quotationId },
      data: {
        subtotal: totals.subtotal,
        taxRate: totals.taxRate,
        taxAmount: totals.taxAmount,
        sellTotal: totals.sellTotal,
        internalCost: cost,
      },
    });
  }

  private async companyVatRate(companyId: string, tx?: Prisma.TransactionClient) {
    const db = tx ?? this.prisma;
    const settings = await db.companySettings.findUnique({ where: { companyId } });
    const rate = settings?.vatRate ?? process.env.VAT_RATE ?? '0.14';
    return Money.from(rate, 'EGP').amount;
  }

  private assertTerms(
    terms: Array<{ label: string; percent: string; dueRule: PaymentDueRule; dueDays?: number }>,
  ) {
    if (terms.length === 0) {
      throw new DomainError('PAYMENT_TERMS_GATE', 'Add payment terms before send');
    }
    let sum = Money.from('0', 'EGP');
    for (const term of terms) {
      if (!term.label.trim()) throw new DomainError('PAYMENT_TERMS_GATE', 'Each payment term needs a label');
      const percent = Money.from(term.percent, 'EGP');
      if (!percent.isPositive()) throw new DomainError('PAYMENT_TERMS_GATE', 'Each payment percent must be greater than zero');
      if (term.dueRule === 'DAYS_AFTER_SIGN' && (term.dueDays === undefined || term.dueDays < 0)) {
        throw new DomainError('PAYMENT_TERMS_GATE', 'DAYS_AFTER_SIGN needs dueDays');
      }
      sum = sum.add(percent);
    }
    if (sum.amount !== '100.0000') {
      throw new DomainError('PAYMENT_TERMS_GATE', 'Payment term percents must sum to 100');
    }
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
      subtotal: Prisma.Decimal;
      taxRate: Prisma.Decimal;
      taxAmount: Prisma.Decimal;
      sellTotal: Prisma.Decimal;
      internalCost: Prisma.Decimal;
      paymentTerms?: Array<{
        id: string;
        sequence: number;
        label: string;
        percent: Prisma.Decimal;
        dueRule: string;
        dueDays: number | null;
      }>;
    },
  ) {
    const base = {
      id: row.id,
      designId: row.designId,
      clientId: row.clientId,
      version: row.version,
      status: row.status,
      subtotal: moneyJson(row.subtotal, row.currency),
      taxRate: row.taxRate.toFixed(4),
      taxAmount: moneyJson(row.taxAmount, row.currency),
      sellTotal: moneyJson(row.sellTotal, row.currency),
      paymentTerms: (row.paymentTerms ?? []).map((term) => ({
        id: term.id,
        sequence: term.sequence,
        label: term.label,
        percent: term.percent.toFixed(4),
        dueRule: term.dueRule,
        dueDays: term.dueDays,
      })),
    };
    if (actor.role === 'CLIENT') return base;
    return {
      ...base,
      internalCost: moneyJson(row.internalCost, row.currency),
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
      unitSell: moneyJson(item.unitSell, currency),
    };
    if (actor.role === 'CLIENT') return base;
    return { ...base, unitCost: moneyJson(item.unitCost, currency) };
  }
}
