CREATE TYPE "GoodsReceiptStatus" AS ENUM ('PENDING_INSPECTION', 'ACCEPTED', 'REJECTED');
CREATE TYPE "AmendmentStatus" AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'REJECTED');
CREATE TYPE "SubstitutionStatus" AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'REJECTED');

ALTER TABLE "stock_movements" ADD COLUMN "projectId" UUID;

CREATE TABLE "purchase_lines" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "purchaseId" UUID NOT NULL,
    "sequence" INTEGER NOT NULL,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "quantity" DECIMAL(18,4) NOT NULL,
    "receivedQty" DECIMAL(18,4) NOT NULL DEFAULT 0,
    "unitPrice" DECIMAL(18,4) NOT NULL,
    "lineTotal" DECIMAL(18,4) NOT NULL,
    CONSTRAINT "purchase_lines_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "purchase_amendments" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "purchaseId" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "AmendmentStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
    "createdById" UUID NOT NULL,
    "approvedById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "purchase_amendments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "purchase_amendment_lines" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "amendmentId" UUID NOT NULL,
    "purchaseLineId" UUID NOT NULL,
    "extraQuantity" DECIMAL(18,4) NOT NULL,
    CONSTRAINT "purchase_amendment_lines_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "goods_receipts" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "purchaseId" UUID NOT NULL,
    "status" "GoodsReceiptStatus" NOT NULL DEFAULT 'PENDING_INSPECTION',
    "receivedById" UUID NOT NULL,
    "inspectedById" UUID,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "goods_receipts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "goods_receipt_lines" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "receiptId" UUID NOT NULL,
    "purchaseLineId" UUID NOT NULL,
    "quantity" DECIMAL(18,4) NOT NULL,
    "acceptedQty" DECIMAL(18,4) NOT NULL DEFAULT 0,
    "rejectedQty" DECIMAL(18,4) NOT NULL DEFAULT 0,
    CONSTRAINT "goods_receipt_lines_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "material_usages" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "stockItemId" UUID NOT NULL,
    "quantity" DECIMAL(18,4) NOT NULL,
    "notes" TEXT,
    "recordedById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "material_usages_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "material_substitutions" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "fromStockItemId" UUID NOT NULL,
    "toStockItemId" UUID NOT NULL,
    "quantity" DECIMAL(18,4) NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "SubstitutionStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
    "createdById" UUID NOT NULL,
    "approvedById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "material_substitutions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "purchase_lines_purchaseId_sequence_key" ON "purchase_lines"("purchaseId", "sequence");
CREATE INDEX "purchase_lines_companyId_idx" ON "purchase_lines"("companyId");
CREATE INDEX "purchase_amendments_companyId_idx" ON "purchase_amendments"("companyId");
CREATE INDEX "purchase_amendment_lines_companyId_idx" ON "purchase_amendment_lines"("companyId");
CREATE INDEX "goods_receipts_companyId_idx" ON "goods_receipts"("companyId");
CREATE INDEX "goods_receipt_lines_companyId_idx" ON "goods_receipt_lines"("companyId");
CREATE INDEX "material_usages_companyId_idx" ON "material_usages"("companyId");
CREATE INDEX "material_usages_projectId_idx" ON "material_usages"("projectId");
CREATE INDEX "material_substitutions_companyId_idx" ON "material_substitutions"("companyId");

ALTER TABLE "purchase_lines" ADD CONSTRAINT "purchase_lines_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "purchase_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "purchase_lines" ADD CONSTRAINT "purchase_lines_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "purchase_amendments" ADD CONSTRAINT "purchase_amendments_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "purchase_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "purchase_amendments" ADD CONSTRAINT "purchase_amendments_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "purchase_amendment_lines" ADD CONSTRAINT "purchase_amendment_lines_amendmentId_fkey" FOREIGN KEY ("amendmentId") REFERENCES "purchase_amendments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "purchase_amendment_lines" ADD CONSTRAINT "purchase_amendment_lines_purchaseLineId_fkey" FOREIGN KEY ("purchaseLineId") REFERENCES "purchase_lines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "purchase_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "goods_receipt_lines" ADD CONSTRAINT "goods_receipt_lines_receiptId_fkey" FOREIGN KEY ("receiptId") REFERENCES "goods_receipts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "goods_receipt_lines" ADD CONSTRAINT "goods_receipt_lines_purchaseLineId_fkey" FOREIGN KEY ("purchaseLineId") REFERENCES "purchase_lines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "material_usages" ADD CONSTRAINT "material_usages_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "material_usages" ADD CONSTRAINT "material_usages_stockItemId_fkey" FOREIGN KEY ("stockItemId") REFERENCES "stock_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "material_usages" ADD CONSTRAINT "material_usages_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "material_substitutions" ADD CONSTRAINT "material_substitutions_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "material_substitutions" ADD CONSTRAINT "material_substitutions_fromStockItemId_fkey" FOREIGN KEY ("fromStockItemId") REFERENCES "stock_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "material_substitutions" ADD CONSTRAINT "material_substitutions_toStockItemId_fkey" FOREIGN KEY ("toStockItemId") REFERENCES "stock_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "material_substitutions" ADD CONSTRAINT "material_substitutions_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "purchase_lines" ("id", "companyId", "purchaseId", "sequence", "sku", "name", "unit", "quantity", "receivedQty", "unitPrice", "lineTotal")
SELECT gen_random_uuid(), p."companyId", p."id", 1, 'LEGACY', 'Legacy purchase', 'pcs', 1,
       CASE WHEN p."status" = 'RECEIVED' THEN 1 ELSE 0 END,
       p."totalAmount", p."totalAmount"
FROM "purchase_records" p;
