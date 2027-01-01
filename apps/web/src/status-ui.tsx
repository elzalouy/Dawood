import type { LucideIcon } from "lucide-react";
import {
  BadgeCheck,
  Ban,
  Banknote,
  BookCheck,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Circle,
  CircleDashed,
  CirclePlay,
  ClipboardCheck,
  Clock,
  FilePen,
  FolderOpen,
  PackageCheck,
  PackageOpen,
  Pause,
  PenLine,
  Phone,
  Play,
  RotateCcw,
  Search,
  Send,
  ShoppingCart,
  Sparkles,
  TimerOff,
  Undo2,
  UserCheck,
  Wallet,
  Wrench,
  XCircle,
} from "lucide-react";
import { t, tStatus, useI18n } from "./i18n";

const STATUS_ICONS: Record<string, LucideIcon> = {
  NEW: Sparkles,
  CONTACTED: Phone,
  QUALIFIED: BadgeCheck,
  SITE_VISIT_SCHEDULED: Calendar,
  SITE_VISIT_COMPLETED: CalendarCheck,
  QUOTATION_IN_PROGRESS: FilePen,
  CONVERTED: UserCheck,
  REJECTED: XCircle,
  CANCELLED: Ban,
  SCHEDULED: Calendar,
  IN_PROGRESS: Play,
  COMPLETED: CheckCircle2,
  DRAFT: FilePen,
  SUBMITTED_FOR_REVIEW: Send,
  PENDING_CLIENT_APPROVAL: Clock,
  APPROVED: CheckCircle2,
  REVISION_REQUESTED: RotateCcw,
  SENT: Send,
  ACCEPTED: BadgeCheck,
  EXPIRED: TimerOff,
  PENDING_APPROVAL: Clock,
  CONTRACT_SIGNED: PenLine,
  AWAITING_INITIAL_PAYMENT: Wallet,
  READY_FOR_EXECUTION: CirclePlay,
  ON_HOLD: Pause,
  HANDED_OVER: PackageCheck,
  NOT_STARTED: Circle,
  READY: CirclePlay,
  PENDING_INSPECTION: Search,
  REWORK_REQUIRED: Wrench,
  BLOCKED: Ban,
  ORDERED: ShoppingCart,
  PARTIALLY_RECEIVED: PackageOpen,
  RECEIVED: PackageCheck,
  PAID: Banknote,
  PENDING: Clock,
  PASSED: CheckCircle2,
  FAILED: XCircle,
  REQUIRES_REWORK: Wrench,
  PENDING_INTERNAL_REVIEW: ClipboardCheck,
  PENDING_CLIENT_ACCEPTANCE: Clock,
  PENDING_CLIENT: Clock,
  POSTED: BookCheck,
  REVERSED: Undo2,
  OPEN: FolderOpen,
  DONE: CheckCircle2,
  CORRECTED: Wrench,
  CLOSED: CheckCircle2,
  ACTIVE: BadgeCheck,
  INITIAL_PAYMENT: Banknote,
  PROGRESS: Play,
  REVERSAL: Undo2,
};

function statusTone(status: string) {
  if (
    [
      "APPROVED",
      "ACCEPTED",
      "PASSED",
      "COMPLETED",
      "HANDED_OVER",
      "POSTED",
      "PAID",
      "RECEIVED",
      "CONVERTED",
      "QUALIFIED",
      "READY_FOR_EXECUTION",
      "CONTRACT_SIGNED",
      "OPEN",
      "DONE",
      "CLOSED",
      "ACTIVE",
    ].includes(status)
  ) {
    return "bg-emerald-100 text-emerald-900";
  }
  if (
    [
      "REJECTED",
      "FAILED",
      "CANCELLED",
      "BLOCKED",
      "REVERSED",
      "EXPIRED",
    ].includes(status)
  ) {
    return "bg-red-100 text-red-800";
  }
  if (
    [
      "REVISION_REQUESTED",
      "REWORK_REQUIRED",
      "REQUIRES_REWORK",
      "ON_HOLD",
    ].includes(status)
  ) {
    return "bg-orange-100 text-orange-950";
  }
  if (
    [
      "PENDING",
      "PENDING_APPROVAL",
      "PENDING_CLIENT",
      "PENDING_CLIENT_APPROVAL",
      "PENDING_CLIENT_ACCEPTANCE",
      "PENDING_INTERNAL_REVIEW",
      "PENDING_INSPECTION",
      "AWAITING_INITIAL_PAYMENT",
      "DRAFT",
      "NEW",
      "SENT",
      "READY",
      "IN_PROGRESS",
      "SCHEDULED",
    ].includes(status)
  ) {
    return "bg-amber-100 text-amber-950";
  }
  return "bg-stone-200 text-stone-800";
}

export function statusIcon(status: string): LucideIcon {
  return STATUS_ICONS[status] ?? CircleDashed;
}

export function labelStatus(status: string) {
  const translated = tStatus(status);
  return translated === `status.${status}`
    ? status.replaceAll("_", " ")
    : translated;
}

export function StatusBadge({
  status,
  size = "md",
}: {
  status: string;
  size?: "sm" | "md";
}) {
  useI18n();
  const Icon = statusIcon(status);
  const label = labelStatus(status);
  const compact = size === "sm";
  return (
    <span
      className={`inline-flex w-fit max-w-full items-center gap-1.5 self-start rounded-full font-semibold ${statusTone(status)} ${
        compact ? "px-2.5 py-1 text-sm" : "px-3 py-1.5 text-sm sm:text-base"
      }`}
      title={label}
    >
      <Icon
        className={`shrink-0 ${compact ? "h-4 w-4" : "h-4 w-4 sm:h-5 sm:w-5"}`}
        aria-hidden
      />
      <span className="min-w-0 break-words leading-snug">{label}</span>
    </span>
  );
}

export function ActiveBadge({
  isActive,
  size = "md",
}: {
  isActive: boolean;
  size?: "sm" | "md";
}) {
  useI18n();
  const Icon = isActive ? CheckCircle2 : Ban;
  const label = isActive ? t("common.active") : t("common.inactive");
  const compact = size === "sm";
  return (
    <span
      className={`inline-flex w-fit max-w-full items-center gap-1.5 self-start rounded-full font-semibold ${
        isActive ? "bg-emerald-100 text-emerald-900" : "bg-red-100 text-red-800"
      } ${compact ? "px-2.5 py-1 text-sm" : "px-3 py-1.5 text-sm sm:text-base"}`}
      title={label}
    >
      <Icon
        className={`shrink-0 ${compact ? "h-4 w-4" : "h-4 w-4 sm:h-5 sm:w-5"}`}
        aria-hidden
      />
      <span className="min-w-0 break-words leading-snug">{label}</span>
    </span>
  );
}
