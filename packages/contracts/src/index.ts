export const ROLES = [
  'SUPER_ADMIN',
  'MANAGEMENT',
  'INTERIOR_DESIGN_ENGINEER',
  'QUALITY_PROCUREMENT_ENGINEER',
  'EXECUTION_TEAM_WORKER',
  'FINANCE_ACCOUNTANT',
  'CLIENT',
] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: 'Super Admin',
  MANAGEMENT: 'Management',
  INTERIOR_DESIGN_ENGINEER: 'Interior Design Engineer',
  QUALITY_PROCUREMENT_ENGINEER: 'Quality & Procurement Engineer',
  EXECUTION_TEAM_WORKER: 'Execution Team / Worker',
  FINANCE_ACCOUNTANT: 'Finance / Accountant',
  CLIENT: 'Client',
};

export const LEAD_STATUSES = [
  'NEW',
  'CONTACTED',
  'QUALIFIED',
  'SITE_VISIT_SCHEDULED',
  'SITE_VISIT_COMPLETED',
  'QUOTATION_IN_PROGRESS',
  'CONVERTED',
  'REJECTED',
  'CANCELLED',
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const DESIGN_STATUSES = [
  'DRAFT',
  'SUBMITTED_FOR_REVIEW',
  'PENDING_CLIENT_APPROVAL',
  'APPROVED',
  'REJECTED',
  'REVISION_REQUESTED',
] as const;

export type DesignStatus = (typeof DESIGN_STATUSES)[number];

export const CONTRACT_STATUSES = [
  'DRAFT',
  'PENDING_APPROVAL',
  'APPROVED',
  'CONTRACT_SIGNED',
  'AWAITING_INITIAL_PAYMENT',
  'READY_FOR_EXECUTION',
  'IN_PROGRESS',
  'ON_HOLD',
  'COMPLETED',
  'HANDED_OVER',
  'CANCELLED',
] as const;

export type ContractStatus = (typeof CONTRACT_STATUSES)[number];

export const WORK_ITEM_STATUSES = [
  'NOT_STARTED',
  'READY',
  'IN_PROGRESS',
  'PENDING_INSPECTION',
  'REJECTED',
  'REWORK_REQUIRED',
  'APPROVED',
  'COMPLETED',
  'BLOCKED',
] as const;

export const PROCUREMENT_STATUSES = [
  'DRAFT',
  'PENDING_APPROVAL',
  'APPROVED',
  'ORDERED',
  'PARTIALLY_RECEIVED',
  'RECEIVED',
  'REJECTED',
  'CANCELLED',
] as const;

export const QUALITY_STATUSES = ['PENDING', 'PASSED', 'FAILED', 'REQUIRES_REWORK'] as const;

export const HANDOVER_STATUSES = [
  'PENDING_INTERNAL_REVIEW',
  'PENDING_CLIENT_ACCEPTANCE',
  'ACCEPTED',
  'REJECTED',
  'HANDED_OVER',
] as const;

export type MoneyDto = {
  amount: string;
  currency: string;
};

export type AuthUserDto = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  clientId: string | null;
};

export type LoginResponseDto = {
  accessToken: string;
  user: AuthUserDto;
};

export type ApiErrorDto = {
  code: string;
  message: string;
};
