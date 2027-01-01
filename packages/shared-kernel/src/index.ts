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

  subtract(other: Money): Money {
    this.assertSameCurrency(other);
    return Money.from(addDecimal(this.amount, negateDecimal(other.amount)), this.currency);
  }

  mulRate(rate: string): Money {
    if (!/^-?\d+(\.\d{1,4})?$/.test(rate)) {
      throw new DomainError('INVALID_MONEY', 'Rate must be a decimal string with up to 4 places');
    }
    return Money.from(mulDecimal(this.amount, normalizeDecimal(rate)), this.currency);
  }

  cmp(other: Money): number {
    this.assertSameCurrency(other);
    const left = toUnits(this.amount);
    const right = toUnits(other.amount);
    if (left === right) return 0;
    return left > right ? 1 : -1;
  }

  isPositive(): boolean {
    return toUnits(this.amount) > 0n;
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

function toUnits(v: string): bigint {
  const scale = 4;
  const n = Money.from(v).amount;
  const negative = n.startsWith('-');
  const raw = negative ? n.slice(1) : n;
  const [w, f] = raw.split('.');
  const units = BigInt(w) * 10n ** BigInt(scale) + BigInt(f);
  return negative ? -units : units;
}

function fromUnits(units: bigint): string {
  const scale = 4;
  const negative = units < 0n;
  const abs = negative ? -units : units;
  const whole = abs / 10n ** BigInt(scale);
  const frac = (abs % 10n ** BigInt(scale)).toString().padStart(scale, '0');
  return `${negative ? '-' : ''}${whole.toString()}.${frac}`;
}

function addDecimal(a: string, b: string): string {
  return fromUnits(toUnits(a) + toUnits(b));
}

function negateDecimal(value: string): string {
  return fromUnits(-toUnits(value));
}

function mulDecimal(amount: string, rate: string): string {
  const product = toUnits(amount) * toUnits(rate);
  const scale = 10n ** 4n;
  const half = scale / 2n;
  const rounded = product >= 0n ? (product + half) / scale : (product - half) / scale;
  return fromUnits(rounded);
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
