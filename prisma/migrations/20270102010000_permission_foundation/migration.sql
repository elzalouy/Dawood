-- Phase 1 authorization foundation.
-- Expand only. Keep User.role, CompanyMembership.role, and legacy grant codes.

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "isPlatformAdmin" BOOLEAN NOT NULL DEFAULT false;

UPDATE "users"
SET "isPlatformAdmin" = true
WHERE "role" = 'SUPER_ADMIN';

CREATE TABLE IF NOT EXISTS "company_membership_roles" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "membershipId" UUID NOT NULL,
    "roleId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "company_membership_roles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "company_membership_roles_membershipId_roleId_key"
  ON "company_membership_roles"("membershipId", "roleId");
CREATE INDEX IF NOT EXISTS "company_membership_roles_companyId_idx"
  ON "company_membership_roles"("companyId");
CREATE INDEX IF NOT EXISTS "company_membership_roles_roleId_idx"
  ON "company_membership_roles"("roleId");

ALTER TABLE "company_membership_roles"
  DROP CONSTRAINT IF EXISTS "company_membership_roles_companyId_fkey";
ALTER TABLE "company_membership_roles"
  ADD CONSTRAINT "company_membership_roles_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "company_membership_roles"
  DROP CONSTRAINT IF EXISTS "company_membership_roles_membershipId_fkey";
ALTER TABLE "company_membership_roles"
  ADD CONSTRAINT "company_membership_roles_membershipId_fkey"
  FOREIGN KEY ("membershipId") REFERENCES "company_memberships"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "company_membership_roles"
  DROP CONSTRAINT IF EXISTS "company_membership_roles_roleId_fkey";
ALTER TABLE "company_membership_roles"
  ADD CONSTRAINT "company_membership_roles_roleId_fkey"
  FOREIGN KEY ("roleId") REFERENCES "company_roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "company_membership_roles" ("id", "companyId", "membershipId", "roleId")
SELECT gen_random_uuid(), m."companyId", m."id", r."id"
FROM "company_memberships" m
JOIN "company_roles" r
  ON r."companyId" = m."companyId"
 AND r."code" = m."role"::text
WHERE NOT EXISTS (
  SELECT 1
  FROM "company_membership_roles" existing
  WHERE existing."membershipId" = m."id"
    AND existing."roleId" = r."id"
);
