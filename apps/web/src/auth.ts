import type { AuthUserDto } from "@dawood/contracts";
import type { LucideIcon } from "lucide-react";
import {
  Bell,
  Boxes,
  Building2,
  ClipboardCheck,
  ClipboardList,
  FileText,
  FolderKanban,
  Hammer,
  HardHat,
  LayoutDashboard,
  Package,
  Palette,
  Receipt,
  Ruler,
  ScrollText,
  ShieldCheck,
  ShoppingCart,
  Users,
  Wallet,
} from "lucide-react";

export type WebUser = AuthUserDto;

export function can(
  user: WebUser | { permissions?: string[] },
  ...permissions: string[]
) {
  const granted = user.permissions ?? [];
  return permissions.some((permission) => granted.includes(permission));
}

export function canAll(
  user: WebUser | { permissions?: string[] },
  ...permissions: string[]
) {
  const granted = user.permissions ?? [];
  return permissions.every((permission) => granted.includes(permission));
}

export type PageDef = {
  to: string;
  key: string;
  icon: LucideIcon;
  permission: string;
  navPermissions?: string[];
  navAll?: boolean;
};

export const STAFF_PAGES: PageDef[] = [
  {
    to: "/",
    key: "dashboard",
    icon: LayoutDashboard,
    permission: "dashboard.read",
  },
  {
    to: "/notifications",
    key: "notifications",
    icon: Bell,
    permission: "notifications.read",
  },
  { to: "/users", key: "users", icon: ShieldCheck, permission: "users.read" },
  { to: "/roles", key: "roles", icon: ShieldCheck, permission: "roles.read" },
  { to: "/leads", key: "leads", icon: ClipboardList, permission: "leads.read" },
  {
    to: "/customers",
    key: "customers",
    icon: Users,
    permission: "customers.read",
  },
  {
    to: "/properties",
    key: "properties",
    icon: Building2,
    permission: "properties.read",
  },
  {
    to: "/inspections",
    key: "inspections",
    icon: Ruler,
    permission: "inspections.read",
  },
  { to: "/designs", key: "designs", icon: Palette, permission: "designs.read" },
  {
    to: "/quotations",
    key: "quotations",
    icon: Receipt,
    permission: "quotations.read",
  },
  {
    to: "/contracts",
    key: "contracts",
    icon: ScrollText,
    permission: "contracts.read",
  },
  {
    to: "/projects",
    key: "projects",
    icon: FolderKanban,
    permission: "projects.read",
  },
  {
    to: "/work-items",
    key: "workItems",
    icon: Hammer,
    permission: "work_items.read",
  },
  {
    to: "/daily-reports",
    key: "dailyReports",
    icon: FileText,
    permission: "daily_reports.read",
    navPermissions: ["daily_reports.read", "daily_reports.create"],
    navAll: true,
  },
  {
    to: "/workforce",
    key: "workforce",
    icon: HardHat,
    permission: "workforce.read",
    navPermissions: ["workforce.read", "workforce.update"],
    navAll: true,
  },
  {
    to: "/procurement",
    key: "procurement",
    icon: ShoppingCart,
    permission: "procurement.read",
  },
  {
    to: "/quality",
    key: "quality",
    icon: ClipboardCheck,
    permission: "quality.read",
  },
  { to: "/finance", key: "finance", icon: Wallet, permission: "finance.read" },
  {
    to: "/change-orders",
    key: "changeOrders",
    icon: Boxes,
    permission: "change_orders.read",
  },
  {
    to: "/handover",
    key: "handover",
    icon: Package,
    permission: "handover.read",
  },
  {
    to: "/documents",
    key: "documents",
    icon: FileText,
    permission: "documents.read",
  },
];

export const COUNT_PAGE: Record<string, string> = {
  users: "/users",
  leads: "/leads",
  customers: "/customers",
  properties: "/properties",
  inspections: "/inspections",
  designs: "/designs",
  quotations: "/quotations",
  contracts: "/contracts",
  projects: "/projects",
  purchases: "/procurement",
  qualityChecks: "/quality",
  transactions: "/finance",
  dailyReports: "/daily-reports",
  changeOrders: "/change-orders",
  handovers: "/handover",
  pendingInspection: "/work-items",
  failedQuality: "/quality",
  pendingClient: "/designs",
  assignedWork: "/work-items",
  delayedWorkItems: "/work-items",
  overdueInstallments: "/contracts",
  openProjects: "/projects",
};

export function navFor(user: WebUser): PageDef[] {
  return STAFF_PAGES.filter((page) => {
    if (page.navPermissions) {
      return page.navAll
        ? canAll(user, ...page.navPermissions)
        : can(user, ...page.navPermissions);
    }
    return can(user, page.permission);
  }).map((page) => {
    if (page.to === "/projects" && user.role === "EXECUTION_TEAM_WORKER") {
      return { ...page, key: "assignedProjects" };
    }
    if (page.to === "/work-items" && user.role === "EXECUTION_TEAM_WORKER") {
      return { ...page, key: "myWorkItems" };
    }
    return page;
  });
}

export function pageForPath(path: string): PageDef | undefined {
  return STAFF_PAGES.find((page) => page.to === path);
}

const STAFF_APP_PERMISSIONS = [
  "users.read",
  "roles.read",
  "leads.read",
  "workforce.update",
  "procurement.read",
  "finance.create",
  "quality.create",
  "designs.create",
  "inspections.create",
  "daily_reports.create",
  "projects.create",
  "customers.create",
];

export function isClientUser(user: WebUser) {
  // Super Admin holds every company permission, including portal.read.
  // Staff with any internal app permission stay on the staff shell.
  if (can(user, ...STAFF_APP_PERMISSIONS)) return false;
  return can(user, "portal.read") || user.role === "CLIENT";
}
