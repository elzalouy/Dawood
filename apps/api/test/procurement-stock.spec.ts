import { PrismaClient } from '@prisma/client';
import { ProcurementService } from '../src/modules/procurement/procurement.service';
import { DAWOOD_COMPANY_ID } from '../src/common/tenant';

const prisma = new PrismaClient();

describe('Procurement and stock', () => {
  const procurement = new ProcurementService(prisma as never);
  const created = {
    purchaseIds: [] as string[],
    stockIds: [] as string[],
    usageIds: [] as string[],
    substitutionIds: [] as string[],
    financeIds: [] as string[],
  };

  let quality: {
    id: string;
    email: string;
    fullName: string;
    role: 'QUALITY_PROCUREMENT_ENGINEER';
    clientId: null;
    companyId: string;
  };
  let management: {
    id: string;
    email: string;
    fullName: string;
    role: 'MANAGEMENT';
    clientId: null;
    companyId: string;
  };
  let finance: {
    id: string;
    email: string;
    fullName: string;
    role: 'FINANCE_ACCOUNTANT';
    clientId: null;
    companyId: string;
  };
  let projectId = '';

  beforeAll(async () => {
    const qualityUser = await prisma.user.findUniqueOrThrow({
      where: { email: 'quality@dawood.local' },
    });
    const managementUser = await prisma.user.findUniqueOrThrow({
      where: { email: 'management@dawood.local' },
    });
    const financeUser = await prisma.user.findUniqueOrThrow({
      where: { email: 'finance@dawood.local' },
    });
    quality = {
      id: qualityUser.id,
      email: qualityUser.email,
      fullName: qualityUser.fullName,
      role: 'QUALITY_PROCUREMENT_ENGINEER',
      clientId: null,
      companyId: DAWOOD_COMPANY_ID,
    };
    management = {
      id: managementUser.id,
      email: managementUser.email,
      fullName: managementUser.fullName,
      role: 'MANAGEMENT',
      clientId: null,
      companyId: DAWOOD_COMPANY_ID,
    };
    finance = {
      id: financeUser.id,
      email: financeUser.email,
      fullName: financeUser.fullName,
      role: 'FINANCE_ACCOUNTANT',
      clientId: null,
      companyId: DAWOOD_COMPANY_ID,
    };
    const project = await prisma.project.findFirst({
      where: { companyId: DAWOOD_COMPANY_ID },
    });
    if (!project) throw new Error('Need a project for usage tests');
    projectId = project.id;
  });

  afterAll(async () => {
    await prisma.materialSubstitution.deleteMany({
      where: { id: { in: created.substitutionIds } },
    });
    await prisma.materialUsage.deleteMany({
      where: { id: { in: created.usageIds } },
    });
    await prisma.financialTransaction.deleteMany({
      where: { purchaseId: { in: created.purchaseIds } },
    });
    await prisma.goodsReceiptLine.deleteMany({
      where: { receipt: { purchaseId: { in: created.purchaseIds } } },
    });
    await prisma.goodsReceipt.deleteMany({
      where: { purchaseId: { in: created.purchaseIds } },
    });
    await prisma.purchaseAmendmentLine.deleteMany({
      where: { amendment: { purchaseId: { in: created.purchaseIds } } },
    });
    await prisma.purchaseAmendment.deleteMany({
      where: { purchaseId: { in: created.purchaseIds } },
    });
    await prisma.purchaseLine.deleteMany({
      where: { purchaseId: { in: created.purchaseIds } },
    });
    await prisma.purchaseRecord.deleteMany({
      where: { id: { in: created.purchaseIds } },
    });
    await prisma.stockMovement.deleteMany({
      where: { stockItemId: { in: created.stockIds } },
    });
    await prisma.stockItem.deleteMany({
      where: { id: { in: created.stockIds } },
    });
    await prisma.$disconnect();
  });

  it('receives in parts, blocks over-receive, and posts one supplier payment', async () => {
    const sku = `PH4-${Date.now()}`;
    const purchase = await procurement.create(quality, {
      projectId,
      lines: [
        {
          sku,
          name: 'Phase 4 tiles',
          unit: 'pcs',
          quantity: '10',
          unitPrice: '12.5000',
        },
      ],
    });
    created.purchaseIds.push(purchase.id);
    expect(purchase.totalAmount).toBe('125.0000');
    await procurement.submit(quality, purchase.id);
    await expect(procurement.approve(quality, purchase.id)).rejects.toMatchObject({
      code: 'SEGREGATION_OF_DUTIES',
    });
    await procurement.approve(management, purchase.id);
    await procurement.pay(finance, purchase.id);
    const payments = await prisma.financialTransaction.findMany({
      where: { purchaseId: purchase.id, kind: 'SUPPLIER_PAYMENT' },
    });
    created.financeIds.push(...payments.map((row) => row.id));
    expect(payments).toHaveLength(1);
    expect(payments[0].amount.toFixed(4)).toBe('125.0000');
    await expect(procurement.pay(finance, purchase.id)).rejects.toMatchObject({
      code: 'PROCUREMENT_GATE',
    });

    const lineId = purchase.lines[0].id;
    const first = await procurement.receive(quality, purchase.id, {
      lines: [{ purchaseLineId: lineId, quantity: '4' }],
    });
    await expect(
      procurement.receive(quality, purchase.id, {
        lines: [{ purchaseLineId: lineId, quantity: '7' }],
      }),
    ).rejects.toMatchObject({ code: 'PROCUREMENT_GATE' });

    await procurement.inspectReceipt(quality, first.id, {
      lines: [
        {
          receiptLineId: first.lines[0].id,
          acceptedQty: '4',
          rejectedQty: '0',
        },
      ],
    });
    const partial = await prisma.purchaseRecord.findUniqueOrThrow({
      where: { id: purchase.id },
    });
    expect(partial.status).toBe('PARTIALLY_RECEIVED');
    const stock = await prisma.stockItem.findUniqueOrThrow({
      where: { companyId_sku: { companyId: DAWOOD_COMPANY_ID, sku } },
    });
    created.stockIds.push(stock.id);
    expect(stock.quantity.toFixed(4)).toBe('4.0000');

    const second = await procurement.receive(quality, purchase.id, {
      lines: [{ purchaseLineId: lineId, quantity: '6' }],
    });
    await procurement.inspectReceipt(quality, second.id, {
      lines: [
        {
          receiptLineId: second.lines[0].id,
          acceptedQty: '6',
          rejectedQty: '0',
        },
      ],
    });
    const received = await prisma.purchaseRecord.findUniqueOrThrow({
      where: { id: purchase.id },
    });
    expect(received.status).toBe('RECEIVED');

    const amendment = await procurement.createAmendment(quality, purchase.id, {
      reason: 'Need two extra tiles',
      lines: [{ purchaseLineId: lineId, extraQuantity: '2' }],
    });
    await expect(procurement.approveAmendment(quality, amendment.id)).rejects.toMatchObject({
      code: 'SEGREGATION_OF_DUTIES',
    });
    await procurement.approveAmendment(management, amendment.id);
    const amended = await prisma.purchaseLine.findUniqueOrThrow({ where: { id: lineId } });
    expect(amended.quantity.toFixed(4)).toBe('12.0000');
  });

  it('records usage without a finance row and needs substitution approval', async () => {
    const fromSku = `PH4-FROM-${Date.now()}`;
    const toSku = `PH4-TO-${Date.now()}`;
    const fromItem = await procurement.createStock(quality, {
      sku: fromSku,
      name: 'Original board',
      quantity: '5',
      unit: 'pcs',
    });
    const toItem = await procurement.createStock(quality, {
      sku: toSku,
      name: 'Substitute board',
      quantity: '5',
      unit: 'pcs',
    });
    created.stockIds.push(fromItem.id, toItem.id);
    const financeBefore = await prisma.financialTransaction.count({
      where: { companyId: DAWOOD_COMPANY_ID },
    });
    const usage = await procurement.recordUsage(quality, {
      projectId,
      stockItemId: fromItem.id,
      quantity: '2',
      notes: 'Site use',
    });
    created.usageIds.push(usage.id);
    const afterUsage = await prisma.stockItem.findUniqueOrThrow({
      where: { id: fromItem.id },
    });
    expect(afterUsage.quantity.toFixed(4)).toBe('3.0000');
    const financeAfter = await prisma.financialTransaction.count({
      where: { companyId: DAWOOD_COMPANY_ID },
    });
    expect(financeAfter).toBe(financeBefore);

    const substitution = await procurement.requestSubstitution(quality, {
      projectId,
      fromStockItemId: fromItem.id,
      toStockItemId: toItem.id,
      quantity: '1',
      reason: 'Original board is delayed',
    });
    created.substitutionIds.push(substitution.id);
    await expect(
      procurement.decideSubstitution(quality, substitution.id, 'APPROVED'),
    ).rejects.toMatchObject({ code: 'SEGREGATION_OF_DUTIES' });
    const approved = await procurement.decideSubstitution(
      management,
      substitution.id,
      'APPROVED',
    );
    expect(approved.status).toBe('APPROVED');
  });
});
