-- Recreate finance status enum so DRAFT can be the new default in this transaction.
CREATE TYPE "FinanceTxnStatus_new" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'POSTED', 'REVERSED');
ALTER TABLE "financial_transactions" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "financial_transactions" ALTER COLUMN "status" TYPE "FinanceTxnStatus_new" USING ("status"::text::"FinanceTxnStatus_new");
DROP TYPE "FinanceTxnStatus";
ALTER TYPE "FinanceTxnStatus_new" RENAME TO "FinanceTxnStatus";
ALTER TABLE "financial_transactions" ALTER COLUMN "status" SET DEFAULT 'DRAFT';

CREATE TYPE "PaymentDueRule" AS ENUM ('ON_SIGN', 'ON_HANDOVER', 'DAYS_AFTER_SIGN');
CREATE TYPE "InstallmentStatus" AS ENUM ('PENDING', 'PARTIAL', 'PAID');
CREATE TYPE "CustomerPaymentStatus" AS ENUM ('PENDING_APPROVAL', 'POSTED', 'REJECTED');

ALTER TABLE "quotations"
  ADD COLUMN "subtotal" DECIMAL(18,4) NOT NULL DEFAULT 0,
  ADD COLUMN "taxRate" DECIMAL(8,4) NOT NULL DEFAULT 0,
  ADD COLUMN "taxAmount" DECIMAL(18,4) NOT NULL DEFAULT 0;

UPDATE "quotations"
SET "subtotal" = "sellTotal",
    "taxRate" = 0,
    "taxAmount" = 0;

ALTER TABLE "contracts"
  ADD COLUMN "subtotal" DECIMAL(18,4) NOT NULL DEFAULT 0,
  ADD COLUMN "taxRate" DECIMAL(8,4) NOT NULL DEFAULT 0,
  ADD COLUMN "taxAmount" DECIMAL(18,4) NOT NULL DEFAULT 0,
  ADD COLUMN "currentAmount" DECIMAL(18,4) NOT NULL DEFAULT 0;

UPDATE "contracts"
SET "subtotal" = "totalAmount",
    "taxRate" = 0,
    "taxAmount" = 0,
    "currentAmount" = "totalAmount";

ALTER TABLE "change_orders"
  ADD COLUMN "appliedAt" TIMESTAMP(3);

ALTER TABLE "financial_transactions"
  ADD COLUMN "workerId" UUID,
  ADD COLUMN "purchaseId" UUID,
  ADD COLUMN "expenseId" UUID,
  ADD COLUMN "createdById" UUID,
  ADD COLUMN "approvedById" UUID,
  ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

UPDATE "financial_transactions"
SET "createdById" = "postedById",
    "createdAt" = COALESCE("postedAt", CURRENT_TIMESTAMP);

ALTER TABLE "financial_transactions"
  ALTER COLUMN "createdById" SET NOT NULL,
  ALTER COLUMN "postedById" DROP NOT NULL,
  ALTER COLUMN "postedAt" DROP NOT NULL,
  ALTER COLUMN "postedAt" DROP DEFAULT;

CREATE TABLE "quotation_payment_terms" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "quotationId" UUID NOT NULL,
    "sequence" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "percent" DECIMAL(8,4) NOT NULL,
    "dueRule" "PaymentDueRule" NOT NULL DEFAULT 'ON_SIGN',
    "dueDays" INTEGER,
    CONSTRAINT "quotation_payment_terms_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "contract_installments" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "contractId" UUID NOT NULL,
    "changeOrderId" UUID,
    "sequence" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "amount" DECIMAL(18,4) NOT NULL,
    "paidAmount" DECIMAL(18,4) NOT NULL DEFAULT 0,
    "dueRule" "PaymentDueRule" NOT NULL DEFAULT 'ON_SIGN',
    "dueDays" INTEGER,
    "status" "InstallmentStatus" NOT NULL DEFAULT 'PENDING',
    CONSTRAINT "contract_installments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "customer_payments" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "contractId" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "installmentId" UUID,
    "amount" DECIMAL(18,4) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EGP',
    "status" "CustomerPaymentStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
    "recordedById" UUID NOT NULL,
    "approvedById" UUID,
    "financeTxnId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "customer_payments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "receipts" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "paymentId" UUID NOT NULL,
    "receiptNumber" TEXT NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "receipts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "quotation_payment_terms_quotationId_sequence_key" ON "quotation_payment_terms"("quotationId", "sequence");
CREATE INDEX "quotation_payment_terms_companyId_idx" ON "quotation_payment_terms"("companyId");
CREATE UNIQUE INDEX "contract_installments_contractId_sequence_key" ON "contract_installments"("contractId", "sequence");
CREATE INDEX "contract_installments_companyId_idx" ON "contract_installments"("companyId");
CREATE INDEX "customer_payments_companyId_idx" ON "customer_payments"("companyId");
CREATE INDEX "customer_payments_contractId_idx" ON "customer_payments"("contractId");
CREATE UNIQUE INDEX "receipts_paymentId_key" ON "receipts"("paymentId");
CREATE UNIQUE INDEX "receipts_companyId_receiptNumber_key" ON "receipts"("companyId", "receiptNumber");
CREATE INDEX "receipts_companyId_idx" ON "receipts"("companyId");

ALTER TABLE "quotation_payment_terms" ADD CONSTRAINT "quotation_payment_terms_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "quotations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "quotation_payment_terms" ADD CONSTRAINT "quotation_payment_terms_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "contract_installments" ADD CONSTRAINT "contract_installments_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "contract_installments" ADD CONSTRAINT "contract_installments_changeOrderId_fkey" FOREIGN KEY ("changeOrderId") REFERENCES "change_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "contract_installments" ADD CONSTRAINT "contract_installments_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "customer_payments" ADD CONSTRAINT "customer_payments_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "customer_payments" ADD CONSTRAINT "customer_payments_installmentId_fkey" FOREIGN KEY ("installmentId") REFERENCES "contract_installments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "customer_payments" ADD CONSTRAINT "customer_payments_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "customer_payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "quotation_payment_terms" ("id", "companyId", "quotationId", "sequence", "label", "percent", "dueRule")
SELECT gen_random_uuid(), q."companyId", q."id", 1, 'Initial payment', 30.0000, 'ON_SIGN'
FROM "quotations" q;

INSERT INTO "quotation_payment_terms" ("id", "companyId", "quotationId", "sequence", "label", "percent", "dueRule")
SELECT gen_random_uuid(), q."companyId", q."id", 2, 'Handover payment', 70.0000, 'ON_HANDOVER'
FROM "quotations" q;

INSERT INTO "contract_installments" ("id", "companyId", "contractId", "sequence", "label", "amount", "paidAmount", "dueRule", "status")
SELECT gen_random_uuid(), c."companyId", c."id", 1, 'Initial payment', ROUND(c."totalAmount" * 0.30, 4), 0, 'ON_SIGN', 'PENDING'
FROM "contracts" c;

INSERT INTO "contract_installments" ("id", "companyId", "contractId", "sequence", "label", "amount", "paidAmount", "dueRule", "status")
SELECT gen_random_uuid(), c."companyId", c."id", 2, 'Handover payment', c."totalAmount" - ROUND(c."totalAmount" * 0.30, 4), 0, 'ON_HANDOVER', 'PENDING'
FROM "contracts" c;

UPDATE "contract_installments" i
SET "paidAmount" = LEAST(i."amount", p.paid),
    "status" = CASE
      WHEN LEAST(i."amount", p.paid) >= i."amount" THEN 'PAID'::"InstallmentStatus"
      WHEN LEAST(i."amount", p.paid) > 0 THEN 'PARTIAL'::"InstallmentStatus"
      ELSE 'PENDING'::"InstallmentStatus"
    END
FROM (
  SELECT "contractId", SUM("amount") AS paid
  FROM "financial_transactions"
  WHERE "kind" = 'INITIAL_PAYMENT' AND "status" = 'POSTED' AND "contractId" IS NOT NULL
  GROUP BY "contractId"
) p
WHERE i."contractId" = p."contractId" AND i."sequence" = 1;

INSERT INTO "customer_payments" ("id", "companyId", "contractId", "clientId", "installmentId", "amount", "currency", "status", "recordedById", "approvedById", "financeTxnId")
SELECT gen_random_uuid(), t."companyId", t."contractId", COALESCE(t."clientId", c."clientId"), i."id", t."amount", t."currency", 'POSTED', t."postedById", t."postedById", t."id"
FROM "financial_transactions" t
JOIN "contracts" c ON c."id" = t."contractId"
JOIN "contract_installments" i ON i."contractId" = c."id" AND i."sequence" = 1
WHERE t."kind" = 'INITIAL_PAYMENT' AND t."status" = 'POSTED' AND t."postedById" IS NOT NULL;

INSERT INTO "receipts" ("id", "companyId", "paymentId", "receiptNumber")
SELECT gen_random_uuid(), p."companyId", p."id", 'DW-RCPT-' || LPAD((ROW_NUMBER() OVER (PARTITION BY p."companyId" ORDER BY p."createdAt"))::text, 4, '0')
FROM "customer_payments" p
WHERE p."status" = 'POSTED';
