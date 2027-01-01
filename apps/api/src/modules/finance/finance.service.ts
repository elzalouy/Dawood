import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError, Money } from '@dawood/shared-kernel';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { companyIdOf } from '../../common/tenant';
import { assertFinanceKind, moneyJson } from '../../common/money';

@Injectable()
export class FinanceService {
  constructor(private readonly prisma: PrismaService) {}

  async list(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    const rows = await this.prisma.financialTransaction.findMany({
      where:
        actor.role === 'CLIENT'
          ? { companyId, clientId: actor.clientId ?? '', status: { in: ['POSTED', 'REVERSED'] } }
          : { companyId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.toDto(actor, row));
  }

  async post(
    actor: AuthUserDto,
    input: {
      kind: string;
      amount: string;
      clientId?: string;
      contractId?: string;
      workerId?: string;
      memo?: string;
    },
  ) {
    const companyId = companyIdOf(actor);
    if (input.clientId) {
      const customer = await this.prisma.customer.findFirst({
        where: { id: input.clientId, companyId },
      });
      if (!customer) throw new DomainError('CUSTOMER_NOT_FOUND', 'Customer not found');
    }
    assertFinanceKind(input.kind);
    if (input.kind === 'REVERSAL' || input.kind === 'CUSTOMER_RECEIPT') {
      throw new DomainError('FINANCE_GATE', 'Customer receipts come from contract payments. Use reversal for corrections.');
    }
    if (input.contractId) {
      const contract = await this.prisma.contract.findFirst({
        where: { id: input.contractId, companyId },
      });
      if (!contract) throw new DomainError('CONTRACT_NOT_FOUND', 'Contract not found');
    }
    if (input.workerId) {
      const worker = await this.prisma.worker.findFirst({
        where: { id: input.workerId, companyId },
      });
      if (!worker) throw new DomainError('NOT_FOUND', 'Worker not found');
    }
    const money = Money.from(input.amount, 'EGP');
    if (!money.isPositive()) {
      throw new DomainError('FINANCE_GATE', 'Amount must be greater than zero');
    }
    const row = await this.prisma.financialTransaction.create({
      data: {
        companyId,
        kind: input.kind,
        amount: new Prisma.Decimal(money.amount),
        clientId: input.clientId,
        contractId: input.contractId,
        workerId: input.workerId,
        memo: input.memo,
        createdById: actor.id,
        status: 'DRAFT',
      },
    });
    return this.toDto(actor, row);
  }

  async submit(actor: AuthUserDto, id: string) {
    const row = await this.require(actor, id);
    if (row.status !== 'DRAFT') {
      throw new DomainError('FINANCE_GATE', 'Only a draft transaction can be submitted');
    }
    const updated = await this.prisma.financialTransaction.update({
      where: { id },
      data: { status: 'PENDING_APPROVAL' },
    });
    return this.toDto(actor, updated);
  }

  async approve(actor: AuthUserDto, id: string) {
    if (actor.role !== 'MANAGEMENT' && actor.role !== 'SUPER_ADMIN') {
      throw new DomainError('FORBIDDEN', 'Only Management can approve a finance transaction');
    }
    const row = await this.require(actor, id);
    if (row.createdById === actor.id) {
      throw new DomainError('SEGREGATION_OF_DUTIES', 'Creator cannot approve own transaction');
    }
    if (row.status !== 'PENDING_APPROVAL') {
      throw new DomainError('FINANCE_GATE', 'Only a pending transaction can be approved');
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      if (row.kind === 'REVERSAL' && row.reversesId) {
        const original = await tx.financialTransaction.findFirst({
          where: { id: row.reversesId, companyId: companyIdOf(actor) },
        });
        if (!original || original.status !== 'POSTED') {
          throw new DomainError('FINANCE_GATE', 'Only a posted transaction can be reversed');
        }
        await tx.financialTransaction.update({
          where: { id: original.id },
          data: { status: 'REVERSED' },
        });
        if (original.kind === 'CUSTOMER_RECEIPT' || original.kind === 'INITIAL_PAYMENT') {
          await this.unapplyCustomerReceipt(tx, original.id);
        }
      }
      return tx.financialTransaction.update({
        where: { id },
        data: {
          status: 'POSTED',
          approvedById: actor.id,
          postedById: actor.id,
          postedAt: new Date(),
        },
      });
    });
    return this.toDto(actor, updated);
  }

  editPosted(): never {
    throw new DomainError('FINANCE_GATE', 'A posted financial transaction cannot be edited. Use a reversal.');
  }

  async reverse(actor: AuthUserDto, id: string) {
    const companyId = companyIdOf(actor);
    const original = await this.prisma.financialTransaction.findFirst({
      where: { id, companyId },
    });
    if (!original) throw new DomainError('FINANCE_NOT_FOUND', 'Transaction not found');
    if (original.status !== 'POSTED') {
      throw new DomainError('FINANCE_GATE', 'Only a posted transaction can be reversed');
    }
    const existing = await this.prisma.financialTransaction.findFirst({
      where: { companyId, reversesId: original.id, status: { not: 'REVERSED' } },
    });
    if (existing) {
      throw new DomainError('FINANCE_GATE', 'This transaction already has a reversal');
    }
    const row = await this.prisma.financialTransaction.create({
      data: {
        companyId,
        kind: 'REVERSAL',
        amount: original.amount.negated(),
        currency: original.currency,
        clientId: original.clientId,
        contractId: original.contractId,
        workerId: original.workerId,
        purchaseId: original.purchaseId,
        expenseId: original.expenseId,
        reversesId: original.id,
        createdById: actor.id,
        memo: `Reversal of ${original.id}`,
        status: 'PENDING_APPROVAL',
      },
    });
    return this.toDto(actor, row);
  }

  private async unapplyCustomerReceipt(tx: Prisma.TransactionClient, financeTxnId: string) {
    const payment = await tx.customerPayment.findFirst({
      where: { financeTxnId, status: 'POSTED' },
    });
    if (!payment || !payment.installmentId) return;
    const installment = await tx.contractInstallment.findUnique({ where: { id: payment.installmentId } });
    if (!installment) return;
    const nextPaid = installment.paidAmount.sub(payment.amount);
    const paidAmount = nextPaid.lt(0) ? new Prisma.Decimal(0) : nextPaid;
    await tx.contractInstallment.update({
      where: { id: installment.id },
      data: {
        paidAmount,
        status: paidAmount.lte(0) ? 'PENDING' : paidAmount.gte(installment.amount) ? 'PAID' : 'PARTIAL',
      },
    });
  }

  private async require(actor: AuthUserDto, id: string) {
    const row = await this.prisma.financialTransaction.findFirst({
      where: { id, companyId: companyIdOf(actor) },
    });
    if (!row) throw new DomainError('FINANCE_NOT_FOUND', 'Transaction not found');
    return row;
  }

  private toDto(
    actor: AuthUserDto,
    row: {
      id: string;
      clientId: string | null;
      contractId: string | null;
      workerId: string | null;
      kind: string;
      status: string;
      currency: string;
      amount: Prisma.Decimal;
      reversesId: string | null;
      createdById: string;
      approvedById: string | null;
      postedAt: Date | null;
      createdAt: Date;
      memo: string | null;
    },
  ) {
    return {
      id: row.id,
      clientId: row.clientId,
      contractId: row.contractId,
      workerId: actor.role === 'CLIENT' ? undefined : row.workerId,
      kind: row.kind,
      status: row.status,
      amount: moneyJson(row.amount, row.currency),
      reversesId: row.reversesId,
      createdById: actor.role === 'CLIENT' ? undefined : row.createdById,
      postedAt: row.postedAt,
      createdAt: row.createdAt,
      memo: actor.role === 'CLIENT' ? undefined : row.memo,
    };
  }
}
