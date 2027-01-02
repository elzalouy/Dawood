# Authorization architecture

This started as the Phase 0 design.
Phases 1–3 implemented it.
Phase 4 added tests, a migration dry run, and this status update.

Related: [PERMISSION_CATALOG.md](./PERMISSION_CATALOG.md), [MULTI_TENANCY.md](./MULTI_TENANCY.md).

---

## 1. Requirements and assumptions

| Item         | Decision                                                                                 |
| ------------ | ---------------------------------------------------------------------------------------- |
| Scope        | Company authorization, platform admin boundary, client isolation, dashboard filtering    |
| Out of scope | Billing, paid cloud, production deploy                                                   |
| Scale        | Low today (one seeded company). Design for many companies                                |
| Latency      | Permission check should stay in the request path, target under 20 ms with optional cache |
| Consistency  | Permission changes must apply on the next request, or after cache invalidation           |
| Failure      | Deny by default. Missing catalog mapping is a deny, not an allow                         |

Assumptions:

- Keep NestJS, React, Prisma, PostgreSQL.
- Keep current business workflows.
- Keep the 7 current roles as starter templates, not as the only roles.
- Do not grant new actions during migration.

---

## 2. Target model

```
Permission Registry (shared catalog)
  → Company Roles (system templates + custom roles)
  → Permission Grants
  → User Membership (user + company + one or more roles)
  → Effective Permissions (for the active company)
```

Effective access requires all of:

1. Active company membership
2. Required company permission
3. Subscription feature available (pass-through until billing exists)
4. Resource-level authorization (tenant, client, assignment)

```mermaid
flowchart LR
  User --> Membership
  Membership --> Company
  Membership --> CompanyRole
  CompanyRole --> Grants
  Grants --> Catalog
  Request --> Guard
  Guard --> Membership
  Guard --> Grants
  Guard --> Entitlement
  Guard --> Service
  Service --> ResourceCheck
```

---

## 3. One catalog

The catalog lives in `packages/contracts`.
API and web import the same codes.

Handlers use `@RequirePermissions` or `@RequireAnyPermissions`.
Path-prefix mapping is not the source of truth.
The handler decorator is the source of truth.
`permission-map.ts` and `RolesGuard` files still exist, but they are not on the request path.

---

## 4. Identity and membership

| Concept             | Rule                                                                                |
| ------------------- | ----------------------------------------------------------------------------------- |
| User                | Login identity. Email stays unique                                                  |
| Membership          | User belongs to a company. Unique `(companyId, userId)`                             |
| Active company      | Chosen at login or by a switch endpoint. Stored in the session token as `companyId` |
| Roles on membership | Many-to-many. Effective permissions are the union of grants                         |
| Client user         | Membership role template `CLIENT`, plus `clientId` on the customer link             |

`User.role` and `User.companyId` stay during expand-contract.
New writes update membership first.
Reads use membership for the active company.

Company switch:

1. Check active membership for the target company.
2. Issue a new token with that `companyId`.
3. Return effective permissions for that company.
4. Never accept a frontend `companyId` without this check.

---

## 5. Platform Super Admin and Company Admin

| Actor                | Can do                                                      | Cannot do                          |
| -------------------- | ----------------------------------------------------------- | ---------------------------------- |
| Platform Super Admin | Create companies, disable companies, assign platform admins | Silently act as every company user |
| Company Admin        | Users, roles, grants, settings in own company               | See another company                |
| Management           | Business operations as granted                              | Platform company list              |

Remove the `RolesGuard` Super Admin bypass.

If a platform admin must inspect a company, add an audited support permission later.
Do not add that bypass in the first migration.

Current seeded Super Admin users become:

- Platform Super Admin flag, and
- Company Admin membership in their current company, with the same company actions they can run today (`users.*`, documents, and the current Super Admin company screens).

Do not give Management `users.create` during migration.
Today only Super Admin manages users.

---

## 6. Backend guard

Replace `@Roles` with `@RequirePermissions`.

Example:

```ts
@RequirePermissions('finance.read')
@Get()
findAll() {}

@RequirePermissions('finance.approve')
@Post(':id/approve')
approve() {}
```

Guard order:

1. `@Public()` allows login and health.
2. JWT must be valid.
3. Active membership must exist for token `companyId`.
4. Handler must declare permissions, else deny.
5. Effective permissions must include every required code.
6. Entitlement check runs if the module is feature-gated. Until billing exists, entitlement is true for the current company.
7. Service still checks resource ownership.

No role-only fallback.
No empty-grant fallback.
No Super Admin skip.

`/auth/me` returns:

- user
- active company
- memberships (id, company name)
- effective permissions
- clientId if client

Permission resolution reads the database.
If a cache is added later, invalidate it when grants or memberships change.

---

## 7. Frontend

The frontend consumes effective permissions from `/auth/me`.

Navigation comes from a page registry:

```ts
{ path: "/finance", requiredPermissions: ["finance.read"] }
{ path: "/quality", requiredPermissions: ["quality.read"] }
```

Rules:

- Hide a menu item when the permission is missing.
- Block the route when the permission is missing.
- Hide a button when the action permission is missing.
- Dashboard cards open only when the target page permission is present.
- Client portal keeps grouped pages. Portal routes require `portal.read` plus the page permission.

Frontend checks are not security.
The API still denies.

Replace `can(user, "MANAGEMENT")` with `can(user, "finance.approve")` and similar codes.
Replace `navFor(role)` with the registry.

Lookup pages do not appear in the menu.
Forms call lookup endpoints.

---

## 8. Dashboard security

`ReportingService` builds the payload from permissions, not from role name.

| Permission                           | Fields                                              |
| ------------------------------------ | --------------------------------------------------- |
| `dashboard.read`                     | Base payload                                        |
| `dashboard.financial_metrics.read`   | `money`, transaction counts                         |
| `dashboard.sales_metrics.read`       | leads, quotations, contracts                        |
| `dashboard.project_metrics.read`     | projects, work items, delays that are not financial |
| `dashboard.quality_metrics.read`     | inspections, quality counts                         |
| `dashboard.procurement_metrics.read` | purchases                                           |
| `dashboard.workforce_metrics.read`   | workforce counts                                    |
| `dashboard.user_metrics.read`        | users count                                         |

Worker, Design, and Quality must not receive `money`.
Overdue installment counts need `dashboard.financial_metrics.read`.

---

## 9. Client portal

Keep grouped navigation:

| Portal page | APIs                                          |
| ----------- | --------------------------------------------- |
| Home        | `/portal/summary`, dashboard                  |
| Properties  | properties, inspections                       |
| Progress    | projects, work items, daily reports, quality  |
| Designs     | designs                                       |
| Payments    | quotations, contracts, change orders, finance |
| Documents   | documents                                     |
| Handover    | handover, warranties                          |

Every client query keeps `companyId` and `clientId` filters.
Internal documents stay hidden.

---

## 10. Roles UI

The Roles page becomes company role administration:

- Create custom roles
- Edit name
- Assign or remove permissions, grouped by module
- Show descriptions and sensitive flags
- Show assigned users
- Block privilege escalation: a user cannot grant a permission they do not hold, except Company Admin for company permissions
- System templates can be copied; system role codes stay protected from delete

Not done yet:

- Last Company Admin protection on user-role assignment
- Users page still assigns the Prisma role enum, not custom membership roles

---

## 11. Trade-offs

| Decision                | Chosen                                               | Alternative                  | Why                                    | Cost                                          |
| ----------------------- | ---------------------------------------------------- | ---------------------------- | -------------------------------------- | --------------------------------------------- |
| Permission source       | Handler decorator + shared catalog                   | Keep path map                | Path maps missed two write routes      | Every handler must be annotated               |
| Super Admin             | No bypass; explicit platform permissions             | Keep bypass                  | Bypass hides missing grants            | Seed and tests must list Company Admin grants |
| Role storage            | Company roles + membership join                      | Keep Prisma enum             | Custom roles need data, not code       | Migration of enum columns                     |
| Multi-role membership   | Union of grants                                      | One role per user            | SaaS users often wear two hats         | UI for assignment is larger                   |
| Lookup                  | Separate permission and DTO                          | Full module read             | Limits data for Finance and Quality    | Extra endpoints                               |
| Dashboard               | Filter on the server                                 | Hide money in UI             | UI hide is not security                | Dashboard tests change                        |
| Entitlements            | Separate check, default allow now                    | Mix into permissions         | Billing comes later                    | One extra guard step                          |
| Custom roles at migrate | Keep 7 templates; do not auto-create Project Manager | Create all example roles now | Avoid unused roles and privilege drift | Companies add roles later                     |

---

## 12. Developer rules after implementation

1. Add the permission to the catalog first.
2. Put `@RequirePermissions` on the handler.
3. Keep tenant and client checks in the service.
4. Register the page with `requiredPermissions`.
5. Gate buttons with the action permission.
6. Add allow and deny tests.
