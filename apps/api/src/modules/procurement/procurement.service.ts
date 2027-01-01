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

  async update(id: string, input: { totalAmount?: string }) {
    const row = await this.require(id);
    if (row.status !== 'DRAFT') {
      throw new DomainError('PROCUREMENT_GATE', 'Only draft records can be edited');
    }
    const money = input.totalAmount ? Money.from(input.totalAmount, row.currency) : null;
    return this.prisma.purchaseRecord.update({
      where: { id },
      data: { totalAmount: money ? new Prisma.Decimal(money.amount) : row.totalAmount },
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

  async receive(id: string, stock?: { sku: string; name: string; quantity: string; unit: string }) {
    const row = await this.require(id);
    if (row.status !== 'ORDERED' && row.status !== 'PARTIALLY_RECEIVED') {
      throw new DomainError('PROCUREMENT_GATE', 'Receive needs ORDERED status');
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.purchaseRecord.update({
        where: { id },
        data: { status: 'RECEIVED' },
      });
      if (stock) {
        const qty = Money.from(stock.quantity, 'EGP');
        const existing = await tx.stockItem.findUnique({ where: { sku: stock.sku } });
        const item = existing
          ? await tx.stockItem.update({
              where: { id: existing.id },
              data: { quantity: existing.quantity.add(new Prisma.Decimal(qty.amount)) },
            })
          : await tx.stockItem.create({
              data: {
                sku: stock.sku,
                name: stock.name,
                quantity: new Prisma.Decimal(qty.amount),
                unit: stock.unit,
              },
            });
        await tx.stockMovement.create({
          data: { stockItemId: item.id, quantity: new Prisma.Decimal(qty.amount), direction: 'IN' },
        });
      }
      return updated;
    });
  }

  async listExpenses() {
    const rows = await this.prisma.expenseRecord.findMany({ orderBy: { createdAt: 'desc' } });
    return rows.map((row) => this.toExpenseDto(row));
  }

  async createExpense(actor: AuthUserDto, input: { amount: string; description: string; projectId?: string }) {
    const money = Money.from(input.amount, 'EGP');
    const created = await this.prisma.expenseRecord.create({
      data: {
        amount: new Prisma.Decimal(money.amount),
        description: input.description,
        projectId: input.projectId,
        createdById: actor.id,
        status: 'DRAFT',
      },
    });
    return this.toExpenseDto(created);
  }

  async updateExpense(id: string, input: { amount?: string; description?: string }) {
    const row = await this.requireExpense(id);
    if (row.status !== 'DRAFT') {
      throw new DomainError('EXPENSE_GATE', 'Only draft expenses can be edited');
    }
    const money = input.amount ? Money.from(input.amount, row.currency) : null;
    const updated = await this.prisma.expenseRecord.update({
      where: { id },
      data: {
        amount: money ? new Prisma.Decimal(money.amount) : row.amount,
        description: input.description ?? row.description,
      },
    });
    return this.toExpenseDto(updated);
  }

  async submitExpense(id: string) {
    const row = await this.requireExpense(id);
    if (row.status !== 'DRAFT') throw new DomainError('EXPENSE_GATE', 'Only draft expenses can be submitted');
    const updated = await this.prisma.expenseRecord.update({ where: { id }, data: { status: 'PENDING_APPROVAL' } });
    return this.toExpenseDto(updated);
  }

  async approveExpense(actor: AuthUserDto, id: string) {
    const row = await this.requireExpense(id);
    if (row.createdById === actor.id) {
      throw new DomainError('SEGREGATION_OF_DUTIES', 'Creator cannot approve own transaction');
    }
    if (row.status !== 'PENDING_APPROVAL') {
      throw new DomainError('EXPENSE_GATE', 'Expense is not pending approval');
    }
    const updated = await this.prisma.expenseRecord.update({
      where: { id },
      data: { status: 'APPROVED', approvedById: actor.id },
    });
    return this.toExpenseDto(updated);
  }

  async payExpense(actor: AuthUserDto, id: string) {
    const row = await this.requireExpense(id);
    if (row.createdById === actor.id) {
      throw new DomainError('SEGREGATION_OF_DUTIES', 'Creator cannot pay own transaction');
    }
    if (row.status !== 'APPROVED') {
      throw new DomainError('EXPENSE_GATE', 'Payment needs an approved expense');
    }
    const updated = await this.prisma.expenseRecord.update({
      where: { id },
      data: { paidById: actor.id, status: 'ORDERED' },
    });
    return this.toExpenseDto(updated);
  }

  private toExpenseDto(row: {
    id: string;
    projectId: string | null;
    status: string;
    currency: string;
    amount: Prisma.Decimal;
    description: string;
    createdById: string;
    approvedById: string | null;
    paidById: string | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      ...row,
      amount: row.amount.toString(),
      status: row.status === 'ORDERED' ? 'PAID' : row.status,
    };
  }

  listStock() {
    return this.prisma.stockItem.findMany({
      include: { movements: { orderBy: { createdAt: 'desc' } } },
      orderBy: { sku: 'asc' },
    });
  }

  async createStock(input: { sku: string; name: string; quantity: string; unit: string }) {
    const qty = Money.from(input.quantity, 'EGP');
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.stockItem.create({
        data: {
          sku: input.sku,
          name: input.name,
          quantity: new Prisma.Decimal(qty.amount),
          unit: input.unit,
        },
      });
      if (!new Prisma.Decimal(qty.amount).eq(0)) {
        await tx.stockMovement.create({
          data: { stockItemId: item.id, quantity: new Prisma.Decimal(qty.amount), direction: 'IN' },
        });
      }
      return item;
    });
  }

  async updateStock(id: string, input: { name?: string; unit?: string }) {
    const item = await this.prisma.stockItem.findUnique({ where: { id } });
    if (!item) throw new DomainError('STOCK_NOT_FOUND', 'Stock item not found');
    return this.prisma.stockItem.update({
      where: { id },
      data: {
        name: input.name ?? item.name,
        unit: input.unit ?? item.unit,
      },
    });
  }

  async moveStock(id: string, direction: 'IN' | 'OUT', quantity: string) {
    const qty = new Prisma.Decimal(Money.from(quantity, 'EGP').amount);
    if (qty.lte(0)) throw new DomainError('STOCK_GATE', 'Quantity must be greater than zero');
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.stockItem.findUnique({ where: { id } });
      if (!item) throw new DomainError('STOCK_NOT_FOUND', 'Stock item not found');
      const next = direction === 'IN' ? item.quantity.add(qty) : item.quantity.sub(qty);
      if (next.lt(0)) {
        throw new DomainError('STOCK_GATE', 'Stock issue cannot make quantity negative');
      }
      const updated = await tx.stockItem.update({ where: { id }, data: { quantity: next } });
      await tx.stockMovement.create({
        data: { stockItemId: id, quantity: qty, direction },
      });
      return updated;
    });
  }

  private async require(id: string) {
    const row = await this.prisma.purchaseRecord.findUnique({ where: { id } });
    if (!row) throw new DomainError('PROCUREMENT_NOT_FOUND', 'Procurement record not found');
    return row;
  }

  private async requireExpense(id: string) {
    const row = await this.prisma.expenseRecord.findUnique({ where: { id } });
    if (!row) throw new DomainError('EXPENSE_NOT_FOUND', 'Expense record not found');
    return row;
  }
}
