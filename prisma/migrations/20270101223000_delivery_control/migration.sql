CREATE TYPE "WorkItemCategory" AS ENUM ('GENERAL', 'ELECTRICAL', 'PLUMBING', 'CONCEALMENT', 'FINISHING');
CREATE TYPE "DefectStatus" AS ENUM ('OPEN', 'CORRECTED', 'CLOSED');
CREATE TYPE "CorrectiveTaskStatus" AS ENUM ('OPEN', 'DONE');
CREATE TYPE "WarrantyStatus" AS ENUM ('ACTIVE', 'EXPIRED');
CREATE TYPE "MaintenanceStatus" AS ENUM ('OPEN', 'DONE');

ALTER TABLE "work_items"
  ADD COLUMN "category" "WorkItemCategory" NOT NULL DEFAULT 'GENERAL';

ALTER TABLE "quality_checks"
  ADD COLUMN "isReinspection" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "previousCheckId" UUID;

CREATE TABLE "quality_checklist_items" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "qualityCheckId" UUID NOT NULL,
    "sequence" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "passed" BOOLEAN,
    "notes" TEXT,
    CONSTRAINT "quality_checklist_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "defects" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "workItemId" UUID NOT NULL,
    "qualityCheckId" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "description" TEXT NOT NULL,
    "status" "DefectStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "defects_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "corrective_tasks" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "defectId" UUID NOT NULL,
    "workItemId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "status" "CorrectiveTaskStatus" NOT NULL DEFAULT 'OPEN',
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "corrective_tasks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "warranties" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "handoverId" UUID,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "status" "WarrantyStatus" NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "warranties_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "maintenance_records" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "warrantyId" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "notes" TEXT,
    "status" "MaintenanceStatus" NOT NULL DEFAULT 'OPEN',
    "recordedById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "maintenance_records_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "quality_checklist_items_qualityCheckId_sequence_key" ON "quality_checklist_items"("qualityCheckId", "sequence");
CREATE INDEX "quality_checklist_items_companyId_idx" ON "quality_checklist_items"("companyId");
CREATE INDEX "defects_companyId_idx" ON "defects"("companyId");
CREATE INDEX "defects_workItemId_idx" ON "defects"("workItemId");
CREATE INDEX "corrective_tasks_companyId_idx" ON "corrective_tasks"("companyId");
CREATE INDEX "corrective_tasks_workItemId_idx" ON "corrective_tasks"("workItemId");
CREATE INDEX "warranties_companyId_idx" ON "warranties"("companyId");
CREATE INDEX "warranties_clientId_idx" ON "warranties"("clientId");
CREATE INDEX "maintenance_records_companyId_idx" ON "maintenance_records"("companyId");
CREATE INDEX "maintenance_records_clientId_idx" ON "maintenance_records"("clientId");

ALTER TABLE "quality_checklist_items" ADD CONSTRAINT "quality_checklist_items_qualityCheckId_fkey" FOREIGN KEY ("qualityCheckId") REFERENCES "quality_checks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "quality_checklist_items" ADD CONSTRAINT "quality_checklist_items_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "defects" ADD CONSTRAINT "defects_workItemId_fkey" FOREIGN KEY ("workItemId") REFERENCES "work_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "defects" ADD CONSTRAINT "defects_qualityCheckId_fkey" FOREIGN KEY ("qualityCheckId") REFERENCES "quality_checks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "defects" ADD CONSTRAINT "defects_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "corrective_tasks" ADD CONSTRAINT "corrective_tasks_defectId_fkey" FOREIGN KEY ("defectId") REFERENCES "defects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "corrective_tasks" ADD CONSTRAINT "corrective_tasks_workItemId_fkey" FOREIGN KEY ("workItemId") REFERENCES "work_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "corrective_tasks" ADD CONSTRAINT "corrective_tasks_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "warranties" ADD CONSTRAINT "warranties_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "warranties" ADD CONSTRAINT "warranties_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "maintenance_records" ADD CONSTRAINT "maintenance_records_warrantyId_fkey" FOREIGN KEY ("warrantyId") REFERENCES "warranties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "maintenance_records" ADD CONSTRAINT "maintenance_records_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "maintenance_records" ADD CONSTRAINT "maintenance_records_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "warranties" ("id", "companyId", "projectId", "clientId", "handoverId", "startsAt", "endsAt", "status", "notes")
SELECT gen_random_uuid(), h."companyId", h."projectId", h."clientId", h."id", h."updatedAt", h."updatedAt" + INTERVAL '12 months', 'ACTIVE', 'Backfilled from completed handover'
FROM "handovers" h
WHERE h."status" = 'HANDED_OVER';
