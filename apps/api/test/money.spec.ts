import { Money } from '@dawood/shared-kernel';
import { Prisma } from '@prisma/client';
import { splitByPercents, taxBreakdown } from '../src/common/money';

describe('Money', () => {
  it('adds decimal strings without float drift', () => {
    const a = Money.from('10.1000', 'EGP');
    const b = Money.from('0.2000', 'EGP');
    expect(a.add(b).amount).toBe('10.3000');
  });

  it('applies a tax rate with 4 decimal places', () => {
    expect(Money.from('100.0000', 'EGP').mulRate('0.1400').amount).toBe('14.0000');
    expect(Money.from('10.1000', 'EGP').mulRate('0.1400').amount).toBe('1.4140');
  });
});

describe('Tax and installments', () => {
  it('builds quotation totals from subtotal and VAT', () => {
    const totals = taxBreakdown(new Prisma.Decimal('100.0000'), '0.1400', 'EGP');
    expect(totals.subtotal.toFixed(4)).toBe('100.0000');
    expect(totals.taxAmount.toFixed(4)).toBe('14.0000');
    expect(totals.sellTotal.toFixed(4)).toBe('114.0000');
  });

  it('puts the remainder on the last installment', () => {
    const amounts = splitByPercents(
      new Prisma.Decimal('100.0000'),
      [new Prisma.Decimal('30'), new Prisma.Decimal('70')],
      'EGP',
    );
    expect(amounts[0].toFixed(4)).toBe('30.0000');
    expect(amounts[1].toFixed(4)).toBe('70.0000');
    expect(amounts[0].add(amounts[1]).toFixed(4)).toBe('100.0000');
  });
});
