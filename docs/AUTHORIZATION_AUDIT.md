# Authorization audit (Phase 0)

This document records the Dawood Construct authorization system **as it was in Phase 0**.
It uses `dawood-ui-api-differences.csv` as the baseline (55 findings).
Not every difference is a bug.

Phase 0 did not change application code or the database.

**Status after Phase 4:** Phases 1–3 implemented the target model.
The request path is now JWT → `AuthorizationGuard` → `@RequirePermissions`.
There is no Super Admin bypass.
Menus and buttons read permission codes.
See [AUTHORIZATION_ARCHITECTURE.md](./AUTHORIZATION_ARCHITECTURE.md) for the implemented design.
The rest of this file is the Phase 0 baseline.

Related documents:

- [PERMISSION_CATALOG.md](./PERMISSION_CATALOG.md)
- [ROLE_PERMISSION_MATRIX.md](./ROLE_PERMISSION_MATRIX.md)
- [AUTHORIZATION_ARCHITECTURE.md](./AUTHORIZATION_ARCHITECTURE.md)
- [AUTHORIZATION_REMEDIATION_PLAN.md](./AUTHORIZATION_REMEDIATION_PLAN.md)
- [MULTI_TENANCY.md](./MULTI_TENANCY.md)

---

## 1. Purpose

Dawood Construct is a construction and interior-finishing platform.
It is moving toward multi-company SaaS.

Today access is decided by several lists that are not one source of truth:

| Layer          | Where it lives                              | What it controls                         |
| -------------- | ------------------------------------------- | ---------------------------------------- |
| Login          | JWT + `JwtStrategy`                         | Who is signed in                         |
| Active company | `CompanyMembership` + `User.companyId`      | Which tenant                             |
| Route roles    | `@Roles(...)` on controllers                | Which system role names may call the API |
| Company grants | `CompanyPermission` + `permission-map.ts`   | Coarse `module.read` / `module.write`    |
| Staff menu     | `navFor()` in `apps/web/src/App.tsx`        | Which links appear                       |
| Staff routes   | `App.tsx` `Shell` routes                    | Every staff page is registered           |
| Buttons        | `can(user, "ROLE")` in `LifecyclePages.tsx` | Which actions the UI shows               |
| Dashboard      | `reporting.service.ts` + `COUNT_META`       | Counts, money, delays, and card clicks   |
| Client portal  | `ClientPortal.tsx`                          | Grouped client pages                     |

The backend is the security boundary.
The frontend is a usability layer.
A hidden menu item is not a security control.

---

## 2. Current request path

```
Browser
  → JWT
  → JwtAuthGuard (skip if @Public)
  → RolesGuard
       1. require @Roles, else deny
       2. SUPER_ADMIN returns allow (full bypass)
       3. role must be in @Roles
       4. map path to module.read / module.write
       5. if no company role row, or zero permission rows: allow (role-only fallback)
       6. else require the mapped grant
  → service uses companyIdOf(actor)
  → some services also filter CLIENT by clientId
```

Public routes: `POST /auth/login`, `GET /health`.
All other controller handlers inspected have `@Roles`.
There are 20 controllers.

---

## 3. What already works

| Control                                                                 | Status                           |
| ----------------------------------------------------------------------- | -------------------------------- |
| Deny by default when `@Roles` is missing                                | Yes                              |
| Tenant filter from actor company, not from a client-supplied company id | Yes, `companyIdOf`               |
| Client isolation on many list/get paths                                 | Yes, role checks in services     |
| Client quotation hides `internalCost`                                   | Yes                              |
| Client finance list limited to posted/reversed own rows                 | Yes                              |
| Client quality list limited to `clientVisible`                          | Yes                              |
| Worker work-item list limited to assigned rows                          | Yes                              |
| Worker workforce list hides salary                                      | Yes                              |
| Posted finance cannot be edited                                         | Yes, service throws              |
| Segregation of duties on finance approve                                | Yes                              |
| Management must keep `roles.manage`                                     | Yes                              |
| Super Admin grants cannot be reduced                                    | Yes                              |
| Existing API tests                                                      | 36/36 passed in this Phase 0 run |

---

## 4. Security-critical issues

These are the issues that must be fixed before the rest of the redesign.

| ID  | Issue                                                      | Why it matters                                                                                                                                                 |
| --- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | Dashboard money is returned to Design, Quality, and Worker | `GET /reports/dashboard` only needs `reports.read`. `moneyTotals()` runs for every staff dashboard. Worker has no `finance.read`.                              |
| S2  | Super Admin bypass in `RolesGuard`                         | Super Admin skips `@Roles` and company grants. Platform power and company power are the same role today.                                                       |
| S3  | Empty or missing permission rows fall back to role-only    | If a company role has zero grants, the grant check is skipped. A missing `CompanyRole` also skips the grant check.                                             |
| S4  | Two write paths are not in `permission-map.ts`             | `POST /amendments/:id/approve` and `POST /maintenance/:id/complete` only check `@Roles`. Removing `procurement.write` or `handover.write` does not block them. |
| S5  | Staff routes are not permission-protected                  | Any staff user can open `/finance` or `/users` by URL. The page loads. The API may then return 403. This is missing route protection, not a backend bypass.    |
| S6  | Lookup uses full module read                               | Quality and Finance can call full `GET /properties` and `GET /projects`. The payload is the full record, not a lookup DTO.                                     |

S1 is the financial exposure named in the product request.
Current dashboard tests expect money strings on staff dashboards.
Fixing S1 is a behavior change and needs the tests updated in a later phase.

---

## 5. Classification of the 55 CSV findings

Class key:

| Class                              | Meaning                                                                           |
| ---------------------------------- | --------------------------------------------------------------------------------- |
| Security vulnerability             | Unauthorized data or action can succeed, or a control can be skipped              |
| Authorization inconsistency        | API, grant, menu, or UI disagree, and the disagreement is not only a missing link |
| Missing navigation                 | The user is allowed to use a page, but the menu does not show it                  |
| Missing route protection           | The UI route opens without a permission check                                     |
| Intentional lookup access          | The role needs a list to fill a form, but should not get the full module page     |
| Intentional client portal grouping | Client APIs are grouped under portal pages on purpose                             |
| Dashboard usability issue          | A card is shown but cannot open, or the home page ignores some dashboard fields   |
| Architectural limitation           | The current design cannot express the needed rule                                 |

| #   | Finding                                                                  | Class                              | Bug?                         | Notes                                                                                                                                                              |
| --- | ------------------------------------------------------------------------ | ---------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | QP can list properties; no Properties menu                               | Intentional lookup access          | No, if lookup is the goal    | Inspections and documents load `/properties`. Full property records are returned.                                                                                  |
| 2   | Finance can list properties; no Properties menu                          | Intentional lookup access          | No, if lookup is the goal    | Documents page loads `/properties`.                                                                                                                                |
| 3   | QP can list projects; no Projects menu                                   | Intentional lookup access          | No, if lookup is the goal    | Handover loads `/projects`.                                                                                                                                        |
| 4   | Finance can list projects; no Projects menu                              | Intentional lookup access          | No, if lookup is the goal    | Procurement loads `/projects`.                                                                                                                                     |
| 5   | QP can list work items; no Work items menu                               | Intentional lookup access          | No, if lookup is the goal    | Quality page loads `/work-items`.                                                                                                                                  |
| 6   | QP can list daily reports; no Daily reports menu                         | Intentional lookup access          | Partial                      | Quality has `daily_reports.read`. The Quality pages inspected do not need the full daily-report module. Treat as over-broad module read until a lookup is defined. |
| 7   | Worker can list workforce; no Workforce menu                             | Authorization inconsistency        | Yes                          | Worker pages do not load workforce. The API still returns company worker names.                                                                                    |
| 8   | Finance can list workforce; no Workforce menu                            | Intentional lookup access          | No, if lookup is the goal    | Finance receives salary fields. A lookup should not return salary unless a payroll action needs it.                                                                |
| 9   | Management can list quality; no Quality menu                             | Missing navigation                 | Yes, for Management workflow | Read is allowed. Write stays with Quality. Direct URL works.                                                                                                       |
| 10  | Management can list finance; no Finance menu                             | Missing navigation                 | Yes, for Management workflow | Read and approve are allowed. Direct URL works. This is not a lookup.                                                                                              |
| 11  | Management dashboard shows users count; card cannot open                 | Dashboard usability issue          | Yes                          | `GET /users` is Super Admin only. The count still appears.                                                                                                         |
| 12  | Management quality card cannot open                                      | Dashboard usability issue          | Yes                          | Follows from missing Quality menu.                                                                                                                                 |
| 13  | Management transactions card cannot open                                 | Dashboard usability issue          | Yes                          | Follows from missing Finance menu.                                                                                                                                 |
| 14  | Design dashboard returns money totals                                    | Security vulnerability             | Yes                          | Design has no `finance.read`.                                                                                                                                      |
| 15  | Design delay card for work items cannot open                             | Dashboard usability issue          | Yes                          | Delay counts are returned to every staff role.                                                                                                                     |
| 16  | Design delay card for installments cannot open                           | Dashboard usability issue          | Yes                          | Overdue installment count is also financial-adjacent.                                                                                                              |
| 17  | Design delay card for open projects cannot open                          | Dashboard usability issue          | Yes                          |                                                                                                                                                                    |
| 18  | QP pending-inspection card cannot open                                   | Dashboard usability issue          | Yes                          | Target is `/work-items`, which is not in the Quality menu.                                                                                                         |
| 19  | QP dashboard returns money totals                                        | Security vulnerability             | Yes                          | Quality has no `finance.read`.                                                                                                                                     |
| 20  | QP delay card for work items cannot open                                 | Dashboard usability issue          | Yes                          |                                                                                                                                                                    |
| 21  | QP delay card for installments cannot open                               | Dashboard usability issue          | Yes                          | Financial-adjacent count.                                                                                                                                          |
| 22  | QP delay card for open projects cannot open                              | Dashboard usability issue          | Yes                          |                                                                                                                                                                    |
| 23  | Worker dashboard returns money totals                                    | Security vulnerability             | Yes                          | Highest priority financial exposure.                                                                                                                               |
| 24  | Worker delay card for installments cannot open                           | Dashboard usability issue          | Yes                          | Also a financial-adjacent count.                                                                                                                                   |
| 25  | Finance delay card for work items cannot open                            | Dashboard usability issue          | Yes                          |                                                                                                                                                                    |
| 26  | Finance delay card for open projects cannot open                         | Dashboard usability issue          | Yes                          |                                                                                                                                                                    |
| 27  | Client inspections have no own menu item                                 | Intentional client portal grouping | No                           | Shown on Properties.                                                                                                                                               |
| 28  | Client quotations, contracts, change orders, finance grouped             | Intentional client portal grouping | No                           | Payments page. Old URLs redirect.                                                                                                                                  |
| 29  | Client projects, work items, daily reports, quality grouped              | Intentional client portal grouping | No                           | Progress page. Client work-item and quality payloads are already reduced.                                                                                          |
| 30  | Client warranties have no own menu item                                  | Intentional client portal grouping | No                           | Shown on Handover.                                                                                                                                                 |
| 31  | Client can call customers API; no Customers page                         | Intentional client portal grouping | No                           | Home shows the customer from `/portal/summary`. Client list is isolated to own customer.                                                                           |
| 32  | Client home uses portal summary counts; dashboard counts unused          | Dashboard usability issue          | No security bug              | Home still shows client money and delay cards. Delays are not links.                                                                                               |
| 33  | QP inspections page loads properties                                     | Intentional lookup access          | No                           | Same need as finding 1.                                                                                                                                            |
| 34  | QP quality page loads work items                                         | Intentional lookup access          | No                           | Same need as finding 5.                                                                                                                                            |
| 35  | QP quality page loads defects                                            | Intentional lookup access          | No                           | Defects currently use `work_items.read`.                                                                                                                           |
| 36  | QP handover page loads projects                                          | Intentional lookup access          | No                           | Same need as finding 3.                                                                                                                                            |
| 37  | QP documents page loads properties                                       | Intentional lookup access          | No                           | Same need as finding 1.                                                                                                                                            |
| 38  | Finance procurement page loads projects                                  | Intentional lookup access          | No                           | Same need as finding 4.                                                                                                                                            |
| 39  | Finance documents page loads properties                                  | Intentional lookup access          | No                           | Same need as finding 2.                                                                                                                                            |
| 40  | Management can open Finance by URL                                       | Missing navigation                 | Yes                          | Duplicate of finding 10. Full finance page, not a lookup.                                                                                                          |
| 41  | Management can open Quality by URL                                       | Missing navigation                 | Yes                          | Duplicate of finding 9.                                                                                                                                            |
| 42  | Worker can open Workforce by URL                                         | Authorization inconsistency        | Yes                          | Same as finding 7.                                                                                                                                                 |
| 43  | Every staff route is registered                                          | Missing route protection           | Yes                          | Direct URL is not blocked in the UI. API remains the security check.                                                                                               |
| 44  | Only Leads blocks in the UI                                              | Missing route protection           | Yes                          | Other pages load, then fail on API 403.                                                                                                                            |
| 45  | Roles page has no UI role gate                                           | Missing route protection           | Partial                      | API allows Super Admin and Management. UI should still hide the page.                                                                                              |
| 46  | Menu is hardcoded by role name                                           | Architectural limitation           | Yes                          | Changing Roles page grants does not change the menu.                                                                                                               |
| 47  | Buttons use role names; Super Admin sees every button                    | Architectural limitation           | Yes                          | 82 `can(user, ...)` checks. Buttons do not read permission codes.                                                                                                  |
| 48  | Super Admin skips role and grant checks                                  | Security vulnerability             | Yes                          | Bypass is unrestricted inside the current company.                                                                                                                 |
| 49  | Management can approve finance; Finance not in menu                      | Missing navigation                 | Yes                          | API and Approve button work if the page is opened by URL.                                                                                                          |
| 50  | Management can read quality; cannot write                                | Architectural limitation           | No                           | This split is valid. It should become `quality.read` without `quality.create` / `quality.approve`.                                                                 |
| 51  | Management dashboard shows users count                                   | Dashboard usability issue          | Yes                          | Duplicate of finding 11.                                                                                                                                           |
| 52  | Worker cannot use documents; no documents menu                           | Architectural limitation           | No                           | API deny and menu deny match. Keep this deny.                                                                                                                      |
| 53  | Document write `@Roles` omit SUPER_ADMIN                                 | Architectural limitation           | No as a live bug             | Super Admin still succeeds because of the bypass. After the bypass is removed, Super Admin or Company Admin must be granted explicit document permissions.         |
| 54  | Amendment approve and maintenance complete have no permission-map prefix | Security vulnerability             | Yes                          | Grant removal does not block these writes.                                                                                                                         |
| 55  | Finance PATCH lists roles, then service rejects posted edits             | Architectural limitation           | No                           | The endpoint is a hard deny. Later it should map to `finance.update` for drafts only, or be removed.                                                               |

### Count by class

| Class                              |  Count |
| ---------------------------------- | -----: |
| Intentional lookup access          |     16 |
| Intentional client portal grouping |      5 |
| Missing navigation                 |      6 |
| Missing route protection           |      3 |
| Dashboard usability issue          |     15 |
| Security vulnerability             |      5 |
| Authorization inconsistency        |      2 |
| Architectural limitation           |      3 |
| **Total**                          | **55** |

Findings 6 and 8 are lookup needs with extra data in the current payload.
They stay in “Intentional lookup access” because the workflow need is real.
The remediation is a lookup permission, not removal of access.

---

## 6. Extra findings not in the CSV

| ID  | Finding                                                                                      | Class                                                   |
| --- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| E1  | `User.role` and `CompanyMembership.role` are both stored                                     | Architectural limitation                                |
| E2  | Login picks the first active membership and also requires `User.companyId` to match          | Architectural limitation                                |
| E3  | Users cannot switch company                                                                  | Architectural limitation                                |
| E4  | Prisma `Role` enum fixes 7 application-wide roles                                            | Architectural limitation                                |
| E5  | Permission codes are only `read` / `write` / `manage`                                        | Architectural limitation                                |
| E6  | `permission-map.ts` is a second permission source beside `@Roles`                            | Architectural limitation                                |
| E7  | Frontend `RolesPage` copies the permission list instead of importing the catalog             | Architectural limitation                                |
| E8  | `/auth/me` does not return effective permissions                                             | Architectural limitation                                |
| E9  | No permission cache today; guard reads the database each request                             | Not a bug. Later cache must invalidate on grant change. |
| E10 | No subscription or entitlement model                                                         | Architectural limitation                                |
| E11 | Quality and Procurement are one system role                                                  | Architectural limitation                                |
| E12 | User admin is Super Admin only; Management can edit role grants                              | Authorization inconsistency                             |
| E13 | Client daily reports hide some fields; many staff list APIs return full rows to lookup roles | Authorization inconsistency                             |
| E14 | JWT secret falls back to `local-dev-only-change-me`                                          | Security vulnerability in non-local deploy              |
| E15 | Dashboard tests currently expect money on staff dashboards                                   | Test gap for S1                                         |
| E16 | `RolesService.ensureDefaults` recreates system roles by enum code                            | Blocks custom roles                                     |

---

## 7. Controller audit summary

| Area        | Current rule                                            | Gap                          |
| ----------- | ------------------------------------------------------- | ---------------------------- |
| Auth        | Public login; `/auth/me` any signed-in role             | No permissions on `me`       |
| Users       | Super Admin only                                        | No Company Admin             |
| Roles       | Super Admin and Management; `roles.manage`              | Cannot create custom roles   |
| Reports     | All signed-in roles; `reports.read`                     | Money not filtered           |
| Finance     | Role lists per action; `finance.read` / `finance.write` | Approve uses `finance.write` |
| Quality     | Management can list; Quality writes                     | Coarse grants                |
| Procurement | Many role lists                                         | Amendment approve unmapped   |
| Documents   | Super Admin omitted from write `@Roles`                 | Hidden by bypass             |
| Portal      | Client only; `portal.read`                              | Keep client isolation        |
| Workforce   | Management, Finance, Worker can list                    | Worker list may be unused    |

Services still branch on `actor.role === 'CLIENT'` and `SUPER_ADMIN`.
Permission guards will not replace resource checks.
Client and tenant filters must stay in services.

---

## 8. Frontend audit summary

| Surface               | Current behavior                                     |
| --------------------- | ---------------------------------------------------- |
| Staff vs client shell | `user.role === "CLIENT"` chooses the portal          |
| Menu                  | `navFor(role)` hardcoded lists                       |
| Routes                | All staff pages registered for every staff user      |
| Dashboard cards       | Click only if `COUNT_META.to` is in the current menu |
| Money cards           | Shown whenever the API returns `money`               |
| Buttons               | Role names, with Super Admin treated as all roles    |
| Roles page            | Edits grants for the 7 system roles only             |

---

## 9. Data model today

Existing models to reuse:

| Model               | Use today                                          |
| ------------------- | -------------------------------------------------- |
| `Company`           | Tenant                                             |
| `User`              | Login identity; also stores `role` and `companyId` |
| `CompanyMembership` | User in company with enum `role`                   |
| `CompanyRole`       | Per-company copy of the 7 system roles             |
| `CompanyPermission` | Grant rows (`code` string)                         |
| `AuditLog`          | Auth and business audit                            |

There is no membership-to-custom-role foreign key.
There is no platform-admin flag.
There is no subscription table.

---

## 10. Phase 0 conclusion

The product already has tenant filters and many client checks.
The main problems are:

1. Financial dashboard data returned without `finance.read`.
2. Authorization split across roles, coarse grants, menus, and buttons.
3. Super Admin bypass.
4. Lookup implemented as full module read.
5. No custom company roles and no company switch.

Phase 1 must not start until this audit and the migration plan are approved.
