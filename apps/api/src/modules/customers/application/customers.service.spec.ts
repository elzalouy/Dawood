import { DomainError } from '@dawood/shared-kernel';
import { CustomersService } from './customers.service';

describe('CustomersService lead gates', () => {
  const actor = {
    id: 'actor-1',
    email: 'management@dawood.local',
    fullName: 'Management',
    role: 'MANAGEMENT' as const,
    clientId: null,
    companyId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  };

  function build(lead: Record<string, unknown>, inspection: unknown = null) {
    const prisma = {
      lead: {
        findFirst: jest.fn().mockResolvedValue(lead),
        update: jest.fn().mockImplementation(async ({ data }) => ({ ...lead, ...data })),
      },
      siteInspection: {
        findFirst: jest.fn().mockResolvedValue(inspection),
      },
      property: { findFirst: jest.fn() },
      designPackage: { findFirst: jest.fn() },
      $transaction: jest.fn(),
    };
    const service = new CustomersService(prisma as never, { record: jest.fn() } as never, { enqueue: jest.fn() } as never);
    return { service, prisma };
  }

  it('links a customer before site visit completion and still needs that customer inspection', async () => {
    const lead = {
      id: 'lead-1',
      companyId: actor.companyId,
      status: 'SITE_VISIT_SCHEDULED',
      customerId: null,
      siteAddress: 'Maadi',
      fullName: 'Nour',
      phone: '0101',
      email: null,
      rejectReason: null,
    };
    const prisma = {
      lead: {
        findFirst: jest.fn().mockResolvedValue(lead),
        update: jest.fn().mockImplementation(async ({ data }) => ({ ...lead, ...data, customerId: data.customerId ?? 'cust-new' })),
      },
      customer: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'cust-new' }),
      },
      siteInspection: { findFirst: jest.fn().mockResolvedValue(null) },
      property: { findFirst: jest.fn() },
      designPackage: { findFirst: jest.fn() },
      $transaction: jest.fn().mockImplementation(async (fn) => fn(prisma)),
    };
    const service = new CustomersService(prisma as never, { record: jest.fn() } as never, { enqueue: jest.fn() } as never);
    await expect(service.changeLeadStatus(actor, 'lead-1', 'SITE_VISIT_COMPLETED')).rejects.toMatchObject({
      code: 'LEAD_GATE',
    });
    expect(prisma.customer.create).toHaveBeenCalled();
    expect(prisma.siteInspection.findFirst).toHaveBeenCalledWith({
      where: { companyId: actor.companyId, status: 'COMPLETED', property: { customerId: 'cust-new' } },
    });
  });

  it('rejects site visit completion when that customer has no completed inspection', async () => {
    const { service, prisma } = build(
      {
        id: 'lead-1',
        companyId: actor.companyId,
        status: 'SITE_VISIT_SCHEDULED',
        customerId: 'cust-1',
        siteAddress: 'Maadi',
      },
      null,
    );
    await expect(service.changeLeadStatus(actor, 'lead-1', 'SITE_VISIT_COMPLETED')).rejects.toMatchObject({
      code: 'LEAD_GATE',
    });
    expect(prisma.siteInspection.findFirst).toHaveBeenCalledWith({
      where: { companyId: actor.companyId, status: 'COMPLETED', property: { customerId: 'cust-1' } },
    });
  });
});
