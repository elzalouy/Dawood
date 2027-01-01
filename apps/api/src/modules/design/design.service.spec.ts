import { DesignService } from './design.service';

describe('DesignService client submit', () => {
  it('rejects client submit from DRAFT', async () => {
    const prisma = {
      designPackage: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'design-1',
          companyId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          status: 'DRAFT',
          clientId: 'cust-1',
        }),
      },
      $transaction: jest.fn(),
    };
    const service = new DesignService(prisma as never, { enqueue: jest.fn() } as never, { record: jest.fn() } as never);
    await expect(
      service.submitClient(
        {
          id: 'u1',
          email: 'd@x',
          fullName: 'D',
          role: 'INTERIOR_DESIGN_ENGINEER',
          clientId: null,
          companyId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        },
        'design-1',
      ),
    ).rejects.toMatchObject({ code: 'DESIGN_GATE' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
