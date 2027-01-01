import { DomainError, Money } from '@dawood/shared-kernel';
import { Prisma } from '@prisma/client';

export const FINANCE_KINDS = [
  'CUSTOMER_RECEIPT',
  'SUPPLIER_PAYMENT',
  'WORKER_PAYMENT',
  'EXPENSE',
  'REVERSAL',
] as const;

export type FinanceKind = (typeof FINANCE_KINDS)[number];

export function moneyJson(amount: Prisma.Decimal | string, currency: string) {
  const value = typeof amount === 'string' ? amount : amount.toFixed(4);
  return { amount: Money.from(value, currency).amount, currency };
}

export function toDecimal(amount: string, currency: string): Prisma.Decimal {
  return new Prisma.Decimal(Money.from(amount, currency).amount);
}

export function taxBreakdown(subtotal: Prisma.Decimal, taxRate: string, currency: string) {
  const sub = Money.from(subtotal.toFixed(4), currency);
  const tax = sub.mulRate(Money.from(taxRate, currency).amount);
  const total = sub.add(tax);
  return {
    subtotal: new Prisma.Decimal(sub.amount),
    taxRate: new Prisma.Decimal(Money.from(taxRate, currency).amount),
    taxAmount: new Prisma.Decimal(tax.amount),
    sellTotal: new Prisma.Decimal(total.amount),
  };
}

export function splitByPercents(
  total: Prisma.Decimal,
  percents: Prisma.Decimal[],
  currency: string,
): Prisma.Decimal[] {
  if (percents.length === 0) {
    throw new DomainError('PAYMENT_TERMS_GATE', 'At least one payment term is required');
  }
  const amounts: Prisma.Decimal[] = [];
  let allocated = new Prisma.Decimal(0);
  for (let i = 0; i < percents.length; i += 1) {
    if (i === percents.length - 1) {
      amounts.push(total.sub(allocated));
      break;
    }
    const share = new Prisma.Decimal(
      Money.from(total.toFixed(4), currency).mulRate(percents[i].div(100).toFixed(4)).amount,
    );
    amounts.push(share);
    allocated = allocated.add(share);
  }
  return amounts;
}

export function installmentStatus(amount: Prisma.Decimal, paidAmount: Prisma.Decimal) {
  if (paidAmount.lte(0)) return 'PENDING' as const;
  if (paidAmount.gte(amount)) return 'PAID' as const;
  return 'PARTIAL' as const;
}

export function assertFinanceKind(kind: string): asserts kind is FinanceKind {
  if (!FINANCE_KINDS.includes(kind as FinanceKind)) {
    throw new DomainError(
      'FINANCE_GATE',
      'Kind must be CUSTOMER_RECEIPT, SUPPLIER_PAYMENT, WORKER_PAYMENT, EXPENSE, or REVERSAL',
    );
  }
}
