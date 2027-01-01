import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError, Money } from '@dawood/shared-kernel';
import { ContractStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { OutboxService } from '../../shared/outbox.service';
import { AuditService } from '../../shared/audit.service';

@Injectable()
export class ContractsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
    private readonly audit: AuditService,
  ) {}

  async list(actor: AuthUserDto) {
    const rows = await this.prisma.contract.findMany({
      where: actor.role === 'CLIENT' ? { clientId: actor.clientId ?? '' } : undefined,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.toContractDto(actor, row));
  }

  async get(actor: AuthUserDto, id: string) {
    const row = await this.requireContract(id);
    this.assertClientAccess(actor, row.clientId);
    return this.toContractDto(actor, row);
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

  async update(actor: AuthUserDto, id: string, input: { scopeSummary?: string; paymentSchedule?: string }) {
    if (actor.role === 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Clients cannot edit staff records');
    }
    const contract = await this.requireContract(id);
    if (contract.status !== 'DRAFT') {
      throw new DomainError('CONTRACT_GATE', 'Only a draft contract can be edited');
    }
    const updated = await this.prisma.contract.update({
      where: { id },
      data: {
        scopeSummary: input.scopeSummary === undefined ? contract.scopeSummary : input.scopeSummary,
        paymentSchedule: input.paymentSchedule === undefined ? contract.paymentSchedule : input.paymentSchedule,
      },
    });
    return this.toContractDto(actor, updated);
  }

  async prepare(id: string, input: { scopeSummary: string; paymentSchedule: string }) {
    const contract = await this.requireContract(id);
    if (contract.status !== 'DRAFT') {
      throw new DomainError('CONTRACT_GATE', 'Only a draft contract can be prepared');
    }
    if (!input.scopeSummary.trim() || !input.paymentSchedule.trim()) {
      throw new DomainError('CONTRACT_GATE', 'Price, scope summary, and payment schedule are required');
    }
    return this.prisma.contract.update({
      where: { id },
      data: { scopeSummary: input.scopeSummary, paymentSchedule: input.paymentSchedule },
    });
  }

  async submit(id: string) {
    const contract = await this.requireContract(id);
    if (contract.status !== 'DRAFT') {
      throw new DomainError('CONTRACT_GATE', 'Only a draft contract can be submitted');
    }
    if (!contract.scopeSummary || !contract.paymentSchedule) {
      throw new DomainError('CONTRACT_GATE', 'PENDING_APPROVAL needs price, scope summary, and payment schedule');
    }
    return this.setStatus(id, 'PENDING_APPROVAL');
  }

  async approve(actor: AuthUserDto, id: string) {
    const contract = await this.requireContract(id);
    if (contract.status !== 'PENDING_APPROVAL') {
      throw new DomainError('CONTRACT_GATE', 'Only Management can approve a pending contract');
    }
    const updated = await this.setStatus(id, 'APPROVED');
    await this.audit.record(this.prisma, {
      actorId: actor.id,
      action: 'CONTRACT_APPROVED',
      resource: 'contract',
      resourceId: id,
    });
    return updated;
  }

  async sign(actor: AuthUserDto, id: string) {
    const contract = await this.requireContract(id);
    if (contract.status !== 'APPROVED') {
      throw new DomainError('CONTRACT_GATE', 'CONTRACT_SIGNED needs APPROVED');
    }
    return this.prisma.$transaction(async (tx) => {
      await tx.contract.update({ where: { id }, data: { status: 'CONTRACT_SIGNED' } });
      const updated = await tx.contract.update({
        where: { id },
        data: { status: 'AWAITING_INITIAL_PAYMENT' },
      });
      await this.outbox.enqueue(tx, {
        eventType: 'contract.signed',
        aggregateType: 'Contract',
        aggregateId: id,
        payload: { contractId: id, clientId: contract.clientId },
      });
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'CONTRACT_SIGNED',
        resource: 'contract',
        resourceId: id,
      });
      return updated;
    });
  }

  async recordInitialPayment(actor: AuthUserDto, id: string, amount: string) {
    if (actor.role !== 'FINANCE_ACCOUNTANT' && actor.role !== 'SUPER_ADMIN') {
      throw new DomainError('FORBIDDEN', 'Only Finance / Accountant records initial payment');
    }
    const contract = await this.requireContract(id);
    if (contract.status !== 'AWAITING_INITIAL_PAYMENT' && contract.status !== 'CONTRACT_SIGNED') {
      throw new DomainError('CONTRACT_GATE', 'Initial payment can be recorded after CONTRACT_SIGNED');
    }
    const money = Money.from(amount, contract.currency);
    return this.prisma.$transaction(async (tx) => {
      const txn = await tx.financialTransaction.create({
        data: {
          clientId: contract.clientId,
          contractId: contract.id,
          kind: 'INITIAL_PAYMENT',
          amount: new Prisma.Decimal(money.amount),
          currency: contract.currency,
          postedById: actor.id,
          status: 'POSTED',
          memo: 'Initial payment',
        },
      });
      const updated = await tx.contract.update({
        where: { id },
        data: { status: 'READY_FOR_EXECUTION' },
      });
      await this.outbox.enqueue(tx, {
        eventType: 'contract.ready_for_execution',
        aggregateType: 'Contract',
        aggregateId: id,
        payload: { contractId: id, paymentId: txn.id },
      });
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'INITIAL_PAYMENT_RECORDED',
        resource: 'contract',
        resourceId: id,
        detail: { transactionId: txn.id, amount: money.amount },
      });
      return { contract: updated, transaction: txn };
    });
  }

  async listChangeOrders(actor: AuthUserDto) {
    const rows = await this.prisma.changeOrder.findMany({
      where: actor.role === 'CLIENT' ? { clientId: actor.clientId ?? '', clientFacing: true } : undefined,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.toChangeOrderDto(row));
  }

  async getChangeOrder(actor: AuthUserDto, id: string) {
    const row = await this.requireChangeOrder(id);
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
    const contract = await this.requireContract(input.contractId);
    const money = Money.from(input.amountDelta, contract.currency);
    const row = await this.prisma.changeOrder.create({
      data: {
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

  async updateChangeOrder(
    actor: AuthUserDto,
    id: string,
    input: { title?: string; amountDelta?: string },
  ) {
    if (actor.role === 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Clients cannot edit staff records');
    }
    const row = await this.requireChangeOrder(id);
    if (row.status !== 'DRAFT') {
      throw new DomainError('CHANGE_ORDER_GATE', 'Only a draft change order can be edited');
    }
    const amount = input.amountDelta === undefined ? row.amountDelta : new Prisma.Decimal(Money.from(input.amountDelta, row.currency).amount);
    const updated = await this.prisma.changeOrder.update({
      where: { id },
      data: {
        title: input.title ?? row.title,
        amountDelta: amount,
      },
    });
    return this.toChangeOrderDto(updated);
  }

  async sendChangeOrder(id: string) {
    const row = await this.requireChangeOrder(id);
    if (row.status !== 'DRAFT') {
      throw new DomainError('CHANGE_ORDER_GATE', 'Only a draft change order can be sent');
    }
    const updated = await this.prisma.changeOrder.update({
      where: { id },
      data: { status: row.clientFacing ? 'PENDING_CLIENT' : 'PENDING_APPROVAL' },
    });
    return this.toChangeOrderDto(updated);
  }

  async clientRespondChangeOrder(actor: AuthUserDto, id: string, decision: 'APPROVED' | 'REJECTED') {
    if (actor.role !== 'CLIENT') {
      throw new DomainError('FORBIDDEN', 'Only the Client can respond to a client-facing change order');
    }
    const row = await this.requireChangeOrder(id);
    this.assertClientAccess(actor, row.clientId);
    if (!row.clientFacing) throw new DomainError('NOT_FOUND', 'Change order not found');
    if (row.status !== 'PENDING_CLIENT') {
      throw new DomainError('CHANGE_ORDER_GATE', 'Change order is not waiting for the Client');
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.changeOrder.update({
        where: { id },
        data: { status: decision },
      });
      if (decision === 'APPROVED') {
        await this.outbox.enqueue(tx, {
          eventType: 'change_order.approved',
          aggregateType: 'ChangeOrder',
          aggregateId: id,
          payload: { changeOrderId: id, contractId: row.contractId, amountDelta: row.amountDelta.toFixed(4) },
        });
      }
      await this.audit.record(tx, {
        actorId: actor.id,
        action: `CHANGE_ORDER_${decision}`,
        resource: 'change_order',
        resourceId: id,
      });
      return next;
    });
    return this.toChangeOrderDto(updated);
  }

  private async setStatus(id: string, status: ContractStatus) {
    return this.prisma.contract.update({ where: { id }, data: { status } });
  }

  private async requireContract(id: string) {
    const row = await this.prisma.contract.findUnique({ where: { id } });
    if (!row) throw new DomainError('CONTRACT_NOT_FOUND', 'Contract not found');
    return row;
  }

  private async requireChangeOrder(id: string) {
    const row = await this.prisma.changeOrder.findUnique({ where: { id } });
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
      totalAmount: Prisma.Decimal;
      scopeSummary: string | null;
      paymentSchedule: string | null;
    },
  ) {
    const base = {
      id: row.id,
      quotationId: row.quotationId,
      clientId: row.clientId,
      status: row.status,
      scopeSummary: row.scopeSummary,
      paymentSchedule: actor.role === 'CLIENT' ? row.paymentSchedule : row.paymentSchedule,
      totalAmount: { amount: row.totalAmount.toFixed(4), currency: row.currency },
    };
    return base;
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
  }) {
    return {
      id: row.id,
      contractId: row.contractId,
      clientId: row.clientId,
      title: row.title,
      status: row.status,
      clientFacing: row.clientFacing,
      amountDelta: { amount: row.amountDelta.toFixed(4), currency: row.currency },
    };
  }
}
