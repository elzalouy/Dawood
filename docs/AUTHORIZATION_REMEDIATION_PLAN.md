# Authorization remediation plan

Phases 0–4 of this plan are complete.
Do not drop old enum columns until a later contract step.

Related:

- [AUTHORIZATION_AUDIT.md](./AUTHORIZATION_AUDIT.md)
- [PERMISSION_CATALOG.md](./PERMISSION_CATALOG.md)
- [ROLE_PERMISSION_MATRIX.md](./ROLE_PERMISSION_MATRIX.md)
- [AUTHORIZATION_ARCHITECTURE.md](./AUTHORIZATION_ARCHITECTURE.md)
- [MULTI_TENANCY.md](./MULTI_TENANCY.md)

---

## 1. Problem to solve

Authorization is split across role names, coarse grants, menus, and buttons.
Dashboard money is returned without a finance permission.
Companies cannot define custom roles.
Users cannot switch company.

Success: one catalog, company roles, backend permission guards, permission-aware UI, and dashboard fields filtered on the server.

---

## 2. Solutions

| Option                                             | Pros              | Cons                                                       |
| -------------------------------------------------- | ----------------- | ---------------------------------------------------------- |
| A. Keep `@Roles` and only hide menus               | Small change      | Custom roles and grant changes still disagree with the API |
| B. Permission guards, keep 7 fixed roles           | Safer API         | Companies still cannot add roles                           |
| C. Company roles + permission guards + UI registry | Matches SaaS need | Larger migration                                           |

**Recommended: C**, delivered in phases.
Keep current workflows.
Do not rebuild the app.

---

## 3. Solution gaps

| Gap                    | Status after Phase 4                                                |
| ---------------------- | ------------------------------------------------------------------- |
| Custom roles           | Done. `POST /roles`, custom codes, Roles UI                         |
| Multi-company          | Done. Switch API and UI when memberships > 1                        |
| Granular actions       | Done. Catalog codes on handlers                                     |
| Dashboard filter       | Done. Money needs `dashboard.financial_metrics.read`                |
| Lookup DTOs            | Done. Short lookup routes                                           |
| Entitlements           | Pass-through until billing                                          |
| `/auth/me` permissions | Done                                                                |
| Users assignment       | Still uses the Prisma role enum                                     |
| Last Company Admin     | Not enforced yet                                                    |
| Platform company APIs  | Permission codes exist. List/create company endpoints are not built |

---

## 4. DB changes

Do not run these until Phase 1 is approved.

Reuse:

- `Company`
- `User`
- `CompanyMembership`
- `CompanyRole`
- `CompanyPermission`
- `AuditLog`

### Expand

1. Add `CompanyRole.isCustom` or keep `isSystem`.
2. Add `CompanyMembershipRole` join: `membershipId`, `roleId`.
3. Add `User.isPlatformAdmin` boolean, default false.
4. Add `CompanyMembership.active` already exists as `isActive`.
5. Optional later: `CompanyEntitlement(companyId, featureCode)`.

### Backfill

1. For each membership, find `CompanyRole` with the same `companyId` and `code = membership.role`.
2. Insert `CompanyMembershipRole`.
3. Expand current grants using [ROLE_PERMISSION_MATRIX.md](./ROLE_PERMISSION_MATRIX.md).
4. Keep old grant codes until handlers no longer use them.
5. Set `isPlatformAdmin = true` for current `SUPER_ADMIN` users.
6. Give those users Company Admin grants listed in the matrix.

### Do not

- Delete old enum columns in the first migration.
- Create Project Manager or other unused roles.
- Grant Management `users.create`.
- Grant `finance.reject`.
- Grant Worker documents.

### Rollback

Keep old columns until Phase 4.
If backfill fails, drop new join rows and new grant codes.
Do not drop `CompanyPermission`.

### Contract later

After all code reads the new model:

- Stop writing `User.role` as the auth source.
- Remove Prisma `Role` enum when no column needs it.

---

## 5. APIs, DTOs, and responses

| API                         | Change                                                                                  |
| --------------------------- | --------------------------------------------------------------------------------------- |
| `GET /auth/me`              | Add `permissions`, `memberships`, `activeCompanyId`                                     |
| `POST /auth/switch-company` | New. Checks membership                                                                  |
| `GET /roles`                | Return custom roles, assigned user counts, catalog metadata                             |
| `POST /roles`               | Create custom role                                                                      |
| `PATCH /roles/:id`          | Update grants by role id, not only enum code                                            |
| Lookup routes               | `GET /properties/lookup`, `/projects/lookup`, `/work-items/lookup`, `/workforce/lookup` |
| `GET /reports/dashboard`    | Omit unauthorized fields                                                                |

Breaking change: clients that assume `role` is the only auth field.
Web app will be updated in Phase 3.
Keep `role` on the DTO during transition as a display field.

---

## 6. Business logic changes

| Area               | Change                                                                      |
| ------------------ | --------------------------------------------------------------------------- |
| `RolesGuard`       | Becomes permission guard. No Super Admin bypass. No empty fallback          |
| Controllers        | `@RequirePermissions` on every protected handler                            |
| `ReportingService` | Filter by dashboard permissions                                             |
| Services           | Keep tenant and client checks. Stop using role name as the main allow check |
| Roles service      | Custom roles, last Company Admin protection, no self-escalation             |
| Entitlement helper | Default allow until billing                                                 |

Approval policies that store `requiredRole` enum should later store a permission code.
Do not change approval workflow meaning in Phase 1.

---

## 7. Refactor needed?

**Yes.**

- Scalability: permission resolve per request; add cache only with invalidation.
- Dependencies: no new paid service.
- Config: JWT must include active company.
- Data: expand-contract migration.

### Minimal todo by phase

Phase 1:

- [x] `packages/contracts` — add catalog — one source
- [x] Prisma expand migration — membership roles — keep old columns
- [x] Permission resolver — effective grants for active company
- [x] Permission guard — deny by default
- [x] `/auth/me` — return permissions

Phase 2:

- [x] All controllers — `@RequirePermissions`
- [x] Reporting service — filter money
- [x] Lookup endpoints and DTOs
- [x] Amendment and maintenance permission mapping

Phase 3:

- [x] `App.tsx` — registry navigation and route guards
- [x] `LifecyclePages.tsx` — replace `can(user, role)`
- [x] Dashboard cards — permission based
- [x] Roles page — custom roles UI

Phase 4:

- [x] Tests listed below
- [x] Docs keep in sync
- [x] Migration dry run on a copy of local data

---

## 8. Testing coverage

Add allow and deny tests for:

| Area                | Allow                                                 | Deny                                                 |
| ------------------- | ----------------------------------------------------- | ---------------------------------------------------- |
| API permission      | Finance list with `finance.read`                      | Worker `GET /finance/transactions`                   |
| Direct URL          | Not a backend test; web route guard                   | Staff without `users.read` cannot use Users page     |
| Navigation          | Management sees Finance when `finance.read`           | Design does not see Finance                          |
| Buttons             | Management sees Approve with `finance.approve`        | Finance user does not see Approve                    |
| Dashboard           | Finance receives money                                | Worker payload has no `money`                        |
| Lookup              | QP `properties.lookup` returns short rows             | QP `GET /properties` full list denied if only lookup |
| Tenant              | Company A cannot read company B                       |                                                      |
| Client              | Client A cannot read client B                         |                                                      |
| Platform vs company | Company Admin cannot list all companies               | Platform admin cannot skip `finance.read`            |
| Revocation          | After grant removal, next request is 403              |                                                      |
| Company switch      | User with two memberships switches                    | Switch to a company with no membership fails         |
| Workflows           | Existing quotation, contract, quality, handover paths |                                                      |

Keep current API tests passing.
Dashboard tests must expect no Worker or Design money, and Finance money.

Phase 4 test files:

- `apps/api/test/authorization-phase4.spec.ts`
- `apps/web/src/auth.spec.ts`

---

## 9. Phase plan

| Phase | Work                                   | Code change     |
| ----- | -------------------------------------- | --------------- |
| 0     | Audit and design                       | Docs only. Done |
| 1     | Catalog, resolver, guard, `/auth/me`   | Done            |
| 2     | Controllers, dashboard, lookup, tenant | Done            |
| 3     | Frontend registry and Roles UI         | Done            |
| 4     | Tests, migration check, docs           | Done            |

---

## 10. Decisions that need approval

1. Management menu gains Quality and Finance because those reads already exist.
2. Worker loses unused `GET /workforce`.
3. QP keeps `daily_reports.read` during migration, without a Daily reports menu.
4. Current Super Admin becomes platform admin + company admin for the current company.
5. Management does not receive user administration on migrate.
6. Dashboard money is removed from Design, Quality, and Worker.
7. Combined Quality & Procurement role stays as one template.

These decisions were approved and applied in Phases 1–3.
