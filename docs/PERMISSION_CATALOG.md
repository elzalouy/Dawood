# Permission catalog

This is the single catalog for backend and frontend.
The live source is `packages/contracts/src/permissions.ts`.
Do not keep a second list in `permission-map.ts` or `RolesPage`.

Format: `module.action`

A permission is a business action.
`finance.write` is too coarse.
Use `finance.create`, `finance.approve`, and `finance.pay` instead.

Sensitive permissions are marked **S**.
Lookup permissions return a short DTO, not the full module record.

---

## 1. How to add a permission

1. Add the code to the shared catalog in `packages/contracts`.
2. Put a description, module, and sensitive flag next to it.
3. Protect the API handler with `@RequirePermissions("code")`.
4. If a page or button needs it, declare the same code in the frontend registry.
5. Do not invent a frontend-only permission.

---

## 2. Platform permissions

These are not company grants.
Only a Platform Super Admin may hold them.

| Code                        | Description                  | Sensitive |
| --------------------------- | ---------------------------- | --------- |
| `platform.companies.read`   | List companies               |           |
| `platform.companies.create` | Create a company             | S         |
| `platform.companies.update` | Activate or update a company | S         |
| `platform.admins.manage`    | Assign platform admins       | S         |

Company data access for support must be explicit and audited.
Platform Super Admin must not get a silent bypass of company permissions.

---

## 3. Company administration

| Code                       | Description                  | Sensitive |
| -------------------------- | ---------------------------- | --------- |
| `users.read`               | List company users           |           |
| `users.create`             | Create a company user        | S         |
| `users.update`             | Update a company user        | S         |
| `users.deactivate`         | Deactivate a company user    | S         |
| `roles.read`               | List company roles           |           |
| `roles.create`             | Create a custom role         | S         |
| `roles.update`             | Rename a role                | S         |
| `roles.delete`             | Delete an unused custom role | S         |
| `roles.assign_permissions` | Change grants on a role      | S         |
| `memberships.assign_roles` | Assign roles to a user       | S         |
| `settings.read`            | Read company settings        |           |
| `settings.update`          | Update company settings      | S         |

Company Admin is a company role that holds these permissions.
It is not a platform role.

---

## 4. Dashboard

| Code                                 | Description                                                    | Sensitive |
| ------------------------------------ | -------------------------------------------------------------- | --------- |
| `dashboard.read`                     | Open the dashboard                                             |           |
| `dashboard.project_metrics.read`     | Project, work-item, and delay counts                           |           |
| `dashboard.financial_metrics.read`   | Outstanding, collected, payments, expenses, transaction counts | S         |
| `dashboard.workforce_metrics.read`   | Workforce counts                                               |           |
| `dashboard.quality_metrics.read`     | Quality and inspection counts                                  |           |
| `dashboard.procurement_metrics.read` | Purchase counts                                                |           |
| `dashboard.sales_metrics.read`       | Lead, quotation, and contract counts                           |           |
| `dashboard.user_metrics.read`        | User counts                                                    | S         |

If `dashboard.financial_metrics.read` is missing, the API must omit `money` and finance counts.
The frontend must not receive those fields.

`reports.read` is retired after migration.
Map current `reports.read` to `dashboard.read` plus the metric permissions the role already sees today, except financial metrics for roles that lack `finance.read`.

---

## 5. Sales and customers

| Code                   | Description                                    | Sensitive |
| ---------------------- | ---------------------------------------------- | --------- |
| `leads.read`           | List leads                                     |           |
| `leads.create`         | Create a lead                                  |           |
| `leads.update`         | Update a lead                                  |           |
| `leads.change_status`  | Change lead status                             |           |
| `leads.convert`        | Convert a lead                                 |           |
| `customers.read`       | List customers                                 |           |
| `customers.update`     | Update a customer                              |           |
| `customers.lookup`     | Short customer list for forms                  |           |
| `properties.read`      | List properties                                |           |
| `properties.create`    | Create a property                              |           |
| `properties.update`    | Update a property                              |           |
| `properties.lookup`    | Short property list (`id`, `name`, `clientId`) |           |
| `inspections.read`     | List inspections                               |           |
| `inspections.create`   | Create an inspection                           |           |
| `inspections.update`   | Update an inspection                           |           |
| `inspections.complete` | Complete an inspection                         |           |
| `inspections.cancel`   | Cancel an inspection                           |           |

---

## 6. Design and quotations

| Code                            | Description               | Sensitive |
| ------------------------------- | ------------------------- | --------- |
| `designs.read`                  | List designs              |           |
| `designs.create`                | Create a design           |           |
| `designs.update`                | Update a design           |           |
| `designs.submit_review`         | Submit internal review    |           |
| `designs.submit_client`         | Submit to client          |           |
| `designs.client_decide`         | Client design decision    |           |
| `quotations.read`               | List quotations           |           |
| `quotations.create`             | Create a quotation        |           |
| `quotations.update`             | Update a quotation        |           |
| `quotations.send`               | Send a quotation          |           |
| `quotations.client_respond`     | Client quotation response |           |
| `quotations.internal_cost.read` | See internal cost         | S         |

---

## 7. Contracts and change orders

| Code                           | Description                  | Sensitive |
| ------------------------------ | ---------------------------- | --------- |
| `contracts.read`               | List contracts               |           |
| `contracts.create`             | Create a contract            |           |
| `contracts.update`             | Update a contract            |           |
| `contracts.prepare`            | Prepare a contract           |           |
| `contracts.submit`             | Submit a contract            |           |
| `contracts.approve`            | Approve a contract           | S         |
| `contracts.sign`               | Sign a contract              | S         |
| `contracts.record_payment`     | Record a customer payment    | S         |
| `contracts.approve_payment`    | Approve a customer payment   | S         |
| `change_orders.read`           | List change orders           |           |
| `change_orders.create`         | Create a change order        |           |
| `change_orders.update`         | Update a change order        |           |
| `change_orders.send`           | Send a change order          |           |
| `change_orders.approve`        | Approve a change order       | S         |
| `change_orders.client_respond` | Client change-order response |           |

---

## 8. Projects and work

| Code                        | Description                                 | Sensitive |
| --------------------------- | ------------------------------------------- | --------- |
| `projects.read`             | List projects                               |           |
| `projects.create`           | Create a project                            |           |
| `projects.update`           | Update a project                            |           |
| `projects.lookup`           | Short project list (`id`, `name`, `status`) |           |
| `work_items.read`           | List work items                             |           |
| `work_items.create`         | Create a work item                          |           |
| `work_items.update`         | Update a work item                          |           |
| `work_items.assign`         | Assign a work item                          |           |
| `work_items.change_status`  | Change work-item status                     |           |
| `work_items.lookup`         | Short work-item list for quality forms      |           |
| `defects.read`              | List defects                                |           |
| `corrective_tasks.read`     | List corrective tasks                       |           |
| `corrective_tasks.complete` | Complete a corrective task                  |           |
| `daily_reports.read`        | List daily reports                          |           |
| `daily_reports.create`      | Create a daily report                       |           |
| `daily_reports.update`      | Update a daily report                       |           |
| `daily_reports.lookup`      | Short daily-report list if a form needs it  |           |

---

## 9. Workforce

| Code                    | Description                                   | Sensitive |
| ----------------------- | --------------------------------------------- | --------- |
| `workforce.read`        | List workforce                                |           |
| `workforce.create`      | Create a worker                               |           |
| `workforce.update`      | Update a worker                               |           |
| `workforce.assign`      | Assign a worker                               |           |
| `workforce.lookup`      | Short worker list (`id`, `fullName`, `trade`) |           |
| `workforce.salary.read` | See salary                                    | S         |

---

## 10. Procurement

| Code                            | Description           | Sensitive |
| ------------------------------- | --------------------- | --------- |
| `procurement.read`              | List purchases        |           |
| `procurement.create`            | Create a purchase     |           |
| `procurement.update`            | Update a purchase     |           |
| `procurement.submit`            | Submit a purchase     |           |
| `procurement.approve`           | Approve a purchase    | S         |
| `procurement.pay`               | Pay a purchase        | S         |
| `procurement.receive`           | Receive a purchase    |           |
| `procurement.amend`             | Create an amendment   |           |
| `procurement.approve_amendment` | Approve an amendment  | S         |
| `receipts.read`                 | List receipts         |           |
| `receipts.inspect`              | Inspect a receipt     |           |
| `expenses.read`                 | List expenses         |           |
| `expenses.create`               | Create an expense     |           |
| `expenses.update`               | Update an expense     |           |
| `expenses.submit`               | Submit an expense     |           |
| `expenses.approve`              | Approve an expense    | S         |
| `expenses.pay`                  | Pay an expense        | S         |
| `stock.read`                    | List stock            |           |
| `stock.create`                  | Create a stock item   |           |
| `stock.update`                  | Update a stock item   |           |
| `stock.move`                    | Move stock            |           |
| `material_usage.read`           | List material usage   |           |
| `material_usage.create`         | Record material usage |           |
| `substitutions.read`            | List substitutions    |           |
| `substitutions.create`          | Create a substitution |           |
| `substitutions.decide`          | Decide a substitution | S         |
| `suppliers.lookup`              | Short supplier list   |           |

---

## 11. Quality

| Code                       | Description            | Sensitive |
| -------------------------- | ---------------------- | --------- |
| `quality.read`             | List quality checks    |           |
| `quality.create`           | Create a quality check |           |
| `quality.update`           | Update a quality check |           |
| `quality.checklist_update` | Save a checklist       |           |
| `quality.approve`          | Pass a quality check   | S         |
| `quality.rework`           | Fail or require rework | S         |

---

## 12. Finance

| Code              | Description                                       | Sensitive |
| ----------------- | ------------------------------------------------- | --------- |
| `finance.read`    | List transactions                                 | S         |
| `finance.create`  | Create a draft transaction                        | S         |
| `finance.update`  | Update a draft transaction                        | S         |
| `finance.submit`  | Submit a transaction                              | S         |
| `finance.approve` | Approve a transaction                             | S         |
| `finance.reject`  | Reject a transaction                              | S         |
| `finance.pay`     | Mark or record payment where the product uses pay | S         |
| `finance.reverse` | Reverse a posted transaction                      | S         |

Current `finance.write` maps to the actions the role can already run.
It must not become every finance action.

There is no reject endpoint today.
`finance.reject` is reserved.
Do not grant it during migration.

---

## 13. Handover and documents

| Code                     | Description                   | Sensitive |
| ------------------------ | ----------------------------- | --------- |
| `handover.read`          | List handovers                |           |
| `handover.create`        | Start handover                |           |
| `handover.update`        | Update handover               |           |
| `handover.internal_pass` | Internal pass                 |           |
| `handover.client_decide` | Client handover decision      |           |
| `handover.complete`      | Complete handover             | S         |
| `warranties.read`        | List warranties               |           |
| `maintenance.create`     | Create maintenance            |           |
| `maintenance.complete`   | Complete maintenance          |           |
| `documents.read`         | List and download documents   |           |
| `documents.create`       | Upload a document             |           |
| `documents.update`       | Update document metadata      |           |
| `notifications.read`     | Read own notifications        |           |
| `portal.read`            | Use the client portal summary |           |

---

## 14. Lookup rules

| Lookup              | Who needs it today                    | Returned fields              |
| ------------------- | ------------------------------------- | ---------------------------- |
| `properties.lookup` | Quality, Finance, Design forms        | id, name, client name        |
| `projects.lookup`   | Quality handover, Finance procurement | id, name, status             |
| `work_items.lookup` | Quality forms                         | id, title, status, projectId |
| `workforce.lookup`  | Finance or assignment forms           | id, fullName, trade          |
| `suppliers.lookup`  | Procurement forms                     | id, name                     |
| `customers.lookup`  | Management forms                      | id, fullName                 |

A lookup permission does not open the module page.
A module `read` permission includes lookup for that module.

---

## 15. Client permissions

Client users keep a reduced catalog:

- portal, properties, inspections, designs, quotations, contracts, change orders
- projects, work items, daily reports, quality (customer-visible only)
- finance read of own posted payments
- handover, warranties, documents, notifications, dashboard

Client write actions stay client decisions only:

- `designs.client_decide`
- `quotations.client_respond`
- `change_orders.client_respond`
- `handover.client_decide`

Resource checks still require `clientId` match.

---

## 16. Entitlements are not permissions

Subscription features such as `feature.documents` or `feature.quality` live in a separate entitlement list.
A user needs membership, permission, entitlement, and resource access.
This task prepares the check order.
It does not add billing.
