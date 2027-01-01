import { AuthUserDto } from '@dawood/contracts';
import { DomainError } from '@dawood/shared-kernel';

export const DAWOOD_COMPANY_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

export function companyIdOf(actor: AuthUserDto): string {
  if (!actor.companyId) {
    throw new DomainError('FORBIDDEN', 'No active company membership');
  }
  return actor.companyId;
}

export function tenantWhere(actor: AuthUserDto) {
  return { companyId: companyIdOf(actor) };
}

export function assertTenant<T extends { companyId: string }>(
  actor: AuthUserDto,
  row: T | null | undefined,
  code: string,
  message: string,
): T {
  if (!row || row.companyId !== companyIdOf(actor)) {
    throw new DomainError(code, message);
  }
  return row;
}
