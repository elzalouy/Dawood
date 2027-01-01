import { PrismaClient } from '@prisma/client';
import { CustomersService } from '../src/modules/customers/application/customers.service';
import { PropertiesService } from '../src/modules/properties/properties.service';
import { FinanceService } from '../src/modules/finance/finance.service';
import { DAWOOD_COMPANY_ID } from '../src/common/tenant';

const OTHER_COMPANY_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const OTHER_CUSTOMER_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const OTHER_PROPERTY_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

const prisma = new PrismaClient();

const dawoodActor = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'management@dawood.local',
  fullName: 'Local Management',
  role: 'MANAGEMENT' as const,
  clientId: null,
  companyId: DAWOOD_COMPANY_ID,
};

describe('Company isolation', () => {
  beforeAll(async () => {
    await prisma.company.upsert({
      where: { id: OTHER_COMPANY_ID },
      update: { name: 'Other Co', slug: 'other-co', isActive: true },
      create: { id: OTHER_COMPANY_ID, name: 'Other Co', slug: 'other-co' },
    });
    await prisma.customer.upsert({
      where: { id: OTHER_CUSTOMER_ID },
      update: { companyId: OTHER_COMPANY_ID, fullName: 'Other Customer' },
      create: {
        id: OTHER_CUSTOMER_ID,
        companyId: OTHER_COMPANY_ID,
        fullName: 'Other Customer',
        phone: '01099999999',
      },
    });
    await prisma.property.upsert({
      where: { id: OTHER_PROPERTY_ID },
      update: { companyId: OTHER_COMPANY_ID },
      create: {
        id: OTHER_PROPERTY_ID,
        companyId: OTHER_COMPANY_ID,
        customerId: OTHER_CUSTOMER_ID,
        clientId: OTHER_CUSTOMER_ID,
        name: 'Other Property',
        address: 'Alexandria',
      },
    });
  });

  afterAll(async () => {
    await prisma.property.deleteMany({ where: { companyId: OTHER_COMPANY_ID } });
    await prisma.customer.deleteMany({ where: { companyId: OTHER_COMPANY_ID } });
    await prisma.company.deleteMany({ where: { id: OTHER_COMPANY_ID } });
    await prisma.$disconnect();
  });

  it('hides another company customer from list and get', async () => {
    const customers = new CustomersService(prisma as never, { record: jest.fn() } as never, { enqueue: jest.fn() } as never);
    const listed = await customers.listCustomers(dawoodActor);
    expect(listed.some((row) => row.id === OTHER_CUSTOMER_ID)).toBe(false);
    await expect(customers.getCustomer(dawoodActor, OTHER_CUSTOMER_ID)).rejects.toMatchObject({
      code: 'CUSTOMER_NOT_FOUND',
    });
  });

  it('hides another company property from list and get', async () => {
    const properties = new PropertiesService(prisma as never);
    const listed = await properties.list(dawoodActor);
    expect(listed.some((row) => row.id === OTHER_PROPERTY_ID)).toBe(false);
    await expect(properties.get(dawoodActor, OTHER_PROPERTY_ID)).rejects.toMatchObject({
      code: 'PROPERTY_NOT_FOUND',
    });
  });

  it('does not post finance against another company customer', async () => {
    const finance = new FinanceService(prisma as never);
    await expect(
      finance.post(dawoodActor, { kind: 'ADJUSTMENT', amount: '10.0000', clientId: OTHER_CUSTOMER_ID }),
    ).rejects.toMatchObject({ code: 'CUSTOMER_NOT_FOUND' });
  });
});
