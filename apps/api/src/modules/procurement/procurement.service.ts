import { Injectable } from "@nestjs/common";
import { AuthUserDto } from "@dawood/contracts";
import { DomainError, Money } from "@dawood/shared-kernel";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { companyIdOf } from "../../common/tenant";

type PurchaseLineInput = {
  sku: string;
  name: string;
  unit: string;
  quantity: string;
  unitPrice: string;
};

const purchaseInclude = {
  lines: { orderBy: { sequence: "asc" as const } },
  receipts: {
    orderBy: { createdAt: "desc" as const },
    include: { lines: true },
  },
  amendments: {
    orderBy: { createdAt: "desc" as const },
    include: { lines: true },
  },
};

@Injectable()
export class ProcurementService {
  constructor(private readonly prisma: PrismaService) {}

  lookupSuppliers(actor: AuthUserDto) {
    return this.prisma.supplier.findMany({
      where: { companyId: companyIdOf(actor) },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    });
  }

  async list(actor: AuthUserDto) {
    const companyId = companyIdOf(actor);
    const rows = await this.prisma.purchaseRecord.findMany({
      where: { companyId },
      include: purchaseInclude,
      orderBy: { createdAt: "desc" },
    });
    return Promise.all(
      rows.map(async (row) =>
        this.toPurchaseDto(row, await this.pendingQtyByLine(companyId, row.id)),
      ),
    );
  }

  async create(
    actor: AuthUserDto,
    input: {
      totalAmount?: string;
      supplierId?: string;
      projectId?: string;
      lines?: PurchaseLineInput[];
    },
  ) {
    const companyId = companyIdOf(actor);
    let clientId: string | undefined;
    if (input.projectId) {
      const project = await this.prisma.project.findFirst({
        where: { id: input.projectId, companyId },
      });
      if (!project)
        throw new DomainError("PROJECT_NOT_FOUND", "Project not found");
      clientId = project.clientId;
    }
    if (input.supplierId) {
      const supplier = await this.prisma.supplier.findFirst({
        where: { id: input.supplierId, companyId },
      });
      if (!supplier) throw new DomainError("NOT_FOUND", "Supplier not found");
    }
    const lines = this.normalizeLines(input);
    const totalAmount = lines.reduce(
      (sum, line) => sum.add(line.lineTotal),
      new Prisma.Decimal(0),
    );
    const created = await this.prisma.purchaseRecord.create({
      data: {
        companyId,
        totalAmount,
        supplierId: input.supplierId,
        projectId: input.projectId,
        clientId,
        createdById: actor.id,
        status: "DRAFT",
        lines: {
          create: lines.map((line, index) => ({
            companyId,
            sequence: index + 1,
            sku: line.sku,
            name: line.name,
            unit: line.unit,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            lineTotal: line.lineTotal,
          })),
        },
      },
      include: purchaseInclude,
    });
    return this.toPurchaseDto(created);
  }

  async update(
    actor: AuthUserDto,
    id: string,
    input: { totalAmount?: string; lines?: PurchaseLineInput[] },
  ) {
    const row = await this.require(actor, id);
    if (row.status !== "DRAFT") {
      throw new DomainError(
        "PROCUREMENT_GATE",
        "Only draft records can be edited",
      );
    }
    const companyId = companyIdOf(actor);
    if (input.lines?.length) {
      const lines = this.normalizeLines({ lines: input.lines });
      const totalAmount = lines.reduce(
        (sum, line) => sum.add(line.lineTotal),
        new Prisma.Decimal(0),
      );
      await this.prisma.$transaction(async (tx) => {
        await tx.purchaseLine.deleteMany({
          where: { purchaseId: id, companyId },
        });
        await tx.purchaseRecord.update({
          where: { id },
          data: {
            totalAmount,
            lines: {
              create: lines.map((line, index) => ({
                companyId,
                sequence: index + 1,
                sku: line.sku,
                name: line.name,
                unit: line.unit,
                quantity: line.quantity,
                unitPrice: line.unitPrice,
                lineTotal: line.lineTotal,
              })),
            },
          },
        });
      });
    } else if (input.totalAmount) {
      const money = Money.from(input.totalAmount, row.currency);
      await this.prisma.purchaseRecord.update({
        where: { id },
        data: { totalAmount: new Prisma.Decimal(money.amount) },
      });
    }
    return this.getPurchase(actor, id);
  }

  async submit(actor: AuthUserDto, id: string) {
    const row = await this.require(actor, id);
    if (row.status !== "DRAFT")
      throw new DomainError(
        "PROCUREMENT_GATE",
        "Only draft records can be submitted",
      );
    const lines = await this.prisma.purchaseLine.count({
      where: { purchaseId: id },
    });
    if (lines === 0)
      throw new DomainError(
        "PROCUREMENT_GATE",
        "A purchase needs at least one line",
      );
    await this.prisma.purchaseRecord.update({
      where: { id },
      data: { status: "PENDING_APPROVAL" },
    });
    return this.getPurchase(actor, id);
  }

  async approve(actor: AuthUserDto, id: string) {
    const row = await this.require(actor, id);
    if (row.createdById === actor.id) {
      throw new DomainError(
        "SEGREGATION_OF_DUTIES",
        "Creator cannot approve own transaction",
      );
    }
    if (row.status !== "PENDING_APPROVAL") {
      throw new DomainError(
        "PROCUREMENT_GATE",
        "Record is not pending approval",
      );
    }
    await this.prisma.purchaseRecord.update({
      where: { id },
      data: { status: "APPROVED", approvedById: actor.id },
    });
    return this.getPurchase(actor, id);
  }

  async pay(actor: AuthUserDto, id: string) {
    const row = await this.require(actor, id);
    if (row.createdById === actor.id) {
      throw new DomainError(
        "SEGREGATION_OF_DUTIES",
        "Creator cannot pay own transaction",
      );
    }
    if (row.status !== "APPROVED") {
      throw new DomainError(
        "PROCUREMENT_GATE",
        "Payment needs an approved record",
      );
    }
    const existingPay = await this.prisma.financialTransaction.findFirst({
      where: {
        companyId: companyIdOf(actor),
        purchaseId: row.id,
        kind: "SUPPLIER_PAYMENT",
        status: { not: "REVERSED" },
      },
    });
    if (existingPay) {
      throw new DomainError(
        "PROCUREMENT_GATE",
        "This purchase already has a supplier payment",
      );
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.purchaseRecord.update({
        where: { id },
        data: { paidById: actor.id, status: "ORDERED" },
      });
      await tx.financialTransaction.create({
        data: {
          companyId: companyIdOf(actor),
          clientId: row.clientId,
          purchaseId: row.id,
          kind: "SUPPLIER_PAYMENT",
          amount: row.totalAmount,
          currency: row.currency,
          createdById: actor.id,
          approvedById: row.approvedById,
          postedById: actor.id,
          postedAt: new Date(),
          status: "POSTED",
          memo: `Supplier payment for purchase ${row.id}`,
        },
      });
    });
    return this.getPurchase(actor, id);
  }

  async receive(
    actor: AuthUserDto,
    id: string,
    input: {
      notes?: string;
      lines?: Array<{ purchaseLineId: string; quantity: string }>;
      sku?: string;
      name?: string;
      quantity?: string;
      unit?: string;
    },
  ) {
    const companyId = companyIdOf(actor);
    const row = await this.require(actor, id);
    if (row.status !== "ORDERED" && row.status !== "PARTIALLY_RECEIVED") {
      throw new DomainError(
        "PROCUREMENT_GATE",
        "Receive needs ORDERED or PARTIALLY_RECEIVED status",
      );
    }
    const purchaseLines = await this.prisma.purchaseLine.findMany({
      where: { purchaseId: id, companyId },
      orderBy: { sequence: "asc" },
    });
    if (purchaseLines.length === 0) {
      throw new DomainError(
        "PROCUREMENT_GATE",
        "A purchase needs lines before receive",
      );
    }
    const requested =
      input.lines && input.lines.length > 0
        ? input.lines
        : purchaseLines.length === 1 && input.quantity
          ? [{ purchaseLineId: purchaseLines[0].id, quantity: input.quantity }]
          : [];
    if (requested.length === 0) {
      throw new DomainError(
        "PROCUREMENT_GATE",
        "Receive needs line quantities",
      );
    }
    const pending = await this.pendingQtyByLine(companyId, id);
    const receipt = await this.prisma.$transaction(async (tx) => {
      const created = await tx.goodsReceipt.create({
        data: {
          companyId,
          purchaseId: id,
          receivedById: actor.id,
          notes: input.notes,
          status: "PENDING_INSPECTION",
        },
      });
      for (const item of requested) {
        const line = purchaseLines.find(
          (rowLine) => rowLine.id === item.purchaseLineId,
        );
        if (!line)
          throw new DomainError(
            "PROCUREMENT_NOT_FOUND",
            "Purchase line not found",
          );
        const qty = this.requireQty(item.quantity);
        const remaining = line.quantity
          .sub(line.receivedQty)
          .sub(pending.get(line.id) ?? new Prisma.Decimal(0));
        if (qty.gt(remaining)) {
          throw new DomainError(
            "PROCUREMENT_GATE",
            "Receive cannot exceed the approved quantity without an amendment",
          );
        }
        await tx.goodsReceiptLine.create({
          data: {
            companyId,
            receiptId: created.id,
            purchaseLineId: line.id,
            quantity: qty,
          },
        });
      }
      return created;
    });
    return this.prisma.goodsReceipt.findUniqueOrThrow({
      where: { id: receipt.id },
      include: { lines: true },
    });
  }

  async inspectReceipt(
    actor: AuthUserDto,
    receiptId: string,
    input: {
      notes?: string;
      lines: Array<{
        receiptLineId: string;
        acceptedQty: string;
        rejectedQty: string;
      }>;
    },
  ) {
    const companyId = companyIdOf(actor);
    const receipt = await this.prisma.goodsReceipt.findFirst({
      where: { id: receiptId, companyId },
      include: { lines: true, purchase: true },
    });
    if (!receipt) throw new DomainError("NOT_FOUND", "Goods receipt not found");
    if (receipt.status !== "PENDING_INSPECTION") {
      throw new DomainError(
        "PROCUREMENT_GATE",
        "Only a pending receipt can be inspected",
      );
    }
    if (input.lines.length !== receipt.lines.length) {
      throw new DomainError("PROCUREMENT_GATE", "Inspect every receipt line");
    }
    await this.prisma.$transaction(async (tx) => {
      let acceptedAny = false;
      for (const item of input.lines) {
        const line = receipt.lines.find((row) => row.id === item.receiptLineId);
        if (!line) throw new DomainError("NOT_FOUND", "Receipt line not found");
        const accepted = this.requireQty(item.acceptedQty, true);
        const rejected = this.requireQty(item.rejectedQty, true);
        if (!accepted.add(rejected).eq(line.quantity)) {
          throw new DomainError(
            "PROCUREMENT_GATE",
            "Accepted and rejected quantity must equal received quantity",
          );
        }
        await tx.goodsReceiptLine.update({
          where: { id: line.id },
          data: { acceptedQty: accepted, rejectedQty: rejected },
        });
        if (accepted.gt(0)) {
          acceptedAny = true;
          const purchaseLine = await tx.purchaseLine.findUniqueOrThrow({
            where: { id: line.purchaseLineId },
          });
          await tx.purchaseLine.update({
            where: { id: purchaseLine.id },
            data: { receivedQty: purchaseLine.receivedQty.add(accepted) },
          });
          await this.addStock(tx, companyId, {
            sku: purchaseLine.sku,
            name: purchaseLine.name,
            unit: purchaseLine.unit,
            quantity: accepted,
            projectId: receipt.purchase.projectId,
          });
        }
      }
      await tx.goodsReceipt.update({
        where: { id: receipt.id },
        data: {
          status: acceptedAny ? "ACCEPTED" : "REJECTED",
          inspectedById: actor.id,
          notes: input.notes ?? receipt.notes,
        },
      });
      const lines = await tx.purchaseLine.findMany({
        where: { purchaseId: receipt.purchaseId },
      });
      const fullyReceived = lines.every((line) =>
        line.receivedQty.gte(line.quantity),
      );
      const anyReceived = lines.some((line) => line.receivedQty.gt(0));
      await tx.purchaseRecord.update({
        where: { id: receipt.purchaseId },
        data: {
          status: fullyReceived
            ? "RECEIVED"
            : anyReceived
              ? "PARTIALLY_RECEIVED"
              : receipt.purchase.status,
        },
      });
    });
    return this.prisma.goodsReceipt.findUniqueOrThrow({
      where: { id: receipt.id },
      include: { lines: true },
    });
  }

  listReceipts(actor: AuthUserDto) {
    return this.prisma.goodsReceipt.findMany({
      where: { companyId: companyIdOf(actor) },
      include: {
        lines: true,
        purchase: { select: { id: true, status: true, totalAmount: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async createAmendment(
    actor: AuthUserDto,
    purchaseId: string,
    input: {
      reason: string;
      lines: Array<{ purchaseLineId: string; extraQuantity: string }>;
    },
  ) {
    const row = await this.require(actor, purchaseId);
    if (
      !["APPROVED", "ORDERED", "PARTIALLY_RECEIVED", "RECEIVED"].includes(
        row.status,
      )
    ) {
      throw new DomainError(
        "PROCUREMENT_GATE",
        "Amendments need an approved purchase",
      );
    }
    if (!input.reason.trim())
      throw new DomainError("PROCUREMENT_GATE", "Amendment reason is required");
    if (!input.lines.length)
      throw new DomainError(
        "PROCUREMENT_GATE",
        "Amendment needs at least one line",
      );
    const companyId = companyIdOf(actor);
    return this.prisma.purchaseAmendment.create({
      data: {
        companyId,
        purchaseId,
        reason: input.reason.trim(),
        createdById: actor.id,
        status: "PENDING_APPROVAL",
        lines: {
          create: input.lines.map((line) => ({
            companyId,
            purchaseLineId: line.purchaseLineId,
            extraQuantity: this.requireQty(line.extraQuantity),
          })),
        },
      },
      include: { lines: true },
    });
  }

  async approveAmendment(actor: AuthUserDto, id: string) {
    const amendment = await this.prisma.purchaseAmendment.findFirst({
      where: { id, companyId: companyIdOf(actor) },
      include: { lines: true, purchase: true },
    });
    if (!amendment) throw new DomainError("NOT_FOUND", "Amendment not found");
    if (amendment.createdById === actor.id) {
      throw new DomainError(
        "SEGREGATION_OF_DUTIES",
        "Creator cannot approve own transaction",
      );
    }
    if (amendment.status !== "PENDING_APPROVAL") {
      throw new DomainError(
        "PROCUREMENT_GATE",
        "Amendment is not pending approval",
      );
    }
    await this.prisma.$transaction(async (tx) => {
      for (const line of amendment.lines) {
        const purchaseLine = await tx.purchaseLine.findUniqueOrThrow({
          where: { id: line.purchaseLineId },
        });
        const quantity = purchaseLine.quantity.add(line.extraQuantity);
        const lineTotal = quantity.mul(purchaseLine.unitPrice);
        await tx.purchaseLine.update({
          where: { id: purchaseLine.id },
          data: { quantity, lineTotal },
        });
      }
      const lines = await tx.purchaseLine.findMany({
        where: { purchaseId: amendment.purchaseId },
      });
      const totalAmount = lines.reduce(
        (sum, line) => sum.add(line.lineTotal),
        new Prisma.Decimal(0),
      );
      const fullyReceived = lines.every((line) =>
        line.receivedQty.gte(line.quantity),
      );
      const nextStatus =
        amendment.purchase.status === "RECEIVED" && !fullyReceived
          ? "PARTIALLY_RECEIVED"
          : amendment.purchase.status;
      await tx.purchaseRecord.update({
        where: { id: amendment.purchaseId },
        data: { totalAmount, status: nextStatus },
      });
      await tx.purchaseAmendment.update({
        where: { id },
        data: { status: "APPROVED", approvedById: actor.id },
      });
    });
    return this.prisma.purchaseAmendment.findUniqueOrThrow({
      where: { id },
      include: { lines: true },
    });
  }

  async listExpenses(actor: AuthUserDto) {
    const rows = await this.prisma.expenseRecord.findMany({
      where: { companyId: companyIdOf(actor) },
      orderBy: { createdAt: "desc" },
    });
    return rows.map((row) => this.toExpenseDto(row));
  }

  async createExpense(
    actor: AuthUserDto,
    input: { amount: string; description: string; projectId?: string },
  ) {
    const companyId = companyIdOf(actor);
    if (input.projectId) {
      const project = await this.prisma.project.findFirst({
        where: { id: input.projectId, companyId },
      });
      if (!project)
        throw new DomainError("PROJECT_NOT_FOUND", "Project not found");
    }
    const money = Money.from(input.amount, "EGP");
    const created = await this.prisma.expenseRecord.create({
      data: {
        companyId,
        amount: new Prisma.Decimal(money.amount),
        description: input.description,
        projectId: input.projectId,
        createdById: actor.id,
        status: "DRAFT",
      },
    });
    return this.toExpenseDto(created);
  }

  async updateExpense(
    actor: AuthUserDto,
    id: string,
    input: { amount?: string; description?: string },
  ) {
    const row = await this.requireExpense(actor, id);
    if (row.status !== "DRAFT") {
      throw new DomainError(
        "EXPENSE_GATE",
        "Only draft expenses can be edited",
      );
    }
    const money = input.amount ? Money.from(input.amount, row.currency) : null;
    const updated = await this.prisma.expenseRecord.update({
      where: { id },
      data: {
        amount: money ? new Prisma.Decimal(money.amount) : row.amount,
        description: input.description ?? row.description,
      },
    });
    return this.toExpenseDto(updated);
  }

  async submitExpense(actor: AuthUserDto, id: string) {
    const row = await this.requireExpense(actor, id);
    if (row.status !== "DRAFT")
      throw new DomainError(
        "EXPENSE_GATE",
        "Only draft expenses can be submitted",
      );
    const updated = await this.prisma.expenseRecord.update({
      where: { id },
      data: { status: "PENDING_APPROVAL" },
    });
    return this.toExpenseDto(updated);
  }

  async approveExpense(actor: AuthUserDto, id: string) {
    const row = await this.requireExpense(actor, id);
    if (row.createdById === actor.id) {
      throw new DomainError(
        "SEGREGATION_OF_DUTIES",
        "Creator cannot approve own transaction",
      );
    }
    if (row.status !== "PENDING_APPROVAL") {
      throw new DomainError("EXPENSE_GATE", "Expense is not pending approval");
    }
    const updated = await this.prisma.expenseRecord.update({
      where: { id },
      data: { status: "APPROVED", approvedById: actor.id },
    });
    return this.toExpenseDto(updated);
  }

  async payExpense(actor: AuthUserDto, id: string) {
    const row = await this.requireExpense(actor, id);
    if (row.createdById === actor.id) {
      throw new DomainError(
        "SEGREGATION_OF_DUTIES",
        "Creator cannot pay own transaction",
      );
    }
    if (row.status !== "APPROVED") {
      throw new DomainError(
        "EXPENSE_GATE",
        "Payment needs an approved expense",
      );
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      const paid = await tx.expenseRecord.update({
        where: { id },
        data: { paidById: actor.id, status: "ORDERED" },
      });
      await tx.financialTransaction.create({
        data: {
          companyId: companyIdOf(actor),
          expenseId: row.id,
          kind: "EXPENSE",
          amount: row.amount,
          currency: row.currency,
          createdById: actor.id,
          approvedById: row.approvedById,
          postedById: actor.id,
          postedAt: new Date(),
          status: "POSTED",
          memo: row.description,
        },
      });
      return paid;
    });
    return this.toExpenseDto(updated);
  }

  private toExpenseDto(row: {
    id: string;
    projectId: string | null;
    status: string;
    currency: string;
    amount: Prisma.Decimal;
    description: string;
    createdById: string;
    approvedById: string | null;
    paidById: string | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      ...row,
      amount: row.amount.toString(),
      status: row.status === "ORDERED" ? "PAID" : row.status,
    };
  }

  listStock(actor: AuthUserDto) {
    return this.prisma.stockItem.findMany({
      where: { companyId: companyIdOf(actor) },
      include: { movements: { orderBy: { createdAt: "desc" } } },
      orderBy: { sku: "asc" },
    });
  }

  async createStock(
    actor: AuthUserDto,
    input: { sku: string; name: string; quantity: string; unit: string },
  ) {
    const companyId = companyIdOf(actor);
    const qty = Money.from(input.quantity, "EGP");
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.stockItem.create({
        data: {
          companyId,
          sku: input.sku,
          name: input.name,
          quantity: new Prisma.Decimal(qty.amount),
          unit: input.unit,
        },
      });
      if (!new Prisma.Decimal(qty.amount).eq(0)) {
        await tx.stockMovement.create({
          data: {
            companyId,
            stockItemId: item.id,
            quantity: new Prisma.Decimal(qty.amount),
            direction: "IN",
          },
        });
      }
      return item;
    });
  }

  async updateStock(
    actor: AuthUserDto,
    id: string,
    input: { name?: string; unit?: string },
  ) {
    const item = await this.prisma.stockItem.findFirst({
      where: { id, companyId: companyIdOf(actor) },
    });
    if (!item) throw new DomainError("STOCK_NOT_FOUND", "Stock item not found");
    return this.prisma.stockItem.update({
      where: { id },
      data: {
        name: input.name ?? item.name,
        unit: input.unit ?? item.unit,
      },
    });
  }

  async moveStock(
    actor: AuthUserDto,
    id: string,
    direction: "IN" | "OUT",
    quantity: string,
  ) {
    const companyId = companyIdOf(actor);
    const qty = new Prisma.Decimal(Money.from(quantity, "EGP").amount);
    if (qty.lte(0))
      throw new DomainError("STOCK_GATE", "Quantity must be greater than zero");
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.stockItem.findFirst({ where: { id, companyId } });
      if (!item)
        throw new DomainError("STOCK_NOT_FOUND", "Stock item not found");
      const next =
        direction === "IN" ? item.quantity.add(qty) : item.quantity.sub(qty);
      if (next.lt(0)) {
        throw new DomainError(
          "STOCK_GATE",
          "Stock issue cannot make quantity negative",
        );
      }
      const updated = await tx.stockItem.update({
        where: { id },
        data: { quantity: next },
      });
      await tx.stockMovement.create({
        data: { companyId, stockItemId: id, quantity: qty, direction },
      });
      return updated;
    });
  }

  listUsage(actor: AuthUserDto) {
    return this.prisma.materialUsage.findMany({
      where: { companyId: companyIdOf(actor) },
      include: {
        stockItem: true,
        project: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async recordUsage(
    actor: AuthUserDto,
    input: {
      projectId: string;
      stockItemId: string;
      quantity: string;
      notes?: string;
    },
  ) {
    const companyId = companyIdOf(actor);
    const project = await this.prisma.project.findFirst({
      where: { id: input.projectId, companyId },
    });
    if (!project)
      throw new DomainError("PROJECT_NOT_FOUND", "Project not found");
    const qty = this.requireQty(input.quantity);
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.stockItem.findFirst({
        where: { id: input.stockItemId, companyId },
      });
      if (!item)
        throw new DomainError("STOCK_NOT_FOUND", "Stock item not found");
      const next = item.quantity.sub(qty);
      if (next.lt(0))
        throw new DomainError(
          "STOCK_GATE",
          "Stock issue cannot make quantity negative",
        );
      await tx.stockItem.update({
        where: { id: item.id },
        data: { quantity: next },
      });
      await tx.stockMovement.create({
        data: {
          companyId,
          stockItemId: item.id,
          projectId: project.id,
          quantity: qty,
          direction: "OUT",
        },
      });
      return tx.materialUsage.create({
        data: {
          companyId,
          projectId: project.id,
          stockItemId: item.id,
          quantity: qty,
          notes: input.notes,
          recordedById: actor.id,
        },
      });
    });
  }

  listSubstitutions(actor: AuthUserDto) {
    return this.prisma.materialSubstitution.findMany({
      where: { companyId: companyIdOf(actor) },
      include: {
        project: { select: { id: true, name: true } },
        fromStockItem: true,
        toStockItem: true,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async requestSubstitution(
    actor: AuthUserDto,
    input: {
      projectId: string;
      fromStockItemId: string;
      toStockItemId: string;
      quantity: string;
      reason: string;
    },
  ) {
    const companyId = companyIdOf(actor);
    if (input.fromStockItemId === input.toStockItemId) {
      throw new DomainError(
        "STOCK_GATE",
        "Substitution needs two different stock items",
      );
    }
    if (!input.reason.trim())
      throw new DomainError("STOCK_GATE", "Substitution reason is required");
    const project = await this.prisma.project.findFirst({
      where: { id: input.projectId, companyId },
    });
    if (!project)
      throw new DomainError("PROJECT_NOT_FOUND", "Project not found");
    const fromItem = await this.prisma.stockItem.findFirst({
      where: { id: input.fromStockItemId, companyId },
    });
    const toItem = await this.prisma.stockItem.findFirst({
      where: { id: input.toStockItemId, companyId },
    });
    if (!fromItem || !toItem)
      throw new DomainError("STOCK_NOT_FOUND", "Stock item not found");
    return this.prisma.materialSubstitution.create({
      data: {
        companyId,
        projectId: project.id,
        fromStockItemId: fromItem.id,
        toStockItemId: toItem.id,
        quantity: this.requireQty(input.quantity),
        reason: input.reason.trim(),
        createdById: actor.id,
        status: "PENDING_APPROVAL",
      },
    });
  }

  async decideSubstitution(
    actor: AuthUserDto,
    id: string,
    decision: "APPROVED" | "REJECTED",
  ) {
    const row = await this.prisma.materialSubstitution.findFirst({
      where: { id, companyId: companyIdOf(actor) },
    });
    if (!row) throw new DomainError("NOT_FOUND", "Substitution not found");
    if (row.createdById === actor.id) {
      throw new DomainError(
        "SEGREGATION_OF_DUTIES",
        "Creator cannot approve own transaction",
      );
    }
    if (row.status !== "PENDING_APPROVAL") {
      throw new DomainError(
        "STOCK_GATE",
        "Substitution is not pending approval",
      );
    }
    return this.prisma.materialSubstitution.update({
      where: { id },
      data: { status: decision, approvedById: actor.id },
    });
  }

  private async getPurchase(actor: AuthUserDto, id: string) {
    const row = await this.prisma.purchaseRecord.findFirst({
      where: { id, companyId: companyIdOf(actor) },
      include: purchaseInclude,
    });
    if (!row)
      throw new DomainError(
        "PROCUREMENT_NOT_FOUND",
        "Procurement record not found",
      );
    return this.toPurchaseDto(
      row,
      await this.pendingQtyByLine(companyIdOf(actor), id),
    );
  }

  private toPurchaseDto(
    row: {
      id: string;
      supplierId: string | null;
      projectId: string | null;
      clientId: string | null;
      status: string;
      currency: string;
      totalAmount: Prisma.Decimal;
      createdById: string;
      approvedById: string | null;
      paidById: string | null;
      createdAt: Date;
      updatedAt: Date;
      lines: Array<{
        id: string;
        sequence: number;
        sku: string;
        name: string;
        unit: string;
        quantity: Prisma.Decimal;
        receivedQty: Prisma.Decimal;
        unitPrice: Prisma.Decimal;
        lineTotal: Prisma.Decimal;
      }>;
      receipts: unknown[];
      amendments: unknown[];
    },
    pending: Map<string, Prisma.Decimal> = new Map(),
  ) {
    return {
      ...row,
      totalAmount: row.totalAmount.toFixed(4),
      lines: row.lines.map((line) => ({
        ...line,
        quantity: line.quantity.toFixed(4),
        receivedQty: line.receivedQty.toFixed(4),
        unitPrice: line.unitPrice.toFixed(4),
        lineTotal: line.lineTotal.toFixed(4),
        remainingQty: line.quantity
          .sub(line.receivedQty)
          .sub(pending.get(line.id) ?? new Prisma.Decimal(0))
          .toFixed(4),
      })),
    };
  }

  private normalizeLines(input: {
    totalAmount?: string;
    lines?: PurchaseLineInput[];
  }) {
    const source =
      input.lines && input.lines.length > 0
        ? input.lines
        : input.totalAmount
          ? [
              {
                sku: "LEGACY",
                name: "Purchase",
                unit: "pcs",
                quantity: "1",
                unitPrice: input.totalAmount,
              },
            ]
          : [];
    if (source.length === 0) {
      throw new DomainError(
        "PROCUREMENT_GATE",
        "A purchase needs at least one line",
      );
    }
    return source.map((line) => {
      const quantity = this.requireQty(line.quantity);
      const unitPrice = new Prisma.Decimal(
        Money.from(line.unitPrice, "EGP").amount,
      );
      if (!line.sku.trim() || !line.name.trim() || !line.unit.trim()) {
        throw new DomainError(
          "PROCUREMENT_GATE",
          "Each purchase line needs sku, name, and unit",
        );
      }
      return {
        sku: line.sku.trim(),
        name: line.name.trim(),
        unit: line.unit.trim(),
        quantity,
        unitPrice,
        lineTotal: quantity.mul(unitPrice),
      };
    });
  }

  private requireQty(value: string, allowZero = false) {
    const qty = new Prisma.Decimal(Money.from(value, "EGP").amount);
    if (allowZero ? qty.lt(0) : qty.lte(0)) {
      throw new DomainError(
        "PROCUREMENT_GATE",
        "Quantity must be greater than zero",
      );
    }
    return qty;
  }

  private async pendingQtyByLine(companyId: string, purchaseId: string) {
    const pending = await this.prisma.goodsReceiptLine.findMany({
      where: {
        companyId,
        receipt: { purchaseId, status: "PENDING_INSPECTION" },
      },
    });
    const map = new Map<string, Prisma.Decimal>();
    for (const line of pending) {
      map.set(
        line.purchaseLineId,
        (map.get(line.purchaseLineId) ?? new Prisma.Decimal(0)).add(
          line.quantity,
        ),
      );
    }
    return map;
  }

  private async addStock(
    tx: Prisma.TransactionClient,
    companyId: string,
    input: {
      sku: string;
      name: string;
      unit: string;
      quantity: Prisma.Decimal;
      projectId: string | null;
    },
  ) {
    const existing = await tx.stockItem.findUnique({
      where: { companyId_sku: { companyId, sku: input.sku } },
    });
    const item = existing
      ? await tx.stockItem.update({
          where: { id: existing.id },
          data: { quantity: existing.quantity.add(input.quantity) },
        })
      : await tx.stockItem.create({
          data: {
            companyId,
            sku: input.sku,
            name: input.name,
            quantity: input.quantity,
            unit: input.unit,
          },
        });
    await tx.stockMovement.create({
      data: {
        companyId,
        stockItemId: item.id,
        projectId: input.projectId,
        quantity: input.quantity,
        direction: "IN",
      },
    });
  }

  private async require(actor: AuthUserDto, id: string) {
    const row = await this.prisma.purchaseRecord.findFirst({
      where: { id, companyId: companyIdOf(actor) },
    });
    if (!row)
      throw new DomainError(
        "PROCUREMENT_NOT_FOUND",
        "Procurement record not found",
      );
    return row;
  }

  private async requireExpense(actor: AuthUserDto, id: string) {
    const row = await this.prisma.expenseRecord.findFirst({
      where: { id, companyId: companyIdOf(actor) },
    });
    if (!row)
      throw new DomainError("EXPENSE_NOT_FOUND", "Expense record not found");
    return row;
  }
}
