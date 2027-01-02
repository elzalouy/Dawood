-- Phase 2: narrower lookup access. Keep daily_reports.read for Quality.

DELETE FROM "company_permissions" p
USING "company_roles" r
WHERE p."roleId" = r."id"
  AND r."code" = 'QUALITY_PROCUREMENT_ENGINEER'
  AND p."code" IN ('properties.read', 'projects.read', 'work_items.read');

DELETE FROM "company_permissions" p
USING "company_roles" r
WHERE p."roleId" = r."id"
  AND r."code" = 'FINANCE_ACCOUNTANT'
  AND p."code" IN ('properties.read', 'projects.read');

DELETE FROM "company_permissions" p
USING "company_roles" r
WHERE p."roleId" = r."id"
  AND r."code" = 'EXECUTION_TEAM_WORKER'
  AND p."code" IN ('workforce.read', 'workforce.lookup', 'workforce.salary.read');

INSERT INTO "company_permissions" ("id", "companyId", "roleId", "code")
SELECT gen_random_uuid(), r."companyId", r."id", v.code
FROM "company_roles" r
JOIN (
  VALUES
    ('QUALITY_PROCUREMENT_ENGINEER', 'properties.lookup'),
    ('QUALITY_PROCUREMENT_ENGINEER', 'projects.lookup'),
    ('QUALITY_PROCUREMENT_ENGINEER', 'work_items.lookup'),
    ('FINANCE_ACCOUNTANT', 'properties.lookup'),
    ('FINANCE_ACCOUNTANT', 'projects.lookup'),
    ('FINANCE_ACCOUNTANT', 'customers.lookup'),
    ('INTERIOR_DESIGN_ENGINEER', 'properties.lookup'),
    ('MANAGEMENT', 'properties.lookup'),
    ('MANAGEMENT', 'projects.lookup'),
    ('MANAGEMENT', 'work_items.lookup'),
    ('MANAGEMENT', 'workforce.lookup'),
    ('MANAGEMENT', 'customers.lookup'),
    ('MANAGEMENT', 'suppliers.lookup')
) AS v(role_code, code)
  ON r."code" = v.role_code
WHERE NOT EXISTS (
  SELECT 1
  FROM "company_permissions" existing
  WHERE existing."roleId" = r."id"
    AND existing."code" = v.code
);
