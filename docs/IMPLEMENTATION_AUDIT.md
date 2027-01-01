# Dawood Construct — Implementation Audit

**Date:** 2027-01-01  
**Source of truth:** current repository at `/Volumes/Work/Dawood`  
**Scope:** inspect the existing application. Do not rebuild it.  
**Runtime:** local PostgreSQL on port 5433, API on `http://localhost:3000/api/v1`.  
**Frontend UI:** source was inspected. The web app was not open in a browser during this audit.

This audit records what exists today. Later work must keep working features and fix gaps in small steps.

---

## Classification

| Code | Meaning |
|------|---------|
| `IMPLEMENTED_AND_VERIFIED` | Full path was checked at runtime: API → logic → database → authorization → response |
| `IMPLEMENTED_NOT_RUNTIME_VERIFIED` | Code and schema exist. This audit did not run the full path |
| `PARTIAL` | Some of the required flow exists. Important parts are missing |
| `MISSING` | Not present in schema, API, or UI |
| `INCORRECT` | Present, but the business rule or data rule is wrong |
| `ENHANCEMENT` | Works for a first slice. Needs a stronger design for the target product |

A database table or a screen is not enough to mark a feature verified.

---

## 1. Existing architecture

### 1.1 Repository layout

| Path | Role |
|------|------|
| `apps/api` | NestJS REST API |
| `apps/web` | React + Vite staff console and client portal |
| `packages/contracts` | Shared roles, status lists, DTO types |
| `packages/shared-kernel` | `DomainError`, `Money`, unused `DomainEvent` type |
| `prisma/` | Schema, 4 migrations, seed |
| `helm/` | Prepared Kubernetes charts. Deploy is blocked |
| `.github/workflows/` | CI runs. Deploy jobs are disabled |

**Classification:** `IMPLEMENTED_NOT_RUNTIME_VERIFIED` as a modular monolith.

### 1.2 Runtime stack (actual)

The prompt lists some libraries that are **not** in this repo. The current stack is:

| Layer | Actual libraries |
|-------|------------------|
| Frontend | React 19, TypeScript, Vite 7, React Router 7, Tailwind 4, Lucide. Custom `fetch` client. Custom i18n |
| Backend | NestJS 11, Prisma 6, PostgreSQL 16, JWT, class-validator |
| Tests | Jest only. 3 files, 4 tests |
| Infra | Docker Compose for Postgres only. Helm charts prepared. No Terraform |

**Not present today:** TanStack Query, React Hook Form, Zod, Recharts, Axios, shadcn/ui, Swagger/OpenAPI, Vitest, Playwright, GCS, Terraform.

Keep the current stack unless a later change needs a new library. If a library is added, record why.

### 1.3 Backend shape

- Global prefix: `/api/v1`
- Global JWT guard, then role guard
- Deny by default: a route with no `@Roles` is rejected
- `SUPER_ADMIN` skips the role list
- Most modules are `controller + service + Prisma`
- Identity and Customers have a light `presentation / application` split
- No domain entities, aggregates, or repository interfaces
- Controllers for quality list, reporting, portal, and notifications query Prisma directly

**Classification:** `PARTIAL` modular monolith. Module folders exist. DDD layers do not.

### 1.4 Frontend shape

- One staff shell in `apps/web/src/App.tsx`
- One large staff page file: `apps/web/src/LifecyclePages.tsx`
- Separate client portal: `apps/web/src/client/ClientPortal.tsx`
- Token in `localStorage` key `dawood.token`
- Arabic and English catalogs exist and match (437 keys)
- No route guard by role. Nav and buttons hide actions. API is the real control

**Classification:** `PARTIAL`

### 1.5 Current lifecycle (as built)

```
Lead → Customer → Property → Site Inspection → Design → Client Approval
  → BOQ / Quotation → Contract → Initial payment → Project
  → Work items → Quality → Procurement / Expenses / Stock
  → Finance post / reverse → Change orders → Handover
```

This is a first vertical slice. It is not yet a full construction-management product.

---

## 2. Implemented business capabilities

These items have API logic and, where marked verified, a live check.

| Capability | Status | Evidence |
|------------|--------|----------|
| Health check with DB ping | `IMPLEMENTED_AND_VERIFIED` | `GET /health` returned `{ status: ok, database: up }` |
| Login with JWT | `IMPLEMENTED_AND_VERIFIED` | All 8 seeded users logged in |
| Unauthenticated API denied | `IMPLEMENTED_AND_VERIFIED` | `GET /leads` without token → 401 |
| Role deny on leads | `IMPLEMENTED_AND_VERIFIED` | Worker and Client → 403. Finance cannot create a lead |
| Inactive user cannot use JWT | `IMPLEMENTED_NOT_RUNTIME_VERIFIED` | `JwtStrategy` reloads user and checks `isActive` |
| User list / create / update | `IMPLEMENTED_NOT_RUNTIME_VERIFIED` | Super Admin routes exist |
| Lead create and allowed status moves | `IMPLEMENTED_AND_VERIFIED` | NEW → CONTACTED → QUALIFIED → SITE_VISIT_SCHEDULED worked. Skip NEW → QUALIFIED was rejected |
| Lead reject/cancel needs a reason | `IMPLEMENTED_NOT_RUNTIME_VERIFIED` | `REASON_REQUIRED` in `CustomersService.changeLeadStatus` |
| Lead convert creates a customer | `IMPLEMENTED_AND_VERIFIED` | Convert returned a new customer id |
| Customer list scoped for Client | `IMPLEMENTED_AND_VERIFIED` | Client A saw only own customer |
| Property create / list | `IMPLEMENTED_AND_VERIFIED` | Management created a property. Client A list was own records only |
| Client B cannot read Client A property | `IMPLEMENTED_AND_VERIFIED` | `GET /properties/:id` → 404 |
| Site inspection schedule and complete | `IMPLEMENTED_AND_VERIFIED` | Create `SCHEDULED`, complete `COMPLETED` |
| Design blocked until inspection complete | `IMPLEMENTED_AND_VERIFIED` | `DESIGN_GATE` |
| Approved design cannot be edited | `IMPLEMENTED_AND_VERIFIED` | PATCH approved design → `DESIGN_GATE` |
| Quotation blocked until design approved | `IMPLEMENTED_AND_VERIFIED` | `DESIGN_NOT_APPROVED` |
| BOQ locked after draft | `IMPLEMENTED_AND_VERIFIED` | Add line on accepted quotation → `QUOTATION_GATE` |
| Client quotation hides internal cost | `IMPLEMENTED_AND_VERIFIED` | Client detail had no `internalCost` or `unitCost` |
| Client B cannot read Client A quotation | `IMPLEMENTED_AND_VERIFIED` | 404 |
| Client B cannot read Client A contract | `IMPLEMENTED_AND_VERIFIED` | 404 |
| Money stored as Decimal | `IMPLEMENTED_AND_VERIFIED` | Finance post `10.1000`. Schema `Decimal(18,4)` |
| Posted finance row cannot be edited | `IMPLEMENTED_AND_VERIFIED` | PATCH → `FINANCE_GATE` |
| Finance reverse once | `IMPLEMENTED_AND_VERIFIED` | Reverse created `REVERSAL`. Second reverse rejected |
| Purchase segregation by role | `IMPLEMENTED_AND_VERIFIED` | Quality cannot call approve route (403). Management approved |
| Stock cannot go negative | `IMPLEMENTED_AND_VERIFIED` | OUT 5 from quantity 1 → `STOCK_GATE` |
| Worker cannot decide quality | `IMPLEMENTED_AND_VERIFIED` | 403 |
| Management cannot decide quality | `IMPLEMENTED_AND_VERIFIED` | 403 |
| Worker salary hidden from worker list | `IMPLEMENTED_AND_VERIFIED` | Worker payload had no salary fields |
| Client portal summary | `IMPLEMENTED_AND_VERIFIED` | `GET /portal/summary` returned scoped collections |
| Dashboard counts from database | `IMPLEMENTED_AND_VERIFIED` | `source: database` |
| Document type and size limits | `IMPLEMENTED_NOT_RUNTIME_VERIFIED` | PDF/JPEG/PNG/text, 5 MB, UUID storage key |
| Arabic / English UI strings | `IMPLEMENTED_NOT_RUNTIME_VERIFIED` | `en.json` and `ar.json` exist. README still says Arabic is not done |
| Local seed users for 7 roles + second client | `IMPLEMENTED_AND_VERIFIED` | Seed ran. Logins worked |

Lifecycle gates that exist in code, but were not fully walked in this audit:

| Gate | Status |
|------|--------|
| Contract from accepted quotation | `IMPLEMENTED_NOT_RUNTIME_VERIFIED` |
| Project only from `READY_FOR_EXECUTION` | `IMPLEMENTED_NOT_RUNTIME_VERIFIED` |
| Work item complete needs quality PASSED and APPROVED | `IMPLEMENTED_NOT_RUNTIME_VERIFIED` |
| Handover needs completed work and no open failed quality | `IMPLEMENTED_NOT_RUNTIME_VERIFIED` |
| Worker can update only assigned work items | `IMPLEMENTED_NOT_RUNTIME_VERIFIED` |

---

## 3. Partially implemented capabilities

| Area | What exists | What is missing | Status |
|------|-------------|-----------------|--------|
| Identity | Login, 7 static roles, activate/deactivate | Company membership, configurable roles, permissions, password reset, sessions, login history UI | `PARTIAL` |
| CRM | Lead CRUD, status map, convert | Assignment, follow-up history, requested service, property type, budget, duplicate check, full status UI | `PARTIAL` |
| Customers | Name, phone, email, notes | Address, communication history, create-customer UI, customer users provisioning | `PARTIAL` |
| Properties | Customer, name, address, city, unit | Type, area, rooms, measurements, initial condition, media, multi-project history view | `PARTIAL` |
| Site inspection | Schedule, measurements text, notes, complete | `IN_PROGRESS`, cancel with reason, engineer, arrival/departure, room-level checks, photos, version history | `PARTIAL` |
| Design | Draft, review submit, client decision, revision number | Files, 2D/3D packages, immutable approved versions as history rows, internal notes API | `PARTIAL` |
| BOQ / quotation | Lines, backend totals, send, client accept/reject | Categories, cost split, tax, terms, validity expiry job, immutable versions as new records | `PARTIAL` |
| Contracts | Draft from accepted quote, prepare, approve, sign, initial payment | Structured terms, signatures, attachments, hold/cancel/complete, keep `CONTRACT_SIGNED` | `PARTIAL` |
| Projects | Open after payment-ready contract, work items, daily reports | Phases, dates, dependencies, milestones, risks, templates | `PARTIAL` |
| Workforce | Worker profile, trade, salary, project assign | Skills, teams, attendance, overtime, labor payments separate from attendance | `PARTIAL` |
| Procurement | Header-level purchase, approve, pay, receive, stock IN/OUT | Request lines, suppliers UI, PO items, partial receive, returns, substitutions | `PARTIAL` |
| Quality | Pass / fail / rework on a work item | Checklists, photos, defects, corrective tasks, concealment rules, reinspection record | `PARTIAL` |
| Finance | Generic posted transactions and reversals | Separate customer / supplier / worker / expense records, balances, approval, idempotency | `PARTIAL` |
| Change orders | Create, send, client approve/reject | Management approval path, scope lines, effect on contract value and payments | `PARTIAL` |
| Documents | Local upload/download | Object storage, owner checks, signed URLs, retention, hide internal files from clients | `PARTIAL` |
| Notifications | Table + GET inbox | Any writer. Outbox does not create notifications. No email | `PARTIAL` |
| Reporting | Count dashboard | Role dashboards, money KPIs, delay, profit, outstanding | `PARTIAL` |
| Client portal | Read progress, approve design/quote/CO/handover, upload docs | Payment schedule, receipts, warranty, change-request create | `PARTIAL` |
| Audit | Sparse `audit_logs` writes | Read API, full coverage of money and scope changes | `PARTIAL` |
| Outbox | Rows written in some transactions | Real consumer. Worker only logs and marks published | `PARTIAL` |
| i18n | en/ar + RTL | README drift. Some hardcoded English defaults | `PARTIAL` |

---

## 4. Missing capabilities

| Capability | Status |
|------------|--------|
| `Company`, `CompanyMembership`, `CompanySettings`, branding, company roles/permissions, approval policy | `MISSING` |
| `companyId` tenant boundary on business records | `MISSING` |
| PostgreSQL Row-Level Security | `MISSING` |
| Automated tests that one company cannot read another company | `MISSING` |
| Configurable company settings (currency, tax, numbering, templates, units) | `MISSING` |
| Resource-level permission model beyond static roles | `MISSING` |
| Lead fields: requested service, property type, budget, preferred contact, follow-ups, assignee | `MISSING` |
| Structured payment terms and installments | `MISSING` |
| Partial customer payments and receipts | `MISSING` |
| Quotation payment terms vs contract payment obligations as separate records | `MISSING` |
| PurchaseRequest / PurchaseOrder / Delivery / Material / InventoryLocation / MaterialUsage | `MISSING` |
| Supplier master API and comparison | `MISSING` |
| Quality checklist templates per work category | `MISSING` |
| Warranty and maintenance history | `MISSING` |
| Property digital history timeline | `MISSING` |
| In-app notification creation | `MISSING` |
| Email delivery | `MISSING` |
| WhatsApp | `MISSING` |
| Invoice API (`Invoice` table exists, unused) | `MISSING` |
| Swagger/OpenAPI | `MISSING` |
| Frontend tests and e2e tests | `MISSING` |
| Terraform / GCP resources | `MISSING` |
| Production document storage | `MISSING` |
| Pagination, search, and filters on list APIs | `MISSING` |

---

## 5. Incorrect or incomplete business rules

These are confirmed in code. Several were also confirmed at runtime.

### 5.1 Lead site visit can complete with no inspection for that lead

**Status:** `INCORRECT`  
**File:** `apps/api/src/modules/customers/application/customers.service.ts` (`changeLeadStatus`)

If the lead has no `customerId`, the query looks for **any** completed inspection in the database:

```81:93:apps/api/src/modules/customers/application/customers.service.ts
    if (status === 'SITE_VISIT_COMPLETED') {
      const done = await this.prisma.siteInspection.findFirst({
        where: {
          status: 'COMPLETED',
          property: lead.customerId ? { customerId: lead.customerId } : undefined,
        },
      });
```

**Runtime:** a new lead with only a site address moved to `SITE_VISIT_COMPLETED` with HTTP 200, even though that lead had no inspection.

Required rule: a lead may complete a site visit only when **that lead’s** inspection is completed.

### 5.2 Convert always creates a new customer

**Status:** `INCORRECT`  
**File:** `customers.service.ts` (`convertLead`)

Convert always inserts a new `Customer`. It does not match phone or email.

**Runtime:** converting a lead with phone `01000000001` created a second customer. The database now has duplicate phones.

Required rule: prevent accidental duplicate customers. Keep lead history.

### 5.3 Design can skip internal review

**Status:** `INCORRECT`  
**File:** `apps/api/src/modules/design/design.service.ts` (`submitClient`)

`DRAFT` can move to `PENDING_CLIENT_APPROVAL`.

**Runtime:** create design → submit-client succeeded with no `SUBMITTED_FOR_REVIEW`.

Required flow: internal review, then client approval of an exact version.

### 5.4 Payment schedule is a free-text string

**Status:** `INCORRECT`  
**Schema:** `Contract.paymentSchedule String?`  
**Runtime:** existing contract value was `"30/70"`.

Required rule: structured installments. Do not store the schedule as unstructured text. Quotation terms and contract obligations must stay separate.

### 5.5 Initial payment does not check amount or remaining balance

**Status:** `INCORRECT`  
**File:** `apps/api/src/modules/contracts/contracts.service.ts` (`recordInitialPayment`)

Any valid money string moves the contract to `READY_FOR_EXECUTION`. There is no required advance amount, no partial-payment record, and no link to installments.

### 5.6 Approved change order does not change contract value

**Status:** `INCORRECT`  
**File:** `contracts.service.ts` (`clientRespondChangeOrder`)

Client approval writes status `APPROVED` and an outbox event. `Contract.totalAmount` stays the same. Payment obligations do not change.

Required rule: only approved change orders change scope, value, and payments. The original contract stays preserved.

### 5.7 Internal change orders can get stuck

**Status:** `INCORRECT`  
**File:** `contracts.service.ts` (`sendChangeOrder`)

If `clientFacing` is false, send sets `PENDING_APPROVAL`. There is no approve API.

### 5.8 Contract sign skips a stored `CONTRACT_SIGNED` state

**Status:** `INCORRECT`  
**File:** `contracts.service.ts` (`sign`)

The transaction writes `CONTRACT_SIGNED`, then immediately writes `AWAITING_INITIAL_PAYMENT`. History cannot show a signed-but-unpaid contract as `CONTRACT_SIGNED`.

### 5.9 Finance posting has no approval and uses a free `kind` string

**Status:** `INCORRECT`  
**File:** `apps/api/src/modules/finance/finance.service.ts` (`post`)

Any finance user can post any `kind` and amount. There is no draft, no second-person approval, and no idempotency key.

This breaks: “No financial transaction without authorization.”

### 5.10 Procurement pay does not post a financial transaction

**Status:** `INCORRECT`  
**File:** `apps/api/src/modules/procurement/procurement.service.ts` (`pay`, `payExpense`)

Pay only sets `paidById` and status `ORDERED`. No ledger row is written. Expense DTO later maps `ORDERED` to `PAID` in JSON only.

### 5.11 Receive always marks the purchase fully received

**Status:** `INCORRECT`  
**File:** `procurement.service.ts` (`receive`)

Schema has `PARTIALLY_RECEIVED`. Receive always sets `RECEIVED`. There are no purchase lines, so quantity vs PO cannot be checked.

### 5.12 Quality failed check does not create a corrective task

**Status:** `INCORRECT`  
**File:** `apps/api/src/modules/quality/quality.service.ts` (`decide`)

Fail/rework updates the work item status. It does not create a corrective task, defect record, or required reinspection record.

The open-failed guard is also weak: create already requires `PENDING_INSPECTION` or `REWORK_REQUIRED`, so the later `openFailed` check almost never fires.

### 5.13 Work-item status update has no from-to map for Management

**Status:** `INCORRECT`  
**File:** `apps/api/src/modules/projects/projects.service.ts` (`updateWorkItemStatus`)

Workers have a move map. Management can set most statuses with no transition check, except `COMPLETED` and `APPROVED`. `BLOCKED` is unused.

### 5.14 Handover can start with no payment or warranty checks

**Status:** `PARTIAL` / incomplete rule  
**File:** `projects.service.ts` (`startHandover`)

Handover checks work items and open quality. It does not check outstanding balance, retention, or documented final condition.

### 5.15 `clientId` means customer id, not company id

**Status:** `INCORRECT` for the target SaaS model  
**Schema:** many tables store `clientId` as the customer UUID. `Property.clientId` is set equal to `customerId`.

This isolates customers from each other. It does **not** isolate companies. There is no `Company` table.

### 5.16 BOQ add/update/delete is not one transaction with total recalc

**Status:** `INCORRECT`  
**File:** `apps/api/src/modules/sales/sales.service.ts`

Item write and `recalc` are separate calls. A crash between them can leave stale totals.

Create quotation also accepts optional `sellTotal` / `internalCost` from the client before lines exist.

### 5.17 VAT is seeded and never applied

**Status:** `INCORRECT`  
**Seed:** `AppConfig.VAT_RATE`  
Quotation and contract totals ignore tax.

### 5.18 Inspection complete can overwrite measurements and notes

**Status:** `INCORRECT` relative to “do not overwrite historical observations”  
**File:** `site-inspections.service.ts` (`update`, `complete`)

A completed inspection can still be patched. There is no version history.

### 5.19 Design revision increments the same row

**Status:** `PARTIAL`  
**File:** `design.service.ts` (`clientDecision`)

`REVISION_REQUESTED` bumps `revision` on the same record. Old summary is overwritten on later edits. Client approval does not store a frozen version snapshot.

### 5.20 Project complete is not a real project state machine

**Status:** `PARTIAL`  
Project status is a free string (`OPEN`, `HANDED_OVER`). Completion is implied by handover, not by quality + payment + acceptance rules as a full project lifecycle.

---

## 6. Database gaps

| Gap | Status | Detail |
|-----|--------|--------|
| No company / tenant tables | `MISSING` | Confirmed: no `companyId` in schema or code |
| `clientId` has index, almost no FK | `INCORRECT` | Only `users.clientId` references `customers`. Properties, contracts, projects, documents, finance rows can store a dangling customer id |
| `daily_reports.clientId` / `authorId` have no FK | `MISSING` | Daily report migration adds project FK only |
| `financial_transactions.clientId` / `contractId` have no FK | `MISSING` | |
| `documents.ownerId` is an unchecked UUID | `MISSING` | |
| `notifications.userId` has no FK | `MISSING` | |
| `change_orders.status` is a free string | `INCORRECT` | Not an enum |
| `projects.status` is a free string | `INCORRECT` | |
| `financial_transactions.kind` is a free string | `INCORRECT` | |
| `paymentSchedule` is text | `INCORRECT` | |
| No installment / payment / receipt tables | `MISSING` | |
| No inspection version / room tables | `MISSING` | |
| No design version snapshot table | `MISSING` | |
| BOQ item has one `unitCost`, not material/labor/other | `PARTIAL` | |
| Purchase has no lines | `MISSING` | |
| `Supplier` table unused by API | `PARTIAL` | |
| `Invoice` table unused | `MISSING` API | |
| `Notification` table unused by writers | `MISSING` | Runtime: 0 notification rows while outbox had 27 published events |
| No unique constraint on customer phone/email | `MISSING` | Runtime duplicates exist |
| No unique constraint: one project per contract | `ENHANCEMENT` | Product rule may allow one active project per contract. Not enforced |
| Money columns use `Decimal(18,4)` | `IMPLEMENTED_AND_VERIFIED` | Keep this |
| Stock quantity check is in service, not a DB check constraint | `ENHANCEMENT` | Service blocked negative stock at runtime |

Migrations present:

1. `20261225132757_init`
2. `20261225141810_daily_reports`
3. `20261225142239_document_storage_key`
4. `20261225224000_handover_notes`

`prisma migrate deploy` reported no pending migrations.

---

## 7. API gaps

| Gap | Status |
|-----|--------|
| No company context on requests | `MISSING` |
| Staff `GET/PATCH` by id often skips ownership checks | `INCORRECT` for future multi-company. Today all staff share one company |
| No `GET` by id for designs, inspections, quality, handover, workers, purchases | `MISSING` |
| No lead assignment, follow-up, reject UI path in API for extra CRM fields | `PARTIAL` |
| Inspection cancel / in-progress | `MISSING` |
| Design file attach / version list | `MISSING` |
| Quotation expire job | `MISSING` |
| Contract hold, cancel, complete | `MISSING` |
| Change order management approve | `MISSING` |
| Payment installment APIs | `MISSING` |
| Supplier CRUD | `MISSING` |
| Invoice CRUD | `MISSING` |
| Notification mark-read / create | `MISSING` |
| Audit log read | `MISSING` |
| AppConfig read/update | `MISSING` |
| Password change | `MISSING` |
| Swagger | `MISSING` |
| List pagination | `MISSING` |

Auth that **does** work:

- Public: login, health
- JWT required elsewhere
- Role lists on controllers
- Client isolation on many customer-owned reads (verified for properties, quotations, contracts)

---

## 8. Frontend gaps

| Gap | Status |
|-----|--------|
| Staff routes are not role-guarded | `PARTIAL` — API still denies writes |
| Lead UI does not expose full status machine, reject, or site-visit schedule | `PARTIAL` |
| No customer create form | `MISSING` |
| No worker create form | `MISSING` |
| Inspection create form shows measurements but POST sends only `propertyId` | `INCORRECT` UI |
| No notification UI | `MISSING` |
| No structured payment schedule UI | `MISSING` |
| Finance post hardcodes `kind: "PROGRESS"` | `PARTIAL` |
| Work-item assign uses a raw user id text field | `PARTIAL` |
| Dashboards are count tiles, no charts | `PARTIAL` |
| No React Hook Form / Zod | `ENHANCEMENT` — current forms are hand-rolled |
| No frontend tests | `MISSING` |
| Login form prefilled with local seed credentials | `ENHANCEMENT` — local only, must not ship |
| Client portal mobile nav wraps 7 items in 4 columns | `ENHANCEMENT` |
| Dead CLIENT action branches in staff pages | `ENHANCEMENT` — Client users never mount staff pages |

Implemented UI that matches current API:

- Staff pages for the lifecycle lists and main write actions
- Client portal for summary, progress, design decision, quotation response, change order response, handover, documents
- Language switcher and RTL

Frontend was **not** runtime-verified in the browser in this audit.

---

## 9. Security risks

| Risk | Severity | Status | Detail |
|------|----------|--------|--------|
| No tenant isolation | High | `MISSING` | One shared dataset. Fine for one company today. Unsafe for SaaS |
| JWT fallback secret | High in shared env | `INCORRECT` | `JWT_SECRET ?? 'local-dev-only-change-me'` |
| Token in `localStorage` | Medium | `ENHANCEMENT` | XSS can steal the session |
| No login rate limit | Medium | `MISSING` | |
| Staff IDOR inside the company | Medium today, High later | `PARTIAL` | Any management user can open any record by UUID. Acceptable only while there is one company and all staff are trusted |
| Document upload trusts `ownerId` / `clientId` | High | `INCORRECT` | Staff can attach a file to any UUID. Client upload forces own `clientId` but still trusts `ownerId` |
| Client document list returns all docs with that `clientId` | High | `INCORRECT` | Internal files tagged with the customer id would be visible |
| Download `Content-Disposition` uses raw file name | Low | `ENHANCEMENT` | |
| CORS single origin | Low | `IMPLEMENTED_NOT_RUNTIME_VERIFIED` | |
| bcrypt cost 10 | Low | `IMPLEMENTED_NOT_RUNTIME_VERIFIED` | Acceptable for local. Review for production |
| Seed password in README | Info | Local only | Must never be used in staging |
| Helm secrets not in git | Good | `IMPLEMENTED_NOT_RUNTIME_VERIFIED` | `DATABASE_URL` and `JWT_SECRET` expected from cluster Secret |
| Super Admin bypasses role lists | Medium | `IMPLEMENTED_AND_VERIFIED` | Admin reached quality decide (404, not 403). Service also allows Super Admin |
| Finance reverse has no client check | Low today | `PARTIAL` | Finance is staff. Still needs company scope later |
| Outbox marks events published with no side effect | Medium | `INCORRECT` | Events look handled. Notifications never appear |

Client isolation that **was verified**:

- Client B cannot read Client A property, quotation, or contract by id
- Client lists are filtered
- Worker cannot list leads

---

## 10. Testing gaps

Current tests (`pnpm test:api`): **3 suites, 4 tests, all passed**.

| Test | What it checks |
|------|----------------|
| `roles.guard.spec.ts` | Super Admin pass, finance denied for management route |
| `roles.spec.ts` | 7 product roles exist |
| `money.spec.ts` | Decimal add `10.1000 + 0.2000 = 10.3000` |

| Missing test | Status |
|--------------|--------|
| HTTP e2e with Supertest | `MISSING` — packages exist, unused |
| DB integration tests | `MISSING` — CI starts Postgres, tests do not use it |
| Client A vs Client B isolation | `MISSING` — README claims this, no test |
| Company A vs Company B isolation | `MISSING` |
| Lead / design / contract / payment gates | `MISSING` |
| BOQ backend totals | `MISSING` |
| Finance reverse and edit deny | `MISSING` |
| Procurement segregation | `MISSING` |
| Stock non-negative | `MISSING` |
| Document authz | `MISSING` |
| Frontend unit / e2e | `MISSING` |
| CI migrate deploy | `MISSING` |

This audit ran live API checks by hand. Those checks are **not** in CI.

---

## 11. Deployment gaps

| Item | Status | Detail |
|------|--------|--------|
| Local Compose | `PARTIAL` | Postgres only. API and web run on the host |
| API Dockerfile | `IMPLEMENTED_NOT_RUNTIME_VERIFIED` | Builds. Upload dir is ephemeral unless a volume is added |
| Web Dockerfile | `IMPLEMENTED_NOT_RUNTIME_VERIFIED` | nginx. Default API upstream is a Kubernetes name |
| CI typecheck / test / build / image / helm template | `IMPLEMENTED_NOT_RUNTIME_VERIFIED` | Workflow exists. This audit did not run GitHub Actions |
| CI lint | `MISSING` | Step prints that lint is not configured |
| Deploy workflow | `MISSING` in practice | `if: false` |
| `helm/deploy.sh` | `MISSING` in practice | Refuses to deploy |
| Terraform | `MISSING` | No `.tf` files |
| GCS / PVC for uploads | `MISSING` | Helm `pvc.create: false` |
| Migration Job | `MISSING` | |
| Ingress / TLS | `MISSING` | Disabled, placeholder hosts |
| Artifact Registry push | `MISSING` | |
| Outbox worker as its own process | `ENHANCEMENT` | Today it runs inside the API process and only logs |
| README vs repo | `INCORRECT` docs | README says Arabic UI is not done. Arabic files exist. `CI_CD.md` says no GitHub remote. Remote exists |

GCP, GKE, Cloud SQL, Secret Manager, and Workload Identity are documentation only.

---

## 12. Recommended implementation order

Do this in order. Do not start SaaS billing or microservices. Do add the tenant boundary before more business tables grow.

### Phase 0 — Safety fixes on current rules

1. Fix lead `SITE_VISIT_COMPLETED` so it needs **this lead’s** completed inspection.
2. Stop duplicate customer create on convert. Match phone/email. Keep lead history.
3. Block design client submit until internal review.
4. Stop inspection history overwrite. Add cancel with reason.
5. Put BOQ write + total recalc in one transaction. Ignore client-sent totals.
6. Keep `CONTRACT_SIGNED` as a stored state.
7. Add missing FKs for `clientId` where the value is a customer id.

### Phase 1 — Company tenant boundary

1. Add `Company`, membership, settings, branding.
2. Add `companyId` to tenant-owned tables. Backfill Dawood Construct as company 1.
3. Resolve company from the logged-in membership. Never trust frontend `companyId`.
4. Scope every tenant query.
5. Add automated isolation tests.
6. Evaluate PostgreSQL RLS as a second lock.

### Phase 2 — Money correctness

1. Structured quotation payment terms.
2. Structured contract installments, partial payments, receipts.
3. Change orders update obligations only after approval. Keep original contract.
4. Split finance records: customer receipt, supplier payment, worker payment, expense.
5. Posted rows stay immutable. Corrections use reversal.
6. Approval segregation for money.
7. Backend totals, tax, outstanding balance.

### Phase 3 — Delivery control

1. Work-item state machine for all roles.
2. Quality checklists, defects, corrective tasks, reinspection.
3. Block concealment work until electrical/plumbing inspection is recorded.
4. Handover needs acceptance **and** payment conditions.
5. Warranty / maintenance records.

### Phase 4 — Procurement and stock

1. Purchase request → approval → PO lines → delivery → inspect → stock.
2. Partial receive. No receive above approved qty without amendment.
3. Material usage and substitution approval.
4. Post finance only from approved receipts/payments. Do not double-count usage and purchase.

### Phase 5 — Documents, notifications, dashboards

1. Object storage in shared environments. Local disk stays for development.
2. Access checks on every file. Clients never see internal docs.
3. Outbox consumer writes in-app notifications. Email later.
4. Role dashboards with real money and delay numbers.

### Phase 6 — Product hardening

1. Configurable roles/permissions per company.
2. Pagination and search.
3. API + isolation + money tests in CI. Run migrations in CI.
4. Helm storage, migrate job, secrets, then staging deploy.
5. Terraform only when cloud deploy is approved.

---

## Runtime notes from this audit

Local records created while checking rules (safe to keep or clean later):

- Lead `Audit Lead` moved incorrectly to `SITE_VISIT_COMPLETED`
- Duplicate customer from convert of phone `01000000001`
- Property `Audit Property` and a design left in `PENDING_CLIENT_APPROVAL`
- Finance post `10.1000` and its reversal
- One purchase approved by Management
- One stock item used for the negative-stock check

Outbox at the end of the audit: events published, **0** unpublished, **0** notifications.

---

## What must not be removed

Keep these. They already support the product direction:

- 7 roles and deny-by-default API
- Client portal and customer isolation
- Lifecycle gates that already work (design after inspection, quote after design approval, contract after accepted quote, project after ready contract, quality before complete, handover after acceptance)
- Decimal money
- Posted finance immutability and reversal
- Local document upload
- Arabic/English UI
- Helm and CI skeletons

Fix them in place. Do not replace the app with a new codebase.
