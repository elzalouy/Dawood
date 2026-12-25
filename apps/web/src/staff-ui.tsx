import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  AlertCircle,
  CheckCircle2,
  CircleDashed,
  Inbox,
  LoaderCircle,
  XCircle,
} from 'lucide-react';
import { useI18n } from './i18n';

export function PageHeader({
  icon: Icon,
  title,
  help,
}: {
  icon: LucideIcon;
  title: string;
  help: string;
}) {
  return (
    <header className="space-y-2">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#e8dcc8] text-[#292524]">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-[#1c1917]">{title}</h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#6b6560]">{help}</p>
        </div>
      </div>
    </header>
  );
}

export function Card({
  title,
  icon: Icon,
  children,
}: {
  title?: string;
  icon?: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4 rounded-2xl border border-[#e4d9c8] bg-[#fffcf7] p-4 shadow-sm sm:p-5">
      {title ? (
        <div className="flex items-center gap-2">
          {Icon ? <Icon className="h-4 w-4 text-[#6b6560]" aria-hidden /> : null}
          <h2 className="text-base font-semibold text-[#1c1917]">{title}</h2>
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Field({
  label,
  value,
  onChange,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <label className="block text-sm font-medium text-[#3f3a36]">
      {label}
      <input
        className="mt-1.5 w-full rounded-xl border border-[#e4d9c8] bg-white px-3 py-2.5 text-sm outline-none ring-[#c4b49a] focus:ring-2"
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label className="block text-sm font-medium text-[#3f3a36]">
      {label}
      <select
        className="mt-1.5 w-full rounded-xl border border-[#e4d9c8] bg-white px-3 py-2.5 text-sm outline-none ring-[#c4b49a] focus:ring-2"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {children}
      </select>
    </label>
  );
}

export function FileField({
  label,
  onChange,
}: {
  label: string;
  onChange: (file: File | null) => void;
}) {
  return (
    <label className="block text-sm font-medium text-[#3f3a36]">
      {label}
      <input
        className="mt-1.5 block w-full text-sm text-[#3f3a36] file:me-3 file:rounded-lg file:border-0 file:bg-[#e8dcc8] file:px-3 file:py-2 file:text-sm file:font-medium"
        type="file"
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      />
    </label>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: LucideIcon;
  children: ReactNode;
};

export function PrimaryButton({ icon: Icon, children, className = '', ...props }: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#292524] px-3.5 py-2.5 text-sm font-medium text-[#f6f1e8] hover:bg-[#1c1917] disabled:opacity-50 ${className}`}
      {...props}
    >
      {Icon ? <Icon className="h-4 w-4" aria-hidden /> : null}
      {children}
    </button>
  );
}

export function SecondaryButton({ icon: Icon, children, className = '', ...props }: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#e4d9c8] bg-white px-3 py-2 text-sm font-medium text-[#292524] hover:bg-[#f6f1e8] disabled:opacity-50 ${className}`}
      {...props}
    >
      {Icon ? <Icon className="h-4 w-4" aria-hidden /> : null}
      {children}
    </button>
  );
}

export function DangerButton({ icon: Icon, children, className = '', ...props }: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-800 hover:bg-red-50 ${className}`}
      {...props}
    >
      {Icon ? <Icon className="h-4 w-4" aria-hidden /> : null}
      {children}
    </button>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <p>{message}</p>
    </div>
  );
}

export function LoadingState({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-2 text-sm text-[#6b6560]">
      <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
      <span>{label ?? t('common.loading')}</span>
    </div>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
}: {
  icon?: LucideIcon;
  title: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#e4d9c8] bg-[#fffcf7] px-4 py-10 text-center">
      <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e8dcc8] text-[#292524]">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <p className="text-sm text-[#6b6560]">{title}</p>
    </div>
  );
}

function statusTone(status: string) {
  if (
    [
      'APPROVED',
      'ACCEPTED',
      'PASSED',
      'COMPLETED',
      'HANDED_OVER',
      'POSTED',
      'PAID',
      'RECEIVED',
      'CONVERTED',
      'QUALIFIED',
      'READY_FOR_EXECUTION',
      'CONTRACT_SIGNED',
      'OPEN',
    ].includes(status)
  ) {
    return { className: 'bg-emerald-100 text-emerald-900', Icon: CheckCircle2 };
  }
  if (['REJECTED', 'FAILED', 'CANCELLED', 'BLOCKED', 'REVERSED'].includes(status)) {
    return { className: 'bg-red-100 text-red-800', Icon: XCircle };
  }
  if (
    [
      'PENDING',
      'PENDING_APPROVAL',
      'PENDING_CLIENT',
      'PENDING_CLIENT_APPROVAL',
      'PENDING_CLIENT_ACCEPTANCE',
      'PENDING_INTERNAL_REVIEW',
      'PENDING_INSPECTION',
      'AWAITING_INITIAL_PAYMENT',
      'DRAFT',
      'NEW',
      'SENT',
      'READY',
      'IN_PROGRESS',
      'SCHEDULED',
    ].includes(status)
  ) {
    return { className: 'bg-amber-100 text-amber-950', Icon: CircleDashed };
  }
  return { className: 'bg-stone-200 text-stone-800', Icon: CircleDashed };
}

export function StatusBadge({ status }: { status: string }) {
  const { tStatus } = useI18n();
  const tone = statusTone(status);
  const Icon = tone.Icon;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${tone.className}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {tStatus(status)}
    </span>
  );
}

export function formatMoney(value: unknown) {
  if (value && typeof value === 'object' && 'amount' in value) {
    const money = value as { amount?: string; currency?: string };
    return `${money.amount ?? '—'} ${money.currency ?? ''}`.trim();
  }
  if (value == null || value === '') return '—';
  return String(value);
}

export function formatDate(value: unknown) {
  if (!value || typeof value !== 'string') return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const locale = document.documentElement.lang === 'ar' ? 'ar-EG' : 'en-GB';
  return date.toLocaleString(locale, { timeZone: 'Africa/Cairo' });
}

export function shortId(value: unknown) {
  if (typeof value !== 'string' || !value) return '—';
  return value.slice(0, 8);
}

export type Column<T> = {
  header: string;
  render: (row: T) => ReactNode;
  className?: string;
};

export function DataTable<T extends { id?: string }>({
  rows,
  columns,
  empty,
  emptyIcon,
  loading,
}: {
  rows: T[] | null;
  columns: Column<T>[];
  empty: string;
  emptyIcon?: LucideIcon;
  loading?: boolean;
}) {
  if (loading || rows == null) return <LoadingState />;
  if (rows.length === 0) return <EmptyState icon={emptyIcon} title={empty} />;

  return (
    <>
      <div className="hidden overflow-hidden rounded-2xl border border-[#e4d9c8] bg-[#fffcf7] md:block">
        <table className="min-w-full text-start text-sm">
          <thead className="bg-[#efe6d8] text-xs uppercase tracking-wide text-[#6b6560]">
            <tr>
              {columns.map((column, columnIndex) => (
                <th key={`${column.header}-${columnIndex}`} className={`px-4 py-3 font-semibold ${column.className ?? ''}`}>
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.id ?? String(index)} className="border-t border-[#e4d9c8] align-top">
                {columns.map((column, columnIndex) => (
                  <td key={`${column.header}-${columnIndex}`} className={`px-4 py-3 ${column.className ?? ''}`}>
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-3 md:hidden">
        {rows.map((row, index) => (
          <article key={row.id ?? String(index)} className="space-y-2 rounded-2xl border border-[#e4d9c8] bg-[#fffcf7] p-4">
            {columns.map((column, columnIndex) => (
              <div key={`${column.header}-${columnIndex}`} className="flex items-start justify-between gap-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-[#6b6560]">{column.header}</div>
                <div className="text-end text-sm text-[#1c1917]">{column.render(row)}</div>
              </div>
            ))}
          </article>
        ))}
      </div>
    </>
  );
}

export function ActionRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}

export function NativeInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full rounded-xl border border-[#e4d9c8] bg-white px-3 py-2.5 text-sm outline-none ring-[#c4b49a] focus:ring-2 ${props.className ?? ''}`}
    />
  );
}

export function NativeSelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={`w-full rounded-xl border border-[#e4d9c8] bg-white px-3 py-2.5 text-sm outline-none ring-[#c4b49a] focus:ring-2 ${props.className ?? ''}`}
    />
  );
}
