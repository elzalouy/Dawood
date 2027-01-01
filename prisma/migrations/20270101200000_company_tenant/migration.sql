-- CreateTable
CREATE TABLE "companies" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "companies_slug_key" ON "companies"("slug");

CREATE TABLE "company_memberships" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "role" "Role" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "company_memberships_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "company_settings" (
    "companyId" UUID NOT NULL,
    "defaultCurrency" TEXT NOT NULL DEFAULT 'EGP',
    "vatRate" TEXT NOT NULL DEFAULT '0.14',
    "language" TEXT NOT NULL DEFAULT 'en',
    "measurementUnit" TEXT NOT NULL DEFAULT 'metric',
    "documentPrefix" TEXT NOT NULL DEFAULT 'DW',
    CONSTRAINT "company_settings_pkey" PRIMARY KEY ("companyId")
);

CREATE TABLE "company_branding" (
    "companyId" UUID NOT NULL,
    "displayName" TEXT NOT NULL,
    "logoUrl" TEXT,
    "primaryColor" TEXT NOT NULL DEFAULT '#3f3a36',
    CONSTRAINT "company_branding_pkey" PRIMARY KEY ("companyId")
);

CREATE TABLE "company_roles" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isSystem" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "company_roles_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "company_permissions" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "roleId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    CONSTRAINT "company_permissions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "company_approval_policies" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "requiredRole" "Role" NOT NULL,
    "segregationOfDuties" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "company_approval_policies_pkey" PRIMARY KEY ("id")
);

INSERT INTO "companies" ("id", "name", "slug", "isActive", "createdAt", "updatedAt")
VALUES ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Dawood Construct', 'dawood-construct', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO "company_settings" ("companyId", "defaultCurrency", "vatRate", "language", "measurementUnit", "documentPrefix")
VALUES ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'EGP', '0.14', 'en', 'metric', 'DW');

INSERT INTO "company_branding" ("companyId", "displayName", "primaryColor")
VALUES ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Dawood Construct', '#3f3a36');

INSERT INTO "company_roles" ("id", "companyId", "code", "name", "isSystem") VALUES
  ('b0000001-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'SUPER_ADMIN', 'Super Admin', true),
  ('b0000002-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'MANAGEMENT', 'Management', true),
  ('b0000003-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'INTERIOR_DESIGN_ENGINEER', 'Interior Design Engineer', true),
  ('b0000004-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'QUALITY_PROCUREMENT_ENGINEER', 'Quality & Procurement Engineer', true),
  ('b0000005-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'EXECUTION_TEAM_WORKER', 'Execution Team / Worker', true),
  ('b0000006-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'FINANCE_ACCOUNTANT', 'Finance / Accountant', true),
  ('b0000007-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'CLIENT', 'Client', true);

INSERT INTO "company_approval_policies" ("id", "companyId", "action", "requiredRole", "segregationOfDuties") VALUES
  ('c0000001-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'PROCUREMENT_APPROVE', 'MANAGEMENT', true),
  ('c0000002-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'EXPENSE_APPROVE', 'MANAGEMENT', true),
  ('c0000003-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'FINANCE_POST', 'FINANCE_ACCOUNTANT', true);

-- AlterTable: add nullable companyId, backfill, then require it
ALTER TABLE "users" ADD COLUMN "companyId" UUID;
ALTER TABLE "audit_logs" ADD COLUMN "companyId" UUID;
ALTER TABLE "outbox_events" ADD COLUMN "companyId" UUID;
ALTER TABLE "leads" ADD COLUMN "companyId" UUID;
ALTER TABLE "customers" ADD COLUMN "companyId" UUID;
ALTER TABLE "properties" ADD COLUMN "companyId" UUID;
ALTER TABLE "site_inspections" ADD COLUMN "companyId" UUID;
ALTER TABLE "design_packages" ADD COLUMN "companyId" UUID;
ALTER TABLE "quotations" ADD COLUMN "companyId" UUID;
ALTER TABLE "boq_items" ADD COLUMN "companyId" UUID;
ALTER TABLE "contracts" ADD COLUMN "companyId" UUID;
ALTER TABLE "change_orders" ADD COLUMN "companyId" UUID;
ALTER TABLE "projects" ADD COLUMN "companyId" UUID;
ALTER TABLE "work_items" ADD COLUMN "companyId" UUID;
ALTER TABLE "workers" ADD COLUMN "companyId" UUID;
ALTER TABLE "worker_assignments" ADD COLUMN "companyId" UUID;
ALTER TABLE "suppliers" ADD COLUMN "companyId" UUID;
ALTER TABLE "purchase_records" ADD COLUMN "companyId" UUID;
ALTER TABLE "expense_records" ADD COLUMN "companyId" UUID;
ALTER TABLE "stock_items" ADD COLUMN "companyId" UUID;
ALTER TABLE "stock_movements" ADD COLUMN "companyId" UUID;
ALTER TABLE "quality_checks" ADD COLUMN "companyId" UUID;
ALTER TABLE "financial_transactions" ADD COLUMN "companyId" UUID;
ALTER TABLE "invoices" ADD COLUMN "companyId" UUID;
ALTER TABLE "documents" ADD COLUMN "companyId" UUID;
ALTER TABLE "notifications" ADD COLUMN "companyId" UUID;
ALTER TABLE "handovers" ADD COLUMN "companyId" UUID;
ALTER TABLE "daily_reports" ADD COLUMN "companyId" UUID;

UPDATE "users" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "audit_logs" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "outbox_events" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "leads" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "customers" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "properties" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "site_inspections" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "design_packages" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "quotations" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "boq_items" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "contracts" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "change_orders" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "projects" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "work_items" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "workers" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "worker_assignments" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "suppliers" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "purchase_records" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "expense_records" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "stock_items" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "stock_movements" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "quality_checks" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "financial_transactions" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "invoices" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "documents" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "notifications" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "handovers" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
UPDATE "daily_reports" SET "companyId" = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

INSERT INTO "company_memberships" ("id", "companyId", "userId", "role", "isActive", "createdAt", "updatedAt")
SELECT gen_random_uuid(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', "id", "role", "isActive", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "users";

ALTER TABLE "users" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "leads" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "customers" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "properties" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "site_inspections" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "design_packages" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "quotations" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "boq_items" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "contracts" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "change_orders" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "projects" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "work_items" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "workers" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "worker_assignments" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "suppliers" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "purchase_records" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "expense_records" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "stock_items" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "stock_movements" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "quality_checks" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "financial_transactions" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "invoices" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "documents" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "notifications" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "handovers" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "daily_reports" ALTER COLUMN "companyId" SET NOT NULL;

DROP INDEX IF EXISTS "stock_items_sku_key";
CREATE UNIQUE INDEX "stock_items_companyId_sku_key" ON "stock_items"("companyId", "sku");

CREATE UNIQUE INDEX "company_memberships_companyId_userId_key" ON "company_memberships"("companyId", "userId");
CREATE INDEX "company_memberships_userId_idx" ON "company_memberships"("userId");
CREATE UNIQUE INDEX "company_roles_companyId_code_key" ON "company_roles"("companyId", "code");
CREATE UNIQUE INDEX "company_permissions_roleId_code_key" ON "company_permissions"("roleId", "code");
CREATE INDEX "company_permissions_companyId_idx" ON "company_permissions"("companyId");
CREATE UNIQUE INDEX "company_approval_policies_companyId_action_key" ON "company_approval_policies"("companyId", "action");

CREATE INDEX "users_companyId_idx" ON "users"("companyId");
CREATE INDEX "audit_logs_companyId_idx" ON "audit_logs"("companyId");
CREATE INDEX "outbox_events_companyId_idx" ON "outbox_events"("companyId");
CREATE INDEX "leads_companyId_idx" ON "leads"("companyId");
CREATE INDEX "customers_companyId_idx" ON "customers"("companyId");
CREATE INDEX "properties_companyId_idx" ON "properties"("companyId");
CREATE INDEX "site_inspections_companyId_idx" ON "site_inspections"("companyId");
CREATE INDEX "design_packages_companyId_idx" ON "design_packages"("companyId");
CREATE INDEX "quotations_companyId_idx" ON "quotations"("companyId");
CREATE INDEX "boq_items_companyId_idx" ON "boq_items"("companyId");
CREATE INDEX "contracts_companyId_idx" ON "contracts"("companyId");
CREATE INDEX "change_orders_companyId_idx" ON "change_orders"("companyId");
CREATE INDEX "projects_companyId_idx" ON "projects"("companyId");
CREATE INDEX "work_items_companyId_idx" ON "work_items"("companyId");
CREATE INDEX "workers_companyId_idx" ON "workers"("companyId");
CREATE INDEX "worker_assignments_companyId_idx" ON "worker_assignments"("companyId");
CREATE INDEX "suppliers_companyId_idx" ON "suppliers"("companyId");
CREATE INDEX "purchase_records_companyId_idx" ON "purchase_records"("companyId");
CREATE INDEX "expense_records_companyId_idx" ON "expense_records"("companyId");
CREATE INDEX "stock_items_companyId_idx" ON "stock_items"("companyId");
CREATE INDEX "stock_movements_companyId_idx" ON "stock_movements"("companyId");
CREATE INDEX "quality_checks_companyId_idx" ON "quality_checks"("companyId");
CREATE INDEX "financial_transactions_companyId_idx" ON "financial_transactions"("companyId");
CREATE INDEX "invoices_companyId_idx" ON "invoices"("companyId");
CREATE INDEX "documents_companyId_idx" ON "documents"("companyId");
CREATE INDEX "notifications_companyId_idx" ON "notifications"("companyId");
CREATE INDEX "handovers_companyId_idx" ON "handovers"("companyId");
CREATE INDEX "daily_reports_companyId_idx" ON "daily_reports"("companyId");

ALTER TABLE "company_memberships" ADD CONSTRAINT "company_memberships_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "company_memberships" ADD CONSTRAINT "company_memberships_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "company_settings" ADD CONSTRAINT "company_settings_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "company_branding" ADD CONSTRAINT "company_branding_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "company_roles" ADD CONSTRAINT "company_roles_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "company_permissions" ADD CONSTRAINT "company_permissions_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "company_permissions" ADD CONSTRAINT "company_permissions_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "company_roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "company_approval_policies" ADD CONSTRAINT "company_approval_policies_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "users" ADD CONSTRAINT "users_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "outbox_events" ADD CONSTRAINT "outbox_events_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "leads" ADD CONSTRAINT "leads_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "customers" ADD CONSTRAINT "customers_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "properties" ADD CONSTRAINT "properties_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "site_inspections" ADD CONSTRAINT "site_inspections_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "design_packages" ADD CONSTRAINT "design_packages_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "boq_items" ADD CONSTRAINT "boq_items_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "change_orders" ADD CONSTRAINT "change_orders_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "projects" ADD CONSTRAINT "projects_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "work_items" ADD CONSTRAINT "work_items_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "workers" ADD CONSTRAINT "workers_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "worker_assignments" ADD CONSTRAINT "worker_assignments_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "purchase_records" ADD CONSTRAINT "purchase_records_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "expense_records" ADD CONSTRAINT "expense_records_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "stock_items" ADD CONSTRAINT "stock_items_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "quality_checks" ADD CONSTRAINT "quality_checks_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "documents" ADD CONSTRAINT "documents_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "handovers" ADD CONSTRAINT "handovers_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "daily_reports" ADD CONSTRAINT "daily_reports_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
