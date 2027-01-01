import { DomainError } from '@dawood/shared-kernel';
import { assertTenant, companyIdOf } from './tenant';

describe('tenant helpers', () => {
  const actor = {
    id: 'u1',
    email: 'a@b.c',
    fullName: 'A',
    role: 'MANAGEMENT' as const,
    clientId: null,
    companyId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  };

  it('reads company id from the authenticated membership context', () => {
    expect(companyIdOf(actor)).toBe(actor.companyId);
  });

  it('rejects a missing company context', () => {
    expect(() => companyIdOf({ ...actor, companyId: '' })).toThrow(DomainError);
  });

  it('treats a record from another company as not found', () => {
    expect(() =>
      assertTenant(actor, { companyId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' }, 'NOT_FOUND', 'Record not found'),
    ).toThrow(DomainError);
  });
});
