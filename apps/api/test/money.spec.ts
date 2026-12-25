import { Money } from '@dawood/shared-kernel';

describe('Money', () => {
  it('adds decimal strings without float drift', () => {
    const a = Money.from('10.1000', 'EGP');
    const b = Money.from('0.2000', 'EGP');
    expect(a.add(b).amount).toBe('10.3000');
  });
});
