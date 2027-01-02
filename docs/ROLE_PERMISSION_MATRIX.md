# Role permission matrix

This matrix maps the 7 system roles to starter-template permissions.
Phases 1–3 seeded these grants.
Companies can change grants later, except Super Admin stays locked.

Rule: grant a new permission only if the role can already run that action today
through `@Roles` and the current default grant.

Do not grant reserved actions that have no endpoint yet (`finance.reject`).

Legend: Yes = grant on migrate. Blank = do not grant.

Current roles:

| Code                         | Template name after migrate                                       |
| ---------------------------- | ----------------------------------------------------------------- |
| SUPER_ADMIN                  | Company Admin starter for the current company, plus platform flag |
| MANAGEMENT                   | Management                                                        |
| INTERIOR_DESIGN_ENGINEER     | Interior Design Engineer                                          |
| QUALITY_PROCUREMENT_ENGINEER | Quality & Procurement (keep combined)                             |
| EXECUTION_TEAM_WORKER        | Worker                                                            |
| FINANCE_ACCOUNTANT           | Finance Accountant                                                |
| CLIENT                       | Client                                                            |

Optional later templates, **not created by migration**:

- Project Manager
- Quality Engineer
- Procurement Officer
- Site Supervisor

Companies can create those after Phase 1.

---

## 1. Dashboard

| Permission                         | SA/Company Admin | MG  | DE  | QP  | WK  | FN  | CL  |
| ---------------------------------- | ---------------- | --- | --- | --- | --- | --- | --- |
| dashboard.read                     | Yes              | Yes | Yes | Yes | Yes | Yes | Yes |
| dashboard.project_metrics.read     | Yes              | Yes |     | Yes | Yes | Yes | Yes |
| dashboard.financial_metrics.read   | Yes              | Yes |     |     |     | Yes | Yes |
| dashboard.workforce_metrics.read   | Yes              | Yes |     |     |     | Yes |     |
| dashboard.quality_metrics.read     | Yes              | Yes |     | Yes |     |     | Yes |
| dashboard.procurement_metrics.read | Yes              | Yes |     | Yes |     | Yes |     |
| dashboard.sales_metrics.read       | Yes              | Yes |     |     |     | Yes | Yes |
| dashboard.user_metrics.read        | Yes              | Yes |     |     |     |     |     |

Design keeps design counts through quality/sales style metrics already shown today:
`dashboard.read` plus inspection and design counts.
Design does **not** get financial metrics.

Management currently sees a users count. Keep `dashboard.user_metrics.read` for Management.
Do not give Management `users.read` until Company Admin work is approved as a product change.
The users card should stop linking to `/users` unless `users.read` is granted.

Client financial metrics are the client's own totals. Keep them.

---

## 2. Company administration

| Permission               | SA/Company Admin | MG  | DE  | QP  | WK  | FN  | CL  |
| ------------------------ | ---------------- | --- | --- | --- | --- | --- | --- |
| users.read               | Yes              |     |     |     |     |     |     |
| users.create             | Yes              |     |     |     |     |     |     |
| users.update             | Yes              |     |     |     |     |     |     |
| users.deactivate         | Yes              |     |     |     |     |     |     |
| roles.read               | Yes              | Yes |     |     |     |     |     |
| roles.update             | Yes              | Yes |     |     |     |     |     |
| roles.assign_permissions | Yes              | Yes |     |     |     |     |     |
| roles.create             | Yes              |     |     |     |     |     |     |
| memberships.assign_roles | Yes              |     |     |     |     |     |     |

`roles.create` is a new action.
Do not give it to Management during migration.
Company Admin receives it because custom roles are a Company Admin job.
Current Super Admin already manages the company.

---

## 3. Sales, design, contracts

| Permission                                                    | SA  | MG  | DE  | QP  | WK  | FN  | CL  |
| ------------------------------------------------------------- | --- | --- | --- | --- | --- | --- | --- |
| leads.read / create / update / change_status / convert        | Yes | Yes |     |     |     |     |     |
| customers.read                                                | Yes | Yes |     |     |     | Yes | Yes |
| customers.update                                              | Yes | Yes |     |     |     |     |     |
| properties.read                                               | Yes | Yes | Yes |     |     |     | Yes |
| properties.lookup                                             | Yes | Yes | Yes | Yes |     | Yes |     |
| properties.create / update                                    | Yes | Yes |     |     |     |     |     |
| inspections.read                                              | Yes | Yes | Yes | Yes |     |     | Yes |
| inspections.create / update / complete / cancel               | Yes | Yes | Yes | Yes |     |     |     |
| designs.read                                                  | Yes | Yes | Yes |     |     |     | Yes |
| designs.create                                                | Yes |     | Yes |     |     |     |     |
| designs.update / submit_review / submit_client                | Yes | Yes | Yes |     |     |     |     |
| designs.client_decide                                         |     |     |     |     |     |     | Yes |
| quotations.read                                               | Yes | Yes |     |     |     | Yes | Yes |
| quotations.create / update / send                             | Yes | Yes |     |     |     |     |     |
| quotations.client_respond                                     |     |     |     |     |     |     | Yes |
| quotations.internal_cost.read                                 | Yes | Yes |     |     |     | Yes |     |
| contracts.read                                                | Yes | Yes |     |     |     | Yes | Yes |
| contracts.create / update / prepare / submit / approve / sign | Yes | Yes |     |     |     |     |     |
| contracts.record_payment                                      | Yes |     |     |     |     | Yes |     |
| contracts.approve_payment                                     | Yes | Yes |     |     |     |     |     |
| change_orders.read                                            | Yes | Yes |     |     |     | Yes | Yes |
| change_orders.create / update / send / approve                | Yes | Yes |     |     |     |     |     |
| change_orders.client_respond                                  |     |     |     |     |     |     | Yes |

Quality and Finance lose `properties.read` and gain `properties.lookup`.
That is not a new privilege. It is a narrower form of current access.

---

## 4. Projects, workforce, quality, handover

| Permission                                                    | SA  | MG  | DE  | QP  | WK  | FN  | CL  |
| ------------------------------------------------------------- | --- | --- | --- | --- | --- | --- | --- |
| projects.read                                                 | Yes | Yes |     |     | Yes |     | Yes |
| projects.lookup                                               | Yes | Yes |     | Yes | Yes | Yes |     |
| projects.create / update                                      | Yes | Yes |     |     |     |     |     |
| work_items.read                                               | Yes | Yes |     |     | Yes |     | Yes |
| work_items.lookup                                             | Yes | Yes |     | Yes | Yes |     |     |
| work_items.create / update / assign                           | Yes | Yes |     |     |     |     |     |
| work_items.change_status                                      | Yes | Yes |     |     | Yes |     |     |
| defects.read / corrective_tasks.read                          | Yes | Yes |     | Yes | Yes |     | Yes |
| corrective_tasks.complete                                     | Yes | Yes |     |     | Yes |     |     |
| daily_reports.read                                            | Yes | Yes |     |     | Yes |     | Yes |
| daily_reports.create / update                                 | Yes | Yes |     |     | Yes |     |     |
| workforce.read                                                | Yes | Yes |     |     |     | Yes |     |
| workforce.lookup                                              | Yes | Yes |     |     |     | Yes |     |
| workforce.salary.read                                         | Yes | Yes |     |     |     | Yes |     |
| workforce.create / update / assign                            | Yes | Yes |     |     |     |     |     |
| quality.read                                                  | Yes | Yes |     | Yes |     |     | Yes |
| quality.create / update / checklist_update / approve / rework | Yes |     |     | Yes |     |     |     |
| handover.read                                                 | Yes | Yes |     | Yes |     |     | Yes |
| handover.create / complete                                    | Yes | Yes |     |     |     |     |     |
| handover.update / internal_pass                               | Yes | Yes |     | Yes |     |     |     |
| handover.client_decide                                        |     |     |     |     |     |     | Yes |
| warranties.read                                               | Yes | Yes |     | Yes |     |     | Yes |
| maintenance.create / complete                                 | Yes | Yes |     | Yes |     |     |     |

Worker does **not** receive `workforce.read` or `workforce.lookup` on migrate.
Today Worker can call `GET /workforce`, but Worker pages do not use it.
Removing unused access is allowed if it does not break a workflow.
If a later check finds a Worker workflow that needs names, grant `workforce.lookup` only.

QP keeps `daily_reports.read` as a kept privilege.
The Quality menu still stays without a Daily reports page.

---

## 5. Procurement and finance

| Permission                                                                                                 | SA  | MG  | DE  | QP  | WK  | FN  | CL  |
| ---------------------------------------------------------------------------------------------------------- | --- | --- | --- | --- | --- | --- | --- |
| procurement.read / receipts.read / expenses.read / stock.read / material_usage.read / substitutions.read   | Yes | Yes |     | Yes |     | Yes |     |
| procurement.create / update / submit / receive / amend                                                     | Yes |     |     | Yes |     |     |     |
| procurement.approve / approve_amendment                                                                    | Yes | Yes |     |     |     | Yes |     |
| procurement.pay                                                                                            | Yes |     |     |     |     | Yes |     |
| receipts.inspect / stock.create / stock.update / stock.move / material_usage.create / substitutions.create | Yes |     |     | Yes |     |     |     |
| expenses.create / update / submit                                                                          | Yes |     |     | Yes |     | Yes |     |
| expenses.approve                                                                                           | Yes | Yes |     |     |     | Yes |     |
| expenses.pay                                                                                               | Yes |     |     |     |     | Yes |     |
| substitutions.decide                                                                                       | Yes | Yes |     |     |     |     |     |
| finance.read                                                                                               | Yes | Yes |     |     |     | Yes | Yes |
| finance.create / submit / reverse                                                                          | Yes |     |     |     |     | Yes |     |
| finance.approve                                                                                            | Yes | Yes |     |     |     |     |     |
| finance.update                                                                                             |     |     |     |     |     |     |     |
| finance.reject                                                                                             |     |     |     |     |     |     |     |
| finance.pay                                                                                                |     |     |     |     |     |     |     |

`finance.update` is not granted on migrate because posted edit is already rejected, and there is no draft-edit workflow in the UI today.
`finance.pay` is not a current finance-transaction action. Purchase pay uses `procurement.pay`.

---

## 6. Documents, notifications, portal

| Permission         | SA  | MG  | DE  | QP  | WK  | FN  | CL  |
| ------------------ | --- | --- | --- | --- | --- | --- | --- |
| documents.read     | Yes | Yes | Yes | Yes |     | Yes | Yes |
| documents.create   | Yes | Yes | Yes | Yes |     | Yes | Yes |
| documents.update   | Yes | Yes | Yes | Yes |     | Yes |     |
| notifications.read | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| portal.read        | Yes |     |     |     |     |     | Yes |
| settings.read      | Yes | Yes |     |     |     |     |     |

Worker stays without documents.

---

## 7. Menu after frontend migration

A page is shown when the user has the page `read` permission.
Lookup permissions do not show the page.

Two menu exceptions:

- Daily reports nav needs `daily_reports.read` **and** `daily_reports.create`.
  Quality keeps `daily_reports.read` and has no Daily reports menu.
- Workforce nav needs `workforce.read` **and** `workforce.update`.
  Finance keeps `workforce.read` and has no Workforce menu.

| Page          | Permission         | MG  | DE  | QP  | WK  | FN  | CL portal  |
| ------------- | ------------------ | --- | --- | --- | --- | --- | ---------- |
| Dashboard     | dashboard.read     | Yes | Yes | Yes | Yes | Yes | Home       |
| Quality       | quality.read       | Yes |     | Yes |     |     | Progress   |
| Finance       | finance.read       | Yes |     |     |     | Yes | Payments   |
| Properties    | properties.read    | Yes | Yes |     |     |     | Properties |
| Projects      | projects.read      | Yes |     |     | Yes |     | Progress   |
| Work items    | work_items.read    | Yes |     |     | Yes |     | Progress   |
| Daily reports | daily_reports.read | Yes |     |     | Yes |     | Progress   |
| Workforce     | workforce.read     | Yes |     |     |     |     |            |

This adds Quality and Finance to the Management menu because Management already has those reads.
That is a navigation fix, not a new API privilege.

Super Admin holds `portal.read` because that role receives the full company catalog.
The web app still opens the staff shell when the user has an internal staff permission.
