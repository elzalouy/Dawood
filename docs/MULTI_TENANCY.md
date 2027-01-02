# Multi-tenancy

This document describes tenant rules for Dawood Construct.
Phase 0 recorded the old rules.
Phases 1–3 added membership roles, company switch, and token `companyId`.

---

## 1. Tenant

The tenant is `Company`.
Every business row has `companyId`.

The API must take `companyId` from the signed-in membership.
It must not trust a company id sent by the frontend.

Helper today: `companyIdOf(actor)` in `apps/api/src/common/tenant.ts`.

---

## 2. Current behavior

| Rule                 | Current state                                                              |
| -------------------- | -------------------------------------------------------------------------- |
| Tenant               | `Company`. Business rows keep `companyId`                                  |
| Membership           | Unique `(companyId, userId)`. A user may have more than one membership     |
| Active company       | Token `companyId`. Guard resolves permissions for that company             |
| Company switch       | `POST /auth/switch-company` checks membership, then issues a new token     |
| Super Admin          | Platform flag plus company grants. No silent bypass of company permissions |
| Client isolation     | Services still filter `clientId` when role is `CLIENT`                     |
| Cross-company read   | Blocked by `companyId` filters in services                                 |
| Frontend `companyId` | Not trusted. API uses the token membership                                 |

`User.role` and `User.companyId` stay during expand-contract.
Reads use membership for the active company.

---

## 3. Target behavior

1. A user may have memberships in many companies.
2. The token carries the active `companyId`.
3. Switch company only after membership check.
4. Effective permissions are resolved for the active company only.
5. Platform Super Admin manages companies. Platform Super Admin does not skip company permission checks.
6. Company Admin manages one company.
7. Client users stay limited to their `clientId` inside the active company.

```mermaid
sequenceDiagram
  participant UI
  participant API
  participant DB
  UI->>API: POST /auth/login
  API->>DB: user + active memberships
  API-->>UI: token with companyId, permissions
  UI->>API: POST /auth/switch-company
  API->>DB: membership for target company
  API-->>UI: new token and permissions
  UI->>API: GET /finance/transactions
  API->>DB: grants for membership in token company
  API-->>UI: rows for that company only
```

---

## 4. Resource checks

Permission is not enough.

| Resource                                            | Extra check                                                               |
| --------------------------------------------------- | ------------------------------------------------------------------------- |
| Any company row                                     | `row.companyId` equals active company                                     |
| Client property, project, design, payment, document | `clientId` equals the client user                                         |
| Client document                                     | also `visibility = CLIENT`                                                |
| Worker work item                                    | assigned to that worker, unless the user has a wider work-item permission |
| Finance approve                                     | creator cannot approve own row                                            |

---

## 5. Frontend company id

The web app may show the active company name.
If it sends a company id, the API still checks membership.
The API ignores a company id that does not match the token, or rejects the request.

---

## 6. Subscription entitlements

Entitlements belong to the company, not the user.

Effective access:

1. Active membership
2. Company permission
3. Company entitlement
4. Resource check

Until billing exists, entitlement is treated as available for the current company.
Do not store feature flags as permission codes.

---

## 7. What must not change without a migration plan

- Existing `companyId` values
- Dawood seed company `aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa`
- Client isolation
- Deny when membership is missing
