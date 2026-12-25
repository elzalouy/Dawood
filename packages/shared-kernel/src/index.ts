export type CurrencyCode = string;

export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

export class Money {
  private constructor(
    public readonly amount: string,
    public readonly currency: CurrencyCode,
  ) {}

  static from(amount: string, currency: CurrencyCode = 'EGP'): Money {
    if (!/^-?\d+(\.\d{1,4})?$/.test(amount)) {
      throw new DomainError('INVALID_MONEY', 'Amount must be a decimal string with up to 4 places');
    }
    if (!/^[A-Z]{3}$/.test(currency)) {
      throw new DomainError('INVALID_CURRENCY', 'Currency must be a 3-letter ISO code');
    }
    return new Money(normalizeDecimal(amount), currency);
  }

  add(other: Money): Money {
    this.assertSameCurrency(other);
    return Money.from(addDecimal(this.amount, other.amount), this.currency);
  }

  toJSON(): { amount: string; currency: string } {
    return { amount: this.amount, currency: this.currency };
  }

  private assertSameCurrency(other: Money): void {
    if (this.currency !== other.currency) {
      throw new DomainError('CURRENCY_MISMATCH', 'Money math requires the same currency');
    }
  }
}

function normalizeDecimal(value: string): string {
  const negative = value.startsWith('-');
  const raw = negative ? value.slice(1) : value;
  const [whole, fraction = ''] = raw.split('.');
  const padded = (fraction + '0000').slice(0, 4);
  const normalized = `${BigInt(whole).toString()}.${padded}`;
  return negative && normalized !== '0.0000' ? `-${normalized}` : normalized;
}

function addDecimal(a: string, b: string): string {
  const scale = 4;
  const toUnits = (v: string) => {
    const n = Money.from(v).amount;
    const negative = n.startsWith('-');
    const raw = negative ? n.slice(1) : n;
    const [w, f] = raw.split('.');
    const units = BigInt(w) * 10n ** BigInt(scale) + BigInt(f);
    return negative ? -units : units;
  };
  const sum = toUnits(a) + toUnits(b);
  const negative = sum < 0n;
  const abs = negative ? -sum : sum;
  const whole = abs / 10n ** BigInt(scale);
  const frac = (abs % 10n ** BigInt(scale)).toString().padStart(scale, '0');
  return `${negative ? '-' : ''}${whole.toString()}.${frac}`;
}

export type Clock = {
  now(): Date;
};

export const systemClock: Clock = {
  now: () => new Date(),
};

export type DomainEvent = {
  eventId: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  occurredAt: string;
  payload: Record<string, unknown>;
};
