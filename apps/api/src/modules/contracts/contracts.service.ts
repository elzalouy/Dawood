import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError, Money } from '@dawood/shared-kernel';
import { ContractStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { OutboxService } from '../../shared/outbox.service';
import { AuditService } from '../../shared/audit.service';
import { companyIdOf } from '../../common/tenant';
import { installmentStatus, moneyJson, splitByPercents } from '../../common/money';

const contractInclude = {
  installments: { orderBy: { sequence: 'asc' as const } },
  payments: {
    orderBy: { createdAt: 'desc' as const },
    include: { receipt: true },
  },
};

@Injectable()
export class ContractsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
    private readonly audit: AuditService,
  ) {}

  async list(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    const rows = await this.prisma.contract.findMany({
      where: actor.role === 'CLIENT' ? { companyId, clientId: actor.clientId ?? '' } : { companyId },
      include: contractInclude,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.toContractDto(actor, row));
  }

  async get(actor: AuthUserDto, id: string) {
    const row = await this.requireContract(actor, id);
    this.assertClientAccess(actor, row.clientId);
    return this.toContractDto(actor, row);
  }

  async create(actor: AuthUserDto, quotationId: string) {
    const companyId = companyIdOf(actor);
    const quotation = await this.prisma.quotation.findFirst({
      where: { id: quotationId, companyId },
      include: { paymentTerms: { orderBy: { sequence: 'asc' } } },
    });
    if (!quotation) throw new DomainError('QUOTATION_NOT_FOUND', 'Quotation not found');
    if (quotation.status !== 'ACCEPTED') {
      throw new DomainError('CONTRACT_GATE', 'Contract DRAFT needs an accepted quotation');
    }
    const terms =
      quotation.paymentTerms.length > 0
        ? quotation.paymentTerms
        : [
            { sequence: 1, label: 'Initial payment', percent: new Prisma.Decimal('30'), dueRule: 'ON_SIGN' as const, dueDays: null },
            { sequence: 2, label: 'Handover payment', percent: new Prisma.Decimal('70'), dueRule: 'ON_HANDOVER' as const, dueDays: null },
          ];
    const amounts = splitByPercents(
      quotation.sellTotal,
      terms.map((term) => term.percent),
      quotation.currency,
    );
    const created = await this.prisma.$transaction(async (tx) => {
      const contract = await tx.contract.create({
        data: {
          companyId,
          quotationId: quotation.id,
          clientId: quotation.clientId,
          subtotal: quotation.subtotal,
          taxRate: quotation.taxRate,
          taxAmount: quotation.taxAmount,
          totalAmount: quotation.sellTotal,
          currentAmount: quotation.sellTotal,
          currency: quotation.currency,
          paymentSchedule: terms
            .map((term, index) => `${term.percent.toFixed(0)}% ${term.label}`)
            .join(', '),
          createdById: actor.id,
          status: 'DRAFT',
        },
      });
      await tx.contractInstallment.createMany({
        data: terms.map((term, index) => ({
          companyId,
          contractId: contract.id,
          sequence: term.sequence,
          label: term.label,
          amount: amounts[index],
          dueRule: term.dueRule,
          dueDays: term.dueDays,
        })),
      });
      return contract;
    });
    return this.get(actor, created.id);
  }

  async update(actor: AuthUserDto, id: string, input: { scopeSummary?: string; paymentSchedule?: string }) {
    if (actor.role === 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Clients cannot edit staff records');
    }
    const contract = await this.requireContract(actor, id);
    if (contract.status !== 'DRAFT') {
      throw new DomainError('CONTRACT_GATE', 'Only a draft contract can be edited');
    }
    await this.prisma.contract.update({
      where: { id },
      data: {
        scopeSummary: input.scopeSummary === undefined ? contract.scopeSummary : input.scopeSummary,
        paymentSchedule: input.paymentSchedule === undefined ? contract.paymentSchedule : input.paymentSchedule,
      },
    });
    return this.get(actor, id);
  }

  async prepare(actor: AuthUserDto, id: string, input: { scopeSummary: string; paymentSchedule?: string }) {
    const contract = await this.requireContract(actor, id);
    if (contract.status !== 'DRAFT') {
      throw new DomainError('CONTRACT_GATE', 'Only a draft contract can be prepared');
    }
    if (!input.scopeSummary.trim()) {
      throw new DomainError('CONTRACT_GATE', 'Price, scope summary, and payment schedule are required');
    }
    if (contract.installments.length === 0) {
      throw new DomainError('CONTRACT_GATE', 'Contract needs structured installments');
    }
    await this.prisma.contract.update({
      where: { id },
      data: {
        scopeSummary: input.scopeSummary,
        paymentSchedule: input.paymentSchedule?.trim() || contract.paymentSchedule,
      },
    });
    return this.get(actor, id);
  }

  async submit(actor: AuthUserDto, id: string) {
    const contract = await this.requireContract(actor, id);
    if (contract.status !== 'DRAFT') {
      throw new DomainError('CONTRACT_GATE', 'Only a draft contract can be submitted');
    }
    if (!contract.scopeSummary || contract.installments.length === 0) {
      throw new DomainError('CONTRACT_GATE', 'PENDING_APPROVAL needs price, scope summary, and installments');
    }
    await this.setStatus(id, 'PENDING_APPROVAL');
    return this.get(actor, id);
  }

  async approve(actor: AuthUserDto, id: string) {
    const contract = await this.requireContract(actor, id);
    if (contract.status !== 'PENDING_APPROVAL') {
      throw new DomainError('CONTRACT_GATE', 'Only Management can approve a pending contract');
    }
    await this.setStatus(id, 'APPROVED');
    await this.audit.record(this.prisma, {
      actorId: actor.id,
      companyId: companyIdOf(actor),
      action: 'CONTRACT_APPROVED',
      resource: 'contract',
      resourceId: id,
    });
    return this.get(actor, id);
  }

  async sign(actor: AuthUserDto, id: string) {
    const contract = await this.requireContract(actor, id);
    if (contract.status !== 'APPROVED') {
      throw new DomainError('CONTRACT_GATE', 'CONTRACT_SIGNED needs APPROVED');
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.contract.update({
        where: { id },
        data: { status: 'CONTRACT_SIGNED' },
      });
      await this.outbox.enqueue(tx, {
        eventType: 'contract.signed',
        aggregateType: 'Contract',
        aggregateId: id,
        companyId: companyIdOf(actor),
        payload: { contractId: id, clientId: contract.clientId },
      });
      await this.audit.record(tx, {
        actorId: actor.id,
        companyId: companyIdOf(actor),
        action: 'CONTRACT_SIGNED',
        resource: 'contract',
        resourceId: id,
      });
    });
    return this.get(actor, id);
  }

  async recordInitialPayment(actor: AuthUserDto, id: string, amount: string) {
    return this.recordPayment(actor, id, { amount });
  }

  async recordPayment(actor: AuthUserDto, id: string, input: { amount: string; installmentId?: string }) {
    if (actor.role !== 'FINANCE_ACCOUNTANT' && actor.role !== 'SUPER_ADMIN') {
      throw new DomainError('FORBIDDEN', 'Only Finance / Accountant records customer payments');
    }
    const contract = await this.requireContract(actor, id);
    const payable = [
      'CONTRACT_SIGNED',
      'AWAITING_INITIAL_PAYMENT',
      'READY_FOR_EXECUTION',
      'IN_PROGRESS',
      'ON_HOLD',
      'COMPLETED',
    ];
    if (!payable.includes(contract.status)) {
      throw new DomainError('CONTRACT_GATE', 'Customer payment can be recorded after CONTRACT_SIGNED');
    }
    const money = Money.from(input.amount, contract.currency);
    if (!money.isPositive()) {
      throw new DomainError('PAYMENT_GATE', 'Payment amount must be greater than zero');
    }
    const installment = input.installmentId
      ? contract.installments.find((row) => row.id === input.installmentId)
      : contract.installments.find((row) => row.status !== 'PAID') ?? contract.installments[0];
    if (!installment) throw new DomainError('PAYMENT_GATE', 'Contract has no installment to pay');
    const pending = contract.payments
      .filter((row) => row.status === 'PENDING_APPROVAL' && row.installmentId === installment.id)
      .reduce((sum, row) => sum.add(row.amount), new Prisma.Decimal(0));
    const remaining = installment.amount.sub(installment.paidAmount).sub(pending);
    if (new Prisma.Decimal(money.amount).gt(remaining)) {
      throw new DomainError('PAYMENT_GATE', 'Payment cannot exceed the remaining installment balance');
    }
    const payment = await this.prisma.$transaction(async (tx) => {
      const created = await tx.customerPayment.create({
        data: {
          companyId: companyIdOf(actor),
          contractId: contract.id,
          clientId: contract.clientId,
          installmentId: installment.id,
          amount: new Prisma.Decimal(money.amount),
          currency: contract.currency,
          status: 'PENDING_APPROVAL',
          recordedById: actor.id,
        },
      });
      if (contract.status === 'CONTRACT_SIGNED') {
        await tx.contract.update({
          where: { id },
          data: { status: 'AWAITING_INITIAL_PAYMENT' },
        });
      }
      await this.audit.record(tx, {
        actorId: actor.id,
        companyId: companyIdOf(actor),
        action: 'CUSTOMER_PAYMENT_RECORDED',
        resource: 'customer_payment',
        resourceId: created.id,
        detail: { contractId: id, amount: money.amount, installmentId: installment.id },
      });
      return created;
    });
    return { payment: this.toPaymentDto(payment), contract: await this.get(actor, id) };
  }

  async approvePayment(actor: AuthUserDto, contractId: string, paymentId: string) {
    if (actor.role !== 'MANAGEMENT' && actor.role !== 'SUPER_ADMIN') {
      throw new DomainError('FORBIDDEN', 'Only Management can approve a customer payment');
    }
    const contract = await this.requireContract(actor, contractId);
    const payment = contract.payments.find((row) => row.id === paymentId);
    if (!payment) throw new DomainError('PAYMENT_NOT_FOUND', 'Payment not found');
    if (payment.recordedById === actor.id) {
      throw new DomainError('SEGREGATION_OF_DUTIES', 'Creator cannot approve own payment');
    }
    if (payment.status !== 'PENDING_APPROVAL') {
      throw new DomainError('PAYMENT_GATE', 'Only a pending payment can be approved');
    }
    const installment = contract.installments.find((row) => row.id === payment.installmentId);
    if (!installment) throw new DomainError('PAYMENT_GATE', 'Payment installment not found');
    const nextPaid = installment.paidAmount.add(payment.amount);
    if (nextPaid.gt(installment.amount)) {
      throw new DomainError('PAYMENT_GATE', 'Payment cannot exceed the remaining installment balance');
    }
    await this.prisma.$transaction(async (tx) => {
      const txn = await tx.financialTransaction.create({
        data: {
          companyId: companyIdOf(actor),
          clientId: contract.clientId,
          contractId: contract.id,
          kind: 'CUSTOMER_RECEIPT',
          amount: payment.amount,
          currency: contract.currency,
          createdById: payment.recordedById,
          approvedById: actor.id,
          postedById: actor.id,
          postedAt: new Date(),
          status: 'POSTED',
          memo: `Customer payment ${payment.id}`,
        },
      });
      const receiptNumber = await this.nextReceiptNumber(tx, companyIdOf(actor));
      await tx.customerPayment.update({
        where: { id: payment.id },
        data: { status: 'POSTED', approvedById: actor.id, financeTxnId: txn.id },
      });
      await tx.receipt.create({
        data: {
          companyId: companyIdOf(actor),
          paymentId: payment.id,
          receiptNumber,
        },
      });
      await tx.contractInstallment.update({
        where: { id: installment.id },
        data: {
          paidAmount: nextPaid,
          status: installmentStatus(installment.amount, nextPaid),
        },
      });
      const first = contract.installments.find((row) => row.sequence === 1) ?? installment;
      const firstPaid = first.id === installment.id ? nextPaid : first.paidAmount;
      let nextStatus = contract.status;
      if (firstPaid.gte(first.amount) && ['CONTRACT_SIGNED', 'AWAITING_INITIAL_PAYMENT'].includes(contract.status)) {
        nextStatus = 'READY_FOR_EXECUTION';
      } else if (contract.status === 'CONTRACT_SIGNED') {
        nextStatus = 'AWAITING_INITIAL_PAYMENT';
      }
      if (nextStatus !== contract.status) {
        await tx.contract.update({ where: { id: contract.id }, data: { status: nextStatus } });
      }
      if (nextStatus === 'READY_FOR_EXECUTION' && contract.status !== 'READY_FOR_EXECUTION') {
        await this.outbox.enqueue(tx, {
          eventType: 'contract.ready_for_execution',
          aggregateType: 'Contract',
          aggregateId: contract.id,
          companyId: companyIdOf(actor),
          payload: { contractId: contract.id, paymentId: payment.id },
        });
      }
      await this.audit.record(tx, {
        actorId: actor.id,
        companyId: companyIdOf(actor),
        action: 'CUSTOMER_PAYMENT_APPROVED',
        resource: 'customer_payment',
        resourceId: payment.id,
        detail: { transactionId: txn.id, receiptNumber },
      });
    });
    return this.get(actor, contractId);
  }

  async listChangeOrders(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    const rows = await this.prisma.changeOrder.findMany({
      where:
        actor.role === 'CLIENT'
          ? { companyId, clientId: actor.clientId ?? '', clientFacing: true }
          : { companyId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.toChangeOrderDto(row));
  }

  async getChangeOrder(actor: AuthUserDto, id: string) {
    const row = await this.requireChangeOrder(actor, id);
    this.assertClientAccess(actor, row.clientId);
    if (actor.role === 'CLIENT' && !row.clientFacing) {
      throw new DomainError('NOT_FOUND', 'Change order not found');
    }
    return this.toChangeOrderDto(row);
  }

  async createChangeOrder(
    actor: AuthUserDto,
    input: { contractId: string; title: string; amountDelta: string; clientFacing?: boolean },
  ) {
    const contract = await this.requireContract(actor, input.contractId);
    const money = Money.from(input.amountDelta, contract.currency);
    const row = await this.prisma.changeOrder.create({
      data: {
        companyId: companyIdOf(actor),
        contractId: contract.id,
        clientId: contract.clientId,
        title: input.title,
        amountDelta: new Prisma.Decimal(money.amount),
        currency: contract.currency,
        clientFacing: input.clientFacing ?? true,
        createdById: actor.id,
        status: 'DRAFT',
      },
    });
    return this.toChangeOrderDto(row);
  }

  async updateChangeOrder(actor: AuthUserDto, id: string, input: { title?: string; amountDelta?: string }) {
    if (actor.role === 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Clients cannot edit staff records');
    }
    const row = await this.requireChangeOrder(actor, id);
    if (row.status !== 'DRAFT') {
      throw new DomainError('CHANGE_ORDER_GATE', 'Only a draft change order can be edited');
    }
    const amount =
      input.amountDelta === undefined
        ? row.amountDelta
        : new Prisma.Decimal(Money.from(input.amountDelta, row.currency).amount);
    const updated = await this.prisma.changeOrder.update({
      where: { id },
      data: {
        title: input.title ?? row.title,
        amountDelta: amount,
      },
    });
    return this.toChangeOrderDto(updated);
  }

  async sendChangeOrder(actor: AuthUserDto, id: string) {
    const row = await this.requireChangeOrder(actor, id);
    if (row.status !== 'DRAFT') {
      throw new DomainError('CHANGE_ORDER_GATE', 'Only a draft change order can be sent');
    }
    const updated = await this.prisma.changeOrder.update({
      where: { id },
      data: { status: row.clientFacing ? 'PENDING_CLIENT' : 'PENDING_APPROVAL' },
    });
    return this.toChangeOrderDto(updated);
  }

  async approveInternalChangeOrder(actor: AuthUserDto, id: string) {
    if (actor.role !== 'MANAGEMENT' && actor.role !== 'SUPER_ADMIN') {
      throw new DomainError('FORBIDDEN', 'Only Management can approve an internal change order');
    }
    const row = await this.requireChangeOrder(actor, id);
    if (row.clientFacing) {
      throw new DomainError('CHANGE_ORDER_GATE', 'Client-facing change orders need a client decision');
    }
    if (row.status !== 'PENDING_APPROVAL') {
      throw new DomainError('CHANGE_ORDER_GATE', 'Change order is not waiting for approval');
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await this.applyApprovedChangeOrder(tx, actor, row, 'APPROVED');
      return next;
    });
    return this.toChangeOrderDto(updated);
  }

  async clientRespondChangeOrder(actor: AuthUserDto, id: string, decision: 'APPROVED' | 'REJECTED') {
    if (actor.role !== 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Only the Client can respond to a client-facing change order');
    }
    const row = await this.requireChangeOrder(actor, id);
    this.assertClientAccess(actor, row.clientId);
    if (!row.clientFacing) throw new DomainError('NOT_FOUND', 'Change order not found');
    if (row.status !== 'PENDING_CLIENT') {
      throw new DomainError('CHANGE_ORDER_GATE', 'Change order is not waiting for the Client');
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      if (decision === 'APPROVED') {
        return this.applyApprovedChangeOrder(tx, actor, row, 'APPROVED');
      }
      const next = await tx.changeOrder.update({
        where: { id },
        data: { status: 'REJECTED' },
      });
      await this.audit.record(tx, {
        actorId: actor.id,
        companyId: companyIdOf(actor),
        action: 'CHANGE_ORDER_REJECTED',
        resource: 'change_order',
        resourceId: id,
      });
      return next;
    });
    return this.toChangeOrderDto(updated);
  }

  private async applyApprovedChangeOrder(
    tx: Prisma.TransactionClient,
    actor: AuthUserDto,
    row: {
      id: string;
      contractId: string;
      clientId: string;
      title: string;
      amountDelta: Prisma.Decimal;
      currency: string;
      appliedAt: Date | null;
    },
    status: 'APPROVED',
  ) {
    const contract = await tx.contract.findFirst({
      where: { id: row.contractId, companyId: companyIdOf(actor) },
      include: { installments: { orderBy: { sequence: 'asc' } } },
    });
    if (!contract) throw new DomainError('CONTRACT_NOT_FOUND', 'Contract not found');
    if (!row.appliedAt) {
      const nextCurrent = contract.currentAmount.add(row.amountDelta);
      if (nextCurrent.lt(0)) {
        throw new DomainError('CHANGE_ORDER_GATE', 'Change order cannot make the contract amount negative');
      }
      await tx.contract.update({
        where: { id: contract.id },
        data: { currentAmount: nextCurrent },
      });
      if (row.amountDelta.gt(0)) {
        const nextSequence = (contract.installments.at(-1)?.sequence ?? 0) + 1;
        await tx.contractInstallment.create({
          data: {
            companyId: companyIdOf(actor),
            contractId: contract.id,
            changeOrderId: row.id,
            sequence: nextSequence,
            label: row.title,
            amount: row.amountDelta,
            dueRule: 'ON_SIGN',
          },
        });
      } else if (row.amountDelta.lt(0)) {
        let remaining = row.amountDelta.abs();
        for (const installment of [...contract.installments].reverse()) {
          if (remaining.lte(0)) break;
          const reducible = installment.amount.sub(installment.paidAmount);
          if (reducible.lte(0)) continue;
          const take = reducible.lt(remaining) ? reducible : remaining;
          const nextAmount = installment.amount.sub(take);
          await tx.contractInstallment.update({
            where: { id: installment.id },
            data: {
              amount: nextAmount,
              status: installmentStatus(nextAmount, installment.paidAmount),
            },
          });
          remaining = remaining.sub(take);
        }
      }
    }
    const next = await tx.changeOrder.update({
      where: { id: row.id },
      data: { status, appliedAt: row.appliedAt ?? new Date() },
    });
    await this.outbox.enqueue(tx, {
      eventType: 'change_order.approved',
      aggregateType: 'ChangeOrder',
      aggregateId: row.id,
      companyId: companyIdOf(actor),
      payload: { changeOrderId: row.id, contractId: row.contractId, amountDelta: row.amountDelta.toFixed(4) },
    });
    await this.audit.record(tx, {
      actorId: actor.id,
      companyId: companyIdOf(actor),
      action: 'CHANGE_ORDER_APPROVED',
      resource: 'change_order',
      resourceId: row.id,
    });
    return next;
  }

  private async nextReceiptNumber(tx: Prisma.TransactionClient, companyId: string) {
    const settings = await tx.companySettings.findUnique({ where: { companyId } });
    const prefix = settings?.documentPrefix ?? 'DW';
    const count = await tx.receipt.count({ where: { companyId } });
    return `${prefix}-RCPT-${String(count + 1).padStart(4, '0')}`;
  }

  private async setStatus(id: string, status: ContractStatus) {
    return this.prisma.contract.update({ where: { id }, data: { status } });
  }

  private async requireContract(actor: AuthUserDto, id: string) {
    const row = await this.prisma.contract.findFirst({
      where: { id, companyId: companyIdOf(actor) },
      include: contractInclude,
    });
    if (!row) throw new DomainError('CONTRACT_NOT_FOUND', 'Contract not found');
    return row;
  }

  private async requireChangeOrder(actor: AuthUserDto, id: string) {
    const row = await this.prisma.changeOrder.findFirst({
      where: { id, companyId: companyIdOf(actor) },
    });
    if (!row) throw new DomainError('CHANGE_ORDER_NOT_FOUND', 'Change order not found');
    return row;
  }

  private assertClientAccess(actor: AuthUserDto, clientId: string) {
    if (actor.role === 'CLIENT' && actor.clientId !== clientId) {
      throw new DomainError('NOT_FOUND', 'Record not found');
    }
  }

  private toContractDto(
    actor: AuthUserDto,
    row: {
      id: string;
      quotationId: string;
      clientId: string;
      status: string;
      currency: string;
      subtotal: Prisma.Decimal;
      taxRate: Prisma.Decimal;
      taxAmount: Prisma.Decimal;
      totalAmount: Prisma.Decimal;
      currentAmount: Prisma.Decimal;
      scopeSummary: string | null;
      paymentSchedule: string | null;
      installments: Array<{
        id: string;
        sequence: number;
        label: string;
        amount: Prisma.Decimal;
        paidAmount: Prisma.Decimal;
        dueRule: string;
        dueDays: number | null;
        status: string;
      }>;
      payments: Array<{
        id: string;
        installmentId: string | null;
        amount: Prisma.Decimal;
        currency: string;
        status: string;
        recordedById: string;
        approvedById: string | null;
        createdAt: Date;
        receipt: { receiptNumber: string; issuedAt: Date } | null;
      }>;
    },
  ) {
    const paid = row.installments.reduce((sum, item) => sum.add(item.paidAmount), new Prisma.Decimal(0));
    const outstanding = row.currentAmount.sub(paid);
    return {
      id: row.id,
      quotationId: row.quotationId,
      clientId: row.clientId,
      status: row.status,
      scopeSummary: row.scopeSummary,
      paymentSchedule: row.paymentSchedule,
      subtotal: moneyJson(row.subtotal, row.currency),
      taxRate: row.taxRate.toFixed(4),
      taxAmount: moneyJson(row.taxAmount, row.currency),
      totalAmount: moneyJson(row.totalAmount, row.currency),
      currentAmount: moneyJson(row.currentAmount, row.currency),
      outstanding: moneyJson(outstanding, row.currency),
      installments: row.installments.map((item) => ({
        id: item.id,
        sequence: item.sequence,
        label: item.label,
        amount: moneyJson(item.amount, row.currency),
        paidAmount: moneyJson(item.paidAmount, row.currency),
        remaining: moneyJson(item.amount.sub(item.paidAmount), row.currency),
        dueRule: item.dueRule,
        dueDays: item.dueDays,
        status: item.status,
      })),
      payments: row.payments
        .filter((payment) => actor.role !== 'CLIENT' || payment.status === 'POSTED')
        .map((payment) => this.toPaymentDto(payment)),
    };
  }

  private toPaymentDto(payment: {
    id: string;
    installmentId: string | null;
    amount: Prisma.Decimal;
    currency: string;
    status: string;
    recordedById?: string;
    approvedById?: string | null;
    createdAt: Date;
    receipt?: { receiptNumber: string; issuedAt: Date } | null;
  }) {
    return {
      id: payment.id,
      installmentId: payment.installmentId,
      amount: moneyJson(payment.amount, payment.currency),
      status: payment.status,
      createdAt: payment.createdAt,
      receiptNumber: payment.receipt?.receiptNumber ?? null,
    };
  }

  private toChangeOrderDto(row: {
    id: string;
    contractId: string;
    clientId: string;
    title: string;
    status: string;
    currency: string;
    amountDelta: Prisma.Decimal;
    clientFacing: boolean;
    appliedAt?: Date | null;
  }) {
    return {
      id: row.id,
      contractId: row.contractId,
      clientId: row.clientId,
      title: row.title,
      status: row.status,
      clientFacing: row.clientFacing,
      appliedAt: row.appliedAt ?? null,
      amountDelta: moneyJson(row.amountDelta, row.currency),
    };
  }
}
