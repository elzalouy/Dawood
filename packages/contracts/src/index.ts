export const ROLES = [
  "SUPER_ADMIN",
  "MANAGEMENT",
  "INTERIOR_DESIGN_ENGINEER",
  "QUALITY_PROCUREMENT_ENGINEER",
  "EXECUTION_TEAM_WORKER",
  "FINANCE_ACCOUNTANT",
  "CLIENT",
] as const;

export type Role = (typeof ROLES)[number];

export {
  CATALOG_PERMISSION_CODES,
  DEFAULT_GRANULAR_PERMISSIONS,
  PERMISSION_CATALOG,
  PLATFORM_PERMISSIONS,
  expandRoleGrants,
  isCatalogPermission,
  isLegacyPermission,
  permissionMeta,
} from "./permissions";
export type { PermissionMeta } from "./permissions";

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  MANAGEMENT: "Management",
  INTERIOR_DESIGN_ENGINEER: "Interior Design Engineer",
  QUALITY_PROCUREMENT_ENGINEER: "Quality & Procurement Engineer",
  EXECUTION_TEAM_WORKER: "Execution Team / Worker",
  FINANCE_ACCOUNTANT: "Finance / Accountant",
  CLIENT: "Client",
};

export const LEAD_STATUSES = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "SITE_VISIT_SCHEDULED",
  "SITE_VISIT_COMPLETED",
  "QUOTATION_IN_PROGRESS",
  "CONVERTED",
  "REJECTED",
  "CANCELLED",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const DESIGN_STATUSES = [
  "DRAFT",
  "SUBMITTED_FOR_REVIEW",
  "PENDING_CLIENT_APPROVAL",
  "APPROVED",
  "REJECTED",
  "REVISION_REQUESTED",
] as const;

export type DesignStatus = (typeof DESIGN_STATUSES)[number];

export const CONTRACT_STATUSES = [
  "DRAFT",
  "PENDING_APPROVAL",
  "APPROVED",
  "CONTRACT_SIGNED",
  "AWAITING_INITIAL_PAYMENT",
  "READY_FOR_EXECUTION",
  "IN_PROGRESS",
  "ON_HOLD",
  "COMPLETED",
  "HANDED_OVER",
  "CANCELLED",
] as const;

export type ContractStatus = (typeof CONTRACT_STATUSES)[number];

export const WORK_ITEM_STATUSES = [
  "NOT_STARTED",
  "READY",
  "IN_PROGRESS",
  "PENDING_INSPECTION",
  "REJECTED",
  "REWORK_REQUIRED",
  "APPROVED",
  "COMPLETED",
  "BLOCKED",
] as const;

export const PROCUREMENT_STATUSES = [
  "DRAFT",
  "PENDING_APPROVAL",
  "APPROVED",
  "ORDERED",
  "PARTIALLY_RECEIVED",
  "RECEIVED",
  "REJECTED",
  "CANCELLED",
] as const;

export const QUALITY_STATUSES = [
  "PENDING",
  "PASSED",
  "FAILED",
  "REQUIRES_REWORK",
] as const;

export const HANDOVER_STATUSES = [
  "PENDING_INTERNAL_REVIEW",
  "PENDING_CLIENT_ACCEPTANCE",
  "ACCEPTED",
  "REJECTED",
  "HANDED_OVER",
] as const;

export type MoneyDto = {
  amount: string;
  currency: string;
};

export type AuthMembershipDto = {
  companyId: string;
  companyName: string;
  role: Role;
};

export type AuthUserDto = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  clientId: string | null;
  companyId: string;
  isPlatformAdmin?: boolean;
  permissions?: string[];
  memberships?: AuthMembershipDto[];
};

export type LoginResponseDto = {
  accessToken: string;
  user: AuthUserDto;
};

export type ApiErrorDto = {
  code: string;
  message: string;
};

export const PERMISSIONS = [
  "leads.read",
  "leads.write",
  "customers.read",
  "customers.write",
  "properties.read",
  "properties.write",
  "inspections.read",
  "inspections.write",
  "designs.read",
  "designs.write",
  "quotations.read",
  "quotations.write",
  "contracts.read",
  "contracts.write",
  "change_orders.read",
  "change_orders.write",
  "projects.read",
  "projects.write",
  "work_items.read",
  "work_items.write",
  "daily_reports.read",
  "daily_reports.write",
  "workforce.read",
  "workforce.write",
  "procurement.read",
  "procurement.write",
  "quality.read",
  "quality.write",
  "finance.read",
  "finance.write",
  "handover.read",
  "handover.write",
  "documents.read",
  "documents.write",
  "notifications.read",
  "reports.read",
  "users.manage",
  "roles.manage",
  "portal.read",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const DEFAULT_ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  SUPER_ADMIN: [...PERMISSIONS],
  MANAGEMENT: [
    "leads.read",
    "leads.write",
    "customers.read",
    "customers.write",
    "properties.read",
    "properties.write",
    "inspections.read",
    "inspections.write",
    "designs.read",
    "designs.write",
    "quotations.read",
    "quotations.write",
    "contracts.read",
    "contracts.write",
    "change_orders.read",
    "change_orders.write",
    "projects.read",
    "projects.write",
    "work_items.read",
    "work_items.write",
    "daily_reports.read",
    "daily_reports.write",
    "workforce.read",
    "workforce.write",
    "procurement.read",
    "procurement.write",
    "quality.read",
    "finance.read",
    "finance.write",
    "handover.read",
    "handover.write",
    "documents.read",
    "documents.write",
    "notifications.read",
    "reports.read",
    "roles.manage",
  ],
  INTERIOR_DESIGN_ENGINEER: [
    "properties.read",
    "inspections.read",
    "inspections.write",
    "designs.read",
    "designs.write",
    "documents.read",
    "documents.write",
    "notifications.read",
    "reports.read",
  ],
  QUALITY_PROCUREMENT_ENGINEER: [
    "inspections.read",
    "inspections.write",
    "daily_reports.read",
    "procurement.read",
    "procurement.write",
    "quality.read",
    "quality.write",
    "handover.read",
    "handover.write",
    "documents.read",
    "documents.write",
    "notifications.read",
    "reports.read",
  ],
  EXECUTION_TEAM_WORKER: [
    "projects.read",
    "work_items.read",
    "work_items.write",
    "daily_reports.read",
    "daily_reports.write",
    "notifications.read",
    "reports.read",
  ],
  FINANCE_ACCOUNTANT: [
    "customers.read",
    "quotations.read",
    "contracts.read",
    "contracts.write",
    "change_orders.read",
    "change_orders.write",
    "workforce.read",
    "procurement.read",
    "procurement.write",
    "finance.read",
    "finance.write",
    "documents.read",
    "documents.write",
    "notifications.read",
    "reports.read",
  ],
  CLIENT: [
    "customers.read",
    "properties.read",
    "inspections.read",
    "designs.read",
    "designs.write",
    "quotations.read",
    "quotations.write",
    "contracts.read",
    "change_orders.read",
    "change_orders.write",
    "projects.read",
    "work_items.read",
    "daily_reports.read",
    "quality.read",
    "finance.read",
    "handover.read",
    "handover.write",
    "documents.read",
    "documents.write",
    "notifications.read",
    "reports.read",
    "portal.read",
  ],
};

export type PagedResult<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
};
