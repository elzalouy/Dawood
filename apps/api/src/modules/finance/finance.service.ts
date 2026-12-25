import { Injectable } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError, Money } from '@dawood/shared-kernel';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class FinanceService {
  constructor(private readonly prisma: PrismaService) {}

  async list(actor: AuthUserDto) {
    const rows = await this.prisma.financialTransaction.findMany({
      where: actor.role === 'CLIENT' ? { clientId: actor.clientId ?? '' } : undefined,
      orderBy: { postedAt: 'desc' },
    });
    return rows.map((row) => ({
      id: row.id,
      clientId: row.clientId,
      kind: row.kind,
      status: row.status,
      amount: { amount: row.amount.toFixed(4), currency: row.currency },
      reversesId: row.reversesId,
      postedAt: row.postedAt,
      memo: actor.role === 'CLIENT' ? undefined : row.memo,
    }));
  }

  async post(actor: AuthUserDto, input: { kind: string; amount: string; clientId?: string; memo?: string }) {
    const money = Money.from(input.amount, 'EGP');
    const row = await this.prisma.financialTransaction.create({
      data: {
        kind: input.kind,
        amount: new Prisma.Decimal(money.amount),
        clientId: input.clientId,
        memo: input.memo,
        postedById: actor.id,
        status: 'POSTED',
      },
    });
    return {
      id: row.id,
      kind: row.kind,
      status: row.status,
      amount: { amount: row.amount.toFixed(4), currency: row.currency },
    };
  }

  editPosted(): never {
    throw new DomainError('FINANCE_GATE', 'A posted financial transaction cannot be edited. Use a reversal.');
  }

  async reverse(actor: AuthUserDto, id: string) {
    const original = await this.prisma.financialTransaction.findUnique({ where: { id } });
    if (!original) throw new DomainError('FINANCE_NOT_FOUND', 'Transaction not found');
    if (original.status !== 'POSTED') {
      throw new DomainError('FINANCE_GATE', 'Only a posted transaction can be reversed');
    }
    const existing = await this.prisma.financialTransaction.findFirst({
      where: { reversesId: original.id },
    });
    if (existing) {
      throw new DomainError('FINANCE_GATE', 'This transaction already has a reversal');
    }
    return this.prisma.financialTransaction.create({
      data: {
        kind: 'REVERSAL',
        amount: original.amount.negated(),
        currency: original.currency,
        clientId: original.clientId,
        contractId: original.contractId,
        reversesId: original.id,
        postedById: actor.id,
        memo: `Reversal of ${original.id}`,
        status: 'POSTED',
      },
    });
  }
}
