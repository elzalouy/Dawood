import { PrismaClient } from "@prisma/client";
import { SalesService } from "../src/modules/sales/sales.service";
import { ContractsService } from "../src/modules/contracts/contracts.service";
import { FinanceService } from "../src/modules/finance/finance.service";
import { OutboxService } from "../src/shared/outbox.service";
import { AuditService } from "../src/shared/audit.service";
import { DAWOOD_COMPANY_ID } from "../src/common/tenant";
import { Money } from "@dawood/shared-kernel";

const prisma = new PrismaClient();

const management = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "management@dawood.local",
  fullName: "Local Management",
  role: "MANAGEMENT" as const,
  clientId: null,
  companyId: DAWOOD_COMPANY_ID,
};

const finance = {
  id: "00000000-0000-4000-8000-000000000002",
  email: "finance@dawood.local",
  fullName: "Local Accountant",
  role: "FINANCE_ACCOUNTANT" as const,
  clientId: null,
  companyId: DAWOOD_COMPANY_ID,
};

describe("Money correctness", () => {
  const sales = new SalesService(prisma as never);
  const contracts = new ContractsService(
    prisma as never,
    new OutboxService(),
    new AuditService(prisma as never),
  );
  const financeService = new FinanceService(prisma as never);
  const created: {
    quotationIds: string[];
    contractIds: string[];
    designIds: string[];
    propertyIds: string[];
    customerIds: string[];
  } = {
    quotationIds: [],
    contractIds: [],
    designIds: [],
    propertyIds: [],
    customerIds: [],
  };

  afterAll(async () => {
    await prisma.companySettings.update({
      where: { companyId: DAWOOD_COMPANY_ID },
      data: { vatRate: "0.14" },
    });
    await prisma.receipt.deleteMany({
      where: { payment: { contractId: { in: created.contractIds } } },
    });
    await prisma.customerPayment.deleteMany({
      where: { contractId: { in: created.contractIds } },
    });
    await prisma.contractInstallment.deleteMany({
      where: { contractId: { in: created.contractIds } },
    });
    await prisma.financialTransaction.deleteMany({
      where: { contractId: { in: created.contractIds } },
    });
    await prisma.changeOrder.deleteMany({
      where: { contractId: { in: created.contractIds } },
    });
    await prisma.contract.deleteMany({
      where: { id: { in: created.contractIds } },
    });
    await prisma.quotationPaymentTerm.deleteMany({
      where: { quotationId: { in: created.quotationIds } },
    });
    await prisma.boqItem.deleteMany({
      where: { quotationId: { in: created.quotationIds } },
    });
    await prisma.quotation.deleteMany({
      where: { id: { in: created.quotationIds } },
    });
    await prisma.designPackage.deleteMany({
      where: { id: { in: created.designIds } },
    });
    await prisma.property.deleteMany({
      where: { id: { in: created.propertyIds } },
    });
    await prisma.customer.deleteMany({
      where: { id: { in: created.customerIds } },
    });
    await prisma.$disconnect();
  });

  async function seedAcceptedQuotation() {
    const customer = await prisma.customer.create({
      data: {
        companyId: DAWOOD_COMPANY_ID,
        fullName: "Money Test Customer",
        phone: "01000000000",
      },
    });
    created.customerIds.push(customer.id);
    const property = await prisma.property.create({
      data: {
        companyId: DAWOOD_COMPANY_ID,
        customerId: customer.id,
        clientId: customer.id,
        name: "Money Test Property",
        address: "Cairo",
      },
    });
    created.propertyIds.push(property.id);
    const design = await prisma.designPackage.create({
      data: {
        companyId: DAWOOD_COMPANY_ID,
        propertyId: property.id,
        clientId: customer.id,
        title: "Money Test Design",
        status: "APPROVED",
        createdById: management.id,
      },
    });
    created.designIds.push(design.id);
    const quotation = await sales.create(management, { designId: design.id });
    created.quotationIds.push(quotation.id);
    await sales.addItem(management, quotation.id, {
      description: "Paint",
      quantity: "10",
      unit: "m2",
      unitSell: "10.0000",
      unitCost: "4.0000",
    });
    await sales.send(management, quotation.id);
    await prisma.quotation.update({
      where: { id: quotation.id },
      data: { status: "ACCEPTED" },
    });
    return { customer, quotationId: quotation.id };
  }

  it("recalculates draft tax from company VAT and keeps historical totals after send", async () => {
    const { quotationId } = await seedAcceptedQuotation();
    const sent = await sales.get(management, quotationId);
    expect(sent.subtotal.amount).toBe("100.0000");
    expect(sent.taxAmount.amount).toBe("14.0000");
    expect(sent.sellTotal.amount).toBe("114.0000");
    await prisma.companySettings.update({
      where: { companyId: DAWOOD_COMPANY_ID },
      data: { vatRate: "0.10" },
    });
    const historical = await sales.get(management, quotationId);
    expect(historical.sellTotal.amount).toBe("114.0000");
    await prisma.companySettings.update({
      where: { companyId: DAWOOD_COMPANY_ID },
      data: { vatRate: "0.14" },
    });
  });

  it("blocks overpay, keeps a partial first payment waiting, and opens execution after the first installment is paid", async () => {
    const { quotationId } = await seedAcceptedQuotation();
    const contract = await contracts.create(management, quotationId);
    created.contractIds.push(contract.id);
    await contracts.prepare(management, contract.id, {
      scopeSummary: "Paint walls",
    });
    await contracts.submit(management, contract.id);
    await contracts.approve(management, contract.id);
    await contracts.sign(management, contract.id);
    const signed = await contracts.get(management, contract.id);
    const first = signed.installments[0];
    await expect(
      contracts.recordPayment(finance, contract.id, { amount: "9999.0000" }),
    ).rejects.toMatchObject({
      code: "PAYMENT_GATE",
    });
    const partial = await contracts.recordPayment(finance, contract.id, {
      amount: "10.0000",
    });
    expect(partial.contract.status).toBe("AWAITING_INITIAL_PAYMENT");
    await contracts.approvePayment(management, contract.id, partial.payment.id);
    const waiting = await contracts.get(management, contract.id);
    expect(waiting.status).toBe("AWAITING_INITIAL_PAYMENT");
    expect(waiting.installments[0].status).toBe("PARTIAL");
    const rest = Money.from(first.remaining.amount, "EGP").subtract(
      Money.from("10.0000", "EGP"),
    );
    const second = await contracts.recordPayment(finance, contract.id, {
      amount: rest.amount,
      installmentId: first.id,
    });
    await contracts.approvePayment(management, contract.id, second.payment.id);
    const ready = await contracts.get(management, contract.id);
    expect(ready.status).toBe("READY_FOR_EXECUTION");
    expect(ready.installments[0].status).toBe("PAID");
    expect(ready.payments.some((row) => row.receiptNumber)).toBe(true);
  });

  it("updates contract obligations only after change-order approval", async () => {
    const { quotationId } = await seedAcceptedQuotation();
    const contract = await contracts.create(management, quotationId);
    created.contractIds.push(contract.id);
    const original = contract.totalAmount.amount;
    const change = await contracts.createChangeOrder(management, {
      contractId: contract.id,
      title: "Extra sockets",
      amountDelta: "20.0000",
      clientFacing: false,
    });
    const before = await contracts.get(management, contract.id);
    expect(before.currentAmount.amount).toBe(original);
    await contracts.sendChangeOrder(management, change.id);
    const pending = await contracts.get(management, contract.id);
    expect(pending.currentAmount.amount).toBe(original);
    await contracts.approveInternalChangeOrder(management, change.id);
    const after = await contracts.get(management, contract.id);
    expect(after.totalAmount.amount).toBe(original);
    expect(after.currentAmount.amount).toBe("134.0000");
    expect(
      after.installments.some((row) => row.label === "Extra sockets"),
    ).toBe(true);
  });

  it("keeps posted finance rows immutable and blocks the creator from approving", async () => {
    const draft = await financeService.post(finance, {
      kind: "EXPENSE",
      amount: "25.0000",
      memo: "Phase 2 test",
    });
    expect(draft.status).toBe("DRAFT");
    await financeService.submit(finance, draft.id);
    await expect(
      financeService.approve(finance, draft.id),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    const posted = await financeService.approve(management, draft.id);
    expect(posted.status).toBe("POSTED");
    expect(() => financeService.editPosted()).toThrow();
    const reversal = await financeService.reverse(finance, draft.id);
    expect(reversal.status).toBe("PENDING_APPROVAL");
    await financeService.approve(management, reversal.id);
    const original = await prisma.financialTransaction.findUniqueOrThrow({
      where: { id: draft.id },
    });
    expect(original.status).toBe("REVERSED");
    expect(original.amount.toFixed(4)).toBe("25.0000");
    await prisma.financialTransaction.deleteMany({
      where: { id: { in: [draft.id, reversal.id] } },
    });
  });
});
