import type { ReactNode } from 'react';
import { t } from '../i18n';
import { labelStatus, StatusBadge as SharedStatusBadge } from '../status-ui';

export { labelStatus };

export function PageHeader({
  icon,
  title,
  help,
}: {
  icon: ReactNode;
  title: string;
  help?: string;
}) {
  return (
    <header className="space-y-2">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-900">
          {icon}
        </span>
        <h1 className="min-w-0 break-words text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
      </div>
      {help ? <p className="max-w-2xl break-words text-base leading-relaxed text-stone-600">{help}</p> : null}
    </header>
  );
}

export function StatusBadge({ status }: { status: string }) {
  return <SharedStatusBadge status={status} />;
}

export function Card({ children }: { children: ReactNode }) {
  return <article className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200 sm:p-5">{children}</article>;
}

export function EmptyState({ text }: { text: string }) {
  return <p className="rounded-2xl bg-white px-4 py-6 text-base text-stone-600 shadow-sm ring-1 ring-stone-200">{text}</p>;
}

export function ErrorText({ text }: { text: string }) {
  return <p className="rounded-xl bg-rose-50 px-4 py-3 text-base text-rose-800">{text}</p>;
}

export function PrimaryButton({
  children,
  onClick,
  type = 'button',
  disabled,
}: {
  children: ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className="min-h-12 rounded-xl bg-stone-900 px-4 py-3 text-base font-semibold text-white disabled:opacity-50"
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  onClick,
  type = 'button',
}: {
  children: ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit';
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      className="min-h-12 rounded-xl border border-stone-300 bg-white px-4 py-3 text-base font-semibold text-stone-900"
    >
      {children}
    </button>
  );
}

export function formatMoney(amount?: string | number | null, currency?: string | null, locale = 'en') {
  if (amount === undefined || amount === null || amount === '') return '—';
  const value = Number(amount);
  if (Number.isNaN(value)) return `${amount} ${currency ?? ''}`.trim();
  return `${value.toLocaleString(locale === 'ar' ? 'ar-EG' : 'en-EG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${currency ?? ''}`.trim();
}

export function formatDate(value?: string | null, locale = 'en') {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatBytes(size?: number | null) {
  if (!size && size !== 0) return '—';
  if (size < 1024) return t('common.bytes', { n: size });
  if (size < 1024 * 1024) return t('common.kilobytes', { n: (size / 1024).toFixed(1) });
  return t('common.megabytes', { n: (size / (1024 * 1024)).toFixed(1) });
}
