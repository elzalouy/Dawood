import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { api, apiDownload, apiUpload } from '../api';
import { confirmKeys, FormModal, useConfirm } from '../dialogs';
import { LanguageSwitcher } from '../LanguageSwitcher';
import { tError, tNav, tRole, useI18n } from '../i18n';
import {
  BellIcon,
  DesignIcon,
  DocumentIcon,
  HandoverIcon,
  HomeIcon,
  PaymentIcon,
  ProgressIcon,
  PropertyIcon,
} from './client-icons';
import {
  Card,
  EmptyState,
  ErrorText,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
  formatBytes,
  formatDate,
  formatMoney,
} from './client-ui';

type ClientUser = {
  fullName: string;
  clientId: string | null;
};

type Money = { amount: string; currency: string };

type PortalSummary = {
  customer: { fullName: string; phone: string | null; email: string | null } | null;
  properties: Array<{ id: string; name: string; address: string; city: string | null; unitLabel: string | null }>;
  designs: Array<{ id: string; title: string; status: string; revision: number; summary: string | null }>;
  quotations: Array<{ id: string; status: string; version: number; sellTotal: Money; taxAmount?: Money }>;
  contracts: Array<{
    id: string;
    status: string;
    scopeSummary: string | null;
    paymentSchedule: string | null;
    totalAmount: Money;
    currentAmount?: Money;
    installments?: Array<{ id: string; sequence: number; label: string; status: string; amount: Money; paidAmount: Money }>;
  }>;
  projects: Array<{ id: string; name: string; status: string }>;
  changeOrders: Array<{ id: string; title: string; status: string; amountDelta: Money }>;
  transactions: Array<{ id: string; kind: string; status: string; postedAt: string; amount: Money }>;
  handovers: Array<{ id: string; projectId: string; status: string }>;
  dailyReports: Array<{ id: string; projectId: string; reportDate: string; summary: string }>;
};

type PropertyRow = {
  id: string;
  name: string;
  address: string;
  city: string | null;
  unitLabel: string | null;
};

type InspectionRow = {
  id: string;
  propertyId: string;
  status: string;
  measurements: string | null;
  completedAt: string | null;
};

type DesignRow = {
  id: string;
  propertyId: string;
  title: string;
  revision: number;
  status: string;
  summary: string | null;
};

type QuotationRow = {
  id: string;
  status: string;
  version: number;
  sellTotal: Money;
  subtotal?: Money;
  taxAmount?: Money;
  taxRate?: string;
  paymentTerms?: Array<{ id: string; sequence: number; label: string; percent: string; dueRule: string }>;
};

type QuotationDetail = QuotationRow & {
  items: Array<{
    id: string;
    description: string;
    quantity: string;
    unit: string;
    unitSell: Money;
  }>;
};

type ContractRow = {
  id: string;
  status: string;
  scopeSummary: string | null;
  paymentSchedule: string | null;
  totalAmount: Money;
  currentAmount?: Money;
  outstanding?: Money;
  taxAmount?: Money;
  installments?: Array<{
    id: string;
    sequence: number;
    label: string;
    status: string;
    amount: Money;
    paidAmount: Money;
  }>;
  payments?: Array<{ id: string; amount: Money; status: string; receiptNumber: string | null }>;
};

type ChangeOrderRow = {
  id: string;
  title: string;
  status: string;
  amountDelta: Money;
};

type TransactionRow = {
  id: string;
  kind: string;
  status: string;
  postedAt: string;
  amount: Money;
};

type ProjectRow = { id: string; name: string; status: string };
type WorkItemRow = { id: string; projectId: string; title: string; status: string };
type DailyReportRow = { id: string; projectId: string; reportDate: string; summary: string };
type QualityRow = { id: string; workItemId: string; status: string };
type HandoverRow = { id: string; projectId: string; status: string };
type DocumentRow = {
  id: string;
  ownerId: string;
  fileName: string;
  sizeBytes: number;
};

type NotificationRow = {
  id: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};

type Dashboard = {
  money?: Record<string, Money>;
  delays?: Record<string, number>;
};

const NAV = [
  { to: '/', nav: 'clientPortal', icon: HomeIcon },
  { to: '/properties', nav: 'properties', icon: PropertyIcon },
  { to: '/progress', nav: 'progress', icon: ProgressIcon },
  { to: '/designs', nav: 'designs', icon: DesignIcon },
  { to: '/payments', nav: 'payments', icon: PaymentIcon },
  { to: '/documents', nav: 'documents', icon: DocumentIcon },
  { to: '/notifications', nav: 'notifications', icon: BellIcon },
  { to: '/handover', nav: 'handover', icon: HandoverIcon },
] as const;

export default function ClientPortal({ user, onLogout }: { user: ClientUser; onLogout: () => void }) {
  const { t, dir, locale } = useI18n();

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f5f0e8] text-stone-900" dir={dir} lang={locale}>
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col md:flex-row">
        <aside className="hidden w-64 shrink-0 border-e border-stone-200 bg-white p-5 md:flex md:flex-col">
          <Brand user={user} />
          <nav className="mt-6 space-y-1">
            {NAV.map((item) => (
              <SideLink key={item.to} to={item.to} icon={<item.icon className="h-5 w-5" />} label={tNav(item.nav)} />
            ))}
          </nav>
          <div className="mt-auto space-y-3 pt-6">
            <LanguageSwitcher />
            <button type="button" onClick={onLogout} className="inline-flex min-h-11 items-center text-sm font-medium text-stone-700 underline">
              {t('buttons.signOut')}
            </button>
          </div>
        </aside>

        <div className="flex min-h-screen flex-1 flex-col">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-white px-4 py-3 md:hidden">
            <Brand user={user} compact />
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <LanguageSwitcher />
              <button type="button" onClick={onLogout} className="inline-flex min-h-11 items-center text-sm font-medium underline">
                {t('buttons.signOut')}
              </button>
            </div>
          </header>

          <main className="flex-1 overflow-x-hidden px-4 py-5 pb-36 md:px-8 md:py-8 md:pb-8">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/portal" element={<Navigate to="/" replace />} />
              <Route path="/properties" element={<PropertiesPage />} />
              <Route path="/progress" element={<ProgressPage />} />
              <Route path="/designs" element={<DesignsPage />} />
              <Route path="/payments" element={<PaymentsPage />} />
              <Route path="/quotations" element={<Navigate to="/payments" replace />} />
              <Route path="/contracts" element={<Navigate to="/payments" replace />} />
              <Route path="/change-orders" element={<Navigate to="/payments" replace />} />
              <Route path="/documents" element={<DocumentsPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/handover" element={<HandoverPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>

          <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-stone-200 bg-white md:hidden">
            <div className="grid grid-cols-4 gap-1 px-2 py-2">
              {NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-center text-[11px] font-medium leading-tight ${
                      isActive ? 'bg-amber-100 text-amber-950' : 'text-stone-600'
                    }`
                  }
                >
                  <item.icon className="h-5 w-5 shrink-0" />
                  <span className="w-full break-words">{tNav(item.nav)}</span>
                </NavLink>
              ))}
            </div>
          </nav>
        </div>
      </div>
    </div>
  );
}

function Brand({ user, compact }: { user: ClientUser; compact?: boolean }) {
  const { t } = useI18n();
  return (
    <div className="min-w-0">
      <div className="text-lg font-semibold">{t('app.name')}</div>
      <div className="break-words text-sm text-stone-500">{t('pages.clientPortal')}</div>
      {compact ? null : (
        <div className="mt-2 text-sm text-stone-600">
          {tRole('CLIENT')} · {user.fullName}
        </div>
      )}
    </div>
  );
}

function SideLink({ to, icon, label }: { to: string; icon: ReactNode; label: string }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-xl px-3 py-2.5 text-base ${
          isActive ? 'bg-amber-100 font-semibold text-amber-950' : 'text-stone-700 hover:bg-stone-100'
        }`
      }
    >
      {icon}
      {label}
    </NavLink>
  );
}

function useLoad<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setError('');
    loader()
      .then((value) => {
        if (!cancelled) setData(value);
      })
      .catch((err) => {
        if (!cancelled) setError(tError(err, 'common.failedToLoad'));
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { data, error, reload: () => setTick((value) => value + 1) };
}

function HomePage() {
  const { t, locale } = useI18n();
  const { data, error } = useLoad(() => api<PortalSummary>('/portal/summary'));
  const dashboard = useLoad(() => api<Dashboard>('/reports/dashboard'));
  const actions = useMemo(() => {
    if (!data) return [];
    const items: Array<{ to: string; label: string; status: string }> = [];
    for (const design of data.designs) {
      if (design.status === 'PENDING_CLIENT_APPROVAL') {
        items.push({ to: '/designs', label: design.title, status: design.status });
      }
    }
    for (const quotation of data.quotations) {
      if (quotation.status === 'SENT') {
        items.push({
          to: '/payments',
          label: `${t('pages.quotationsBoq')} · ${formatMoney(quotation.sellTotal.amount, quotation.sellTotal.currency, locale)}`,
          status: quotation.status,
        });
      }
    }
    for (const change of data.changeOrders) {
      if (change.status === 'PENDING_CLIENT') {
        items.push({ to: '/payments', label: change.title, status: change.status });
      }
    }
    for (const handover of data.handovers) {
      if (handover.status === 'PENDING_CLIENT_ACCEPTANCE') {
        items.push({ to: '/handover', label: t('pages.handover'), status: handover.status });
      }
    }
    return items;
  }, [data, locale, t]);

  return (
    <div className="space-y-6">
      <PageHeader icon={<HomeIcon />} title={t('pages.clientPortal')} help={t('pages.clientHomeHelp')} />
      {error ? <ErrorText text={t('common.failedToLoad')} /> : null}
      {!data && !error ? <p className="text-base text-stone-600">{t('common.loading')}</p> : null}
      {data ? (
        <>
          {data.customer ? (
            <Card>
              <div className="text-lg font-semibold">{data.customer.fullName}</div>
              <div className="mt-1 text-base text-stone-600">
                {[data.customer.phone, data.customer.email].filter(Boolean).join(' · ')}
              </div>
            </Card>
          ) : null}

          {dashboard.data?.money ? (
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {Object.entries(dashboard.data.money).map(([key, value]) => (
                <Card key={key}>
                  <div className="text-sm text-stone-600">{t(`money.${key}`)}</div>
                  <div className="mt-2 text-lg font-semibold">
                    {formatMoney(value.amount, value.currency, locale)}
                  </div>
                </Card>
              ))}
            </section>
          ) : null}
          {dashboard.data?.delays ? (
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              {Object.entries(dashboard.data.delays).map(([key, value]) => (
                <Card key={key}>
                  <div className="text-sm text-stone-600">{t(`counts.${key}`)}</div>
                  <div className="mt-2 text-lg font-semibold">{value}</div>
                </Card>
              ))}
            </section>
          ) : null}

          <section className="space-y-3">
            <h2 className="break-words text-xl font-semibold">
              {t('pages.pendingActions')}
            </h2>
            {actions.length === 0 ? <EmptyState text={t('empty.noRecords')} /> : null}
            {actions.map((item) => (
              <Card key={`${item.to}-${item.label}`}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-2">
                    <div className="text-lg font-semibold">{item.label}</div>
                    <StatusBadge status={item.status} />
                  </div>
                  <Link
                    to={item.to}
                    className="inline-flex min-h-12 items-center justify-center rounded-xl bg-stone-900 px-4 py-3 text-base font-semibold text-white"
                  >
                    {item.to === '/designs' ? tNav('designs') : item.to === '/handover' ? tNav('handover') : tNav('payments')}
                  </Link>
                </div>
              </Card>
            ))}
          </section>

          <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <HomeTile to="/properties" icon={<PropertyIcon />} label={tNav('properties')} value={data.properties.length} />
            <HomeTile to="/progress" icon={<ProgressIcon />} label={tNav('progress')} value={data.projects.length} />
            <HomeTile to="/designs" icon={<DesignIcon />} label={tNav('designs')} value={data.designs.length} />
            <HomeTile to="/payments" icon={<PaymentIcon />} label={tNav('payments')} value={data.quotations.length} />
            <HomeTile to="/documents" icon={<DocumentIcon />} label={tNav('documents')} value={null} />
            <HomeTile to="/notifications" icon={<BellIcon />} label={tNav('notifications')} value={null} />
            <HomeTile to="/handover" icon={<HandoverIcon />} label={tNav('handover')} value={data.handovers.length} />
          </section>
        </>
      ) : null}
    </div>
  );
}

function HomeTile({
  to,
  icon,
  label,
  value,
}: {
  to: string;
  icon: ReactNode;
  label: string;
  value: number | null;
}) {
  return (
    <Link to={to} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
      <div className="flex items-center gap-2 text-amber-900">{icon}</div>
      <div className="mt-3 break-words text-base font-semibold">{label}</div>
      {value === null ? null : <div className="mt-1 text-3xl font-semibold">{value}</div>}
    </Link>
  );
}

function PropertiesPage() {
  const { t } = useI18n();
  const properties = useLoad(() => api<PropertyRow[]>('/properties'));
  const inspections = useLoad(() => api<InspectionRow[]>('/site-inspections'));
  const error = properties.error || inspections.error;

  return (
    <div className="space-y-6">
      <PageHeader icon={<PropertyIcon />} title={t('pages.properties')} />
      {error ? <ErrorText text={t('common.failedToLoad')} /> : null}
      {!properties.data && !properties.error ? <p>{t('common.loading')}</p> : null}
      {properties.data?.length === 0 ? <EmptyState text={t('empty.noProperties')} /> : null}
      <div className="space-y-3">
        {(properties.data ?? []).map((property) => {
          const visits = (inspections.data ?? []).filter((row) => row.propertyId === property.id);
          return (
            <Card key={property.id}>
              <div className="text-xl font-semibold">{property.name}</div>
              <dl className="mt-3 grid gap-2 text-base text-stone-700 sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-stone-500">{t('common.address')}</dt>
                  <dd>
                    {property.address}
                    {property.city ? ` · ${property.city}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-stone-500">{t('common.unit')}</dt>
                  <dd>{property.unitLabel ?? '—'}</dd>
                </div>
              </dl>
              {visits.length > 0 ? (
                <div className="mt-4 space-y-2">
                  <h3 className="font-semibold">{t('pages.siteInspections')}</h3>
                  {visits.map((visit) => (
                    <div key={visit.id} className="rounded-xl bg-stone-50 p-3">
                      <StatusBadge status={visit.status} />
                      {visit.measurements ? <p className="mt-2 text-base">{visit.measurements}</p> : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function ProgressPage() {
  const { t, locale } = useI18n();
  const projects = useLoad(() => api<ProjectRow[]>('/projects'));
  const workItems = useLoad(() => api<WorkItemRow[]>('/work-items'));
  const reports = useLoad(() => api<DailyReportRow[]>('/daily-reports'));
  const quality = useLoad(() => api<QualityRow[]>('/quality-checks'));
  const error = projects.error || workItems.error || reports.error || quality.error;
  const loading = !projects.data && !projects.error;

  return (
    <div className="space-y-6">
      <PageHeader icon={<ProgressIcon />} title={t('pages.progress')} />
      {error ? <ErrorText text={t('common.failedToLoad')} /> : null}
      {loading ? <p>{t('common.loading')}</p> : null}
      {projects.data?.length === 0 ? <EmptyState text={t('empty.noProjects')} /> : null}
      {(projects.data ?? []).map((project) => {
        const items = (workItems.data ?? []).filter((row) => row.projectId === project.id);
        const updates = (reports.data ?? []).filter((row) => row.projectId === project.id);
        const itemIds = new Set(items.map((row) => row.id));
        const checks = (quality.data ?? []).filter((row) => itemIds.has(row.workItemId));
        return (
          <Card key={project.id}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <h2 className="text-xl font-semibold">{project.name}</h2>
              <StatusBadge status={project.status} />
            </div>
            <SectionList title={t('pages.workItems')} empty={t('empty.noWorkItems')} hasRows={items.length > 0}>
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 rounded-xl bg-stone-50 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="text-base font-medium">{item.title}</div>
                  <StatusBadge status={item.status} />
                </div>
              ))}
            </SectionList>
            <SectionList title={t('pages.dailyReports')} empty={t('empty.noDailyReports')} hasRows={updates.length > 0}>
              {updates.map((report) => (
                <div key={report.id} className="rounded-xl bg-stone-50 p-3">
                  <div className="text-sm text-stone-500">{formatDate(report.reportDate, locale)}</div>
                  <div className="mt-1 text-base">{report.summary}</div>
                </div>
              ))}
            </SectionList>
            <SectionList title={t('pages.qualityChecks')} empty={t('empty.noQualityChecks')} hasRows={checks.length > 0}>
              {checks.map((check) => {
                const item = items.find((row) => row.id === check.workItemId);
                return (
                  <div
                    key={check.id}
                    className="flex flex-col gap-2 rounded-xl bg-stone-50 p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="text-base">{item?.title ?? t('pages.qualityChecks')}</div>
                    <StatusBadge status={check.status} />
                  </div>
                );
              })}
            </SectionList>
          </Card>
        );
      })}
    </div>
  );
}

function SectionList({
  title,
  empty,
  hasRows,
  children,
}: {
  title: string;
  empty: string;
  hasRows: boolean;
  children: ReactNode;
}) {
  return (
    <div className="mt-5 space-y-2">
      <h3 className="text-lg font-semibold">{title}</h3>
      {hasRows ? children : <p className="text-base text-stone-600">{empty}</p>}
    </div>
  );
}

function DesignsPage() {
  const { t } = useI18n();
  const confirm = useConfirm();
  const { data, error, reload } = useLoad(() => api<DesignRow[]>('/designs'));
  const [actionError, setActionError] = useState('');

  async function decide(id: string, decision: 'APPROVED' | 'REVISION_REQUESTED' | 'REJECTED') {
    const confirmed =
      decision === 'APPROVED'
        ? await confirmKeys(confirm, t, 'confirm.approveDesignTitle', 'confirm.approveDesignBody', 'buttons.approve')
        : decision === 'REVISION_REQUESTED'
          ? await confirmKeys(confirm, t, 'confirm.reviseDesignTitle', 'confirm.reviseDesignBody', 'buttons.requestRevision')
          : await confirmKeys(confirm, t, 'confirm.rejectDesignTitle', 'confirm.rejectDesignBody', 'buttons.reject', true);
    if (!confirmed) return;
    setActionError('');
    try {
      await api(`/designs/${id}/client-decision`, { method: 'POST', body: JSON.stringify({ decision }) });
      reload();
    } catch (err) {
      setActionError(tError(err, 'common.actionFailed'));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader icon={<DesignIcon />} title={t('pages.designs')} />
      {error ? <ErrorText text={t('common.failedToLoad')} /> : null}
      {actionError ? <ErrorText text={actionError} /> : null}
      {!data && !error ? <p>{t('common.loading')}</p> : null}
      {data?.length === 0 ? <EmptyState text={t('empty.noDesigns')} /> : null}
      <div className="space-y-3">
        {(data ?? []).map((design) => (
          <Card key={design.id}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-xl font-semibold">{design.title}</h2>
                <p className="mt-1 text-base text-stone-600">{t('common.revision', { n: design.revision })}</p>
              </div>
              <StatusBadge status={design.status} />
            </div>
            {design.summary ? (
              <p className="mt-3 text-base text-stone-700">
                {t('common.summary')}: {design.summary}
              </p>
            ) : null}
            {design.status === 'PENDING_CLIENT_APPROVAL' ? (
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <PrimaryButton onClick={() => decide(design.id, 'APPROVED')}>{t('buttons.approve')}</PrimaryButton>
                <SecondaryButton onClick={() => decide(design.id, 'REVISION_REQUESTED')}>
                  {t('buttons.requestRevision')}
                </SecondaryButton>
                <button
                  type="button"
                  className="min-h-12 text-base font-medium text-stone-600 underline sm:col-span-2"
                  onClick={() => decide(design.id, 'REJECTED')}
                >
                  {t('buttons.reject')}
                </button>
              </div>
            ) : null}
          </Card>
        ))}
      </div>
    </div>
  );
}

function PaymentsPage() {
  const { t, locale } = useI18n();
  const confirm = useConfirm();
  const quotations = useLoad(() => api<QuotationRow[]>('/quotations'));
  const contracts = useLoad(() => api<ContractRow[]>('/contracts'));
  const changeOrders = useLoad(() => api<ChangeOrderRow[]>('/change-orders'));
  const transactions = useLoad(() => api<TransactionRow[]>('/finance/transactions'));
  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<QuotationDetail | null>(null);
  const [actionError, setActionError] = useState('');
  const error = quotations.error || contracts.error || changeOrders.error || transactions.error;

  async function openQuotation(id: string) {
    setActionError('');
    if (openId === id) {
      setOpenId(null);
      setDetail(null);
      return;
    }
    try {
      const row = await api<QuotationDetail>(`/quotations/${id}`);
      setOpenId(id);
      setDetail(row);
    } catch (err) {
      setActionError(tError(err, 'common.actionFailed'));
    }
  }

  async function respondQuotation(id: string, decision: 'ACCEPTED' | 'REJECTED') {
    const confirmed =
      decision === 'ACCEPTED'
        ? await confirmKeys(confirm, t, 'confirm.acceptQuotationTitle', 'confirm.acceptQuotationBody', 'buttons.accept')
        : await confirmKeys(confirm, t, 'confirm.rejectQuotationTitle', 'confirm.rejectQuotationBody', 'buttons.reject', true);
    if (!confirmed) return;
    setActionError('');
    try {
      await api(`/quotations/${id}/client-response`, { method: 'POST', body: JSON.stringify({ decision }) });
      quotations.reload();
      if (openId === id) {
        setDetail(await api<QuotationDetail>(`/quotations/${id}`));
      }
    } catch (err) {
      setActionError(tError(err, 'common.actionFailed'));
    }
  }

  async function respondChange(id: string, decision: 'APPROVED' | 'REJECTED') {
    const confirmed =
      decision === 'APPROVED'
        ? await confirmKeys(confirm, t, 'confirm.approveChangeTitle', 'confirm.approveChangeBody', 'buttons.approve')
        : await confirmKeys(confirm, t, 'confirm.rejectChangeTitle', 'confirm.rejectChangeBody', 'buttons.reject', true);
    if (!confirmed) return;
    setActionError('');
    try {
      await api(`/change-orders/${id}/client-response`, { method: 'POST', body: JSON.stringify({ decision }) });
      changeOrders.reload();
    } catch (err) {
      setActionError(tError(err, 'common.actionFailed'));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader icon={<PaymentIcon />} title={t('pages.payments')} />
      {error ? <ErrorText text={t('common.failedToLoad')} /> : null}
      {actionError ? <ErrorText text={actionError} /> : null}

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t('pages.quotationsBoq')}</h2>
        {!quotations.data && !quotations.error ? <p>{t('common.loading')}</p> : null}
        {quotations.data?.length === 0 ? <EmptyState text={t('empty.noQuotations')} /> : null}
        {(quotations.data ?? []).map((row) => (
          <Card key={row.id}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="break-words text-lg font-semibold">
                  {tNav('quotations')}: {formatMoney(row.sellTotal.amount, row.sellTotal.currency, locale)}
                </div>
                <div className="mt-1 text-sm text-stone-500">{t('common.version', { n: row.version })}</div>
              </div>
              <StatusBadge status={row.status} />
            </div>
            <div className="mt-4">
              <SecondaryButton onClick={() => openQuotation(row.id)}>{t('pages.quotationsBoq')}</SecondaryButton>
            </div>
            {openId === row.id && detail ? (
              <div className="mt-4 space-y-2">
                {detail.items.length === 0 ? <p className="text-base text-stone-600">{t('empty.noBoqLines')}</p> : null}
                {detail.items.map((item) => (
                  <div key={item.id} className="rounded-xl bg-stone-50 p-3">
                    <div className="font-medium">{item.description}</div>
                    <div className="mt-1 text-base text-stone-600">
                      {item.quantity} {item.unit} · {formatMoney(item.unitSell.amount, item.unitSell.currency, locale)}
                    </div>
                  </div>
                ))}
                {detail.taxAmount ? (
                  <p className="text-base text-stone-700">
                    {t('common.tax')}: {formatMoney(detail.taxAmount.amount, detail.taxAmount.currency, locale)}
                  </p>
                ) : null}
                {(detail.paymentTerms ?? []).map((term) => (
                  <p key={term.id} className="text-base text-stone-700">
                    {term.sequence}. {term.label} · {term.percent}%
                  </p>
                ))}
              </div>
            ) : null}
            {row.status === 'SENT' ? (
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <PrimaryButton onClick={() => respondQuotation(row.id, 'ACCEPTED')}>
                  {t('buttons.accept')} {tNav('quotations')}
                </PrimaryButton>
                <SecondaryButton onClick={() => respondQuotation(row.id, 'REJECTED')}>
                  {t('buttons.reject')} {tNav('quotations')}
                </SecondaryButton>
              </div>
            ) : null}
          </Card>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t('pages.contracts')}</h2>
        {contracts.data?.length === 0 ? <EmptyState text={t('empty.noContracts')} /> : null}
        {(contracts.data ?? []).map((row) => (
          <Card key={row.id}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="text-lg font-semibold">{formatMoney((row.currentAmount ?? row.totalAmount).amount, (row.currentAmount ?? row.totalAmount).currency, locale)}</div>
              <StatusBadge status={row.status} />
            </div>
            <p className="mt-3 text-base text-stone-700">
              {t('common.summary')}: {row.scopeSummary || t('common.notProvided')}
            </p>
            {row.outstanding ? (
              <p className="mt-1 text-base text-stone-700">
                {t('common.outstanding')}: {formatMoney(row.outstanding.amount, row.outstanding.currency, locale)}
              </p>
            ) : null}
            {(row.installments ?? []).map((item) => (
              <p key={item.id} className="mt-1 text-base text-stone-700">
                {item.sequence}. {item.label}: {formatMoney(item.paidAmount.amount, item.paidAmount.currency, locale)} / {formatMoney(item.amount.amount, item.amount.currency, locale)}
              </p>
            ))}
            {(row.payments ?? [])
              .filter((payment) => payment.receiptNumber)
              .map((payment) => (
                <p key={payment.id} className="mt-1 text-base text-stone-700">
                  {t('common.receipt')}: {payment.receiptNumber} · {formatMoney(payment.amount.amount, payment.amount.currency, locale)}
                </p>
              ))}
          </Card>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t('pages.changeOrders')}</h2>
        {changeOrders.data?.length === 0 ? <EmptyState text={t('empty.noChangeOrders')} /> : null}
        {(changeOrders.data ?? []).map((row) => (
          <Card key={row.id}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="text-lg font-semibold">{row.title}</div>
                <div className="mt-1 text-base text-stone-700">
                  {t('common.amount')}: {formatMoney(row.amountDelta.amount, row.amountDelta.currency, locale)}
                </div>
              </div>
              <StatusBadge status={row.status} />
            </div>
            {row.status === 'PENDING_CLIENT' ? (
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <PrimaryButton onClick={() => respondChange(row.id, 'APPROVED')}>{t('buttons.approve')}</PrimaryButton>
                <SecondaryButton onClick={() => respondChange(row.id, 'REJECTED')}>{t('buttons.reject')}</SecondaryButton>
              </div>
            ) : null}
          </Card>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t('counts.transactions')}</h2>
        {transactions.data?.length === 0 ? <EmptyState text={t('empty.noTransactions')} /> : null}
        {(transactions.data ?? []).map((row) => (
          <Card key={row.id}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <StatusBadge status={row.kind} />
                <div className="mt-1 text-base text-stone-600">{formatDate(row.postedAt, locale)}</div>
              </div>
              <div className="space-y-2 sm:text-end">
                <div className="text-lg font-semibold">{formatMoney(row.amount.amount, row.amount.currency, locale)}</div>
                <StatusBadge status={row.status} />
              </div>
            </div>
          </Card>
        ))}
      </section>
    </div>
  );
}

function NotificationsPage() {
  const { t } = useI18n();
  const confirm = useConfirm();
  const notifications = useLoad(() => api<NotificationRow[]>('/notifications'));
  const [actionError, setActionError] = useState('');

  async function markRead(row: NotificationRow) {
    if (row.readAt) return;
    if (!(await confirmKeys(confirm, t, 'confirm.markReadTitle', 'confirm.markReadBody', 'buttons.markRead'))) return;
    setActionError('');
    try {
      await api(`/notifications/${row.id}/read`, { method: 'POST' });
      notifications.reload();
    } catch (err) {
      setActionError(tError(err, 'common.actionFailed'));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader icon={<BellIcon />} title={t('pages.notifications')} help={t('pages.notificationsHelp')} />
      {notifications.error ? <ErrorText text={t('common.failedToLoad')} /> : null}
      {actionError ? <ErrorText text={actionError} /> : null}
      {!notifications.data && !notifications.error ? <p>{t('common.loading')}</p> : null}
      {notifications.data?.length === 0 ? <EmptyState text={t('empty.noNotifications')} /> : null}
      <div className="space-y-3">
        {(notifications.data ?? []).map((row) => (
          <Card key={row.id}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className={`text-lg ${row.readAt ? 'font-medium' : 'font-semibold'}`}>{row.title}</div>
                <div className="mt-1 text-base text-stone-600">{row.body}</div>
                <div className="mt-1 text-sm text-stone-500">
                  {row.readAt ? t('pages.read') : t('pages.unread')} · {formatDate(row.createdAt)}
                </div>
              </div>
              {row.readAt ? null : (
                <SecondaryButton onClick={() => void markRead(row)}>{t('buttons.markRead')}</SecondaryButton>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function DocumentsPage() {
  const { t } = useI18n();
  const confirm = useConfirm();
  const documents = useLoad(() => api<DocumentRow[]>('/documents'));
  const properties = useLoad(() => api<PropertyRow[]>('/properties'));
  const [uploadOpen, setUploadOpen] = useState(false);
  const [ownerId, setOwnerId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [actionError, setActionError] = useState('');

  async function upload(event: FormEvent) {
    event.preventDefault();
    if (!file || !ownerId) return;
    if (!(await confirmKeys(confirm, t, 'confirm.uploadTitle', 'confirm.uploadBody', 'buttons.upload'))) return;
    const form = new FormData();
    form.append('file', file);
    form.append('ownerType', 'property');
    form.append('ownerId', ownerId);
    setActionError('');
    try {
      await apiUpload('/documents', form);
      setFile(null);
      setUploadOpen(false);
      documents.reload();
    } catch (err) {
      setActionError(tError(err, 'common.actionFailed'));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader icon={<DocumentIcon />} title={t('pages.documents')} />
      {documents.error || properties.error ? <ErrorText text={t('common.failedToLoad')} /> : null}
      {actionError ? <ErrorText text={actionError} /> : null}
      <PrimaryButton onClick={() => setUploadOpen(true)}>{t('buttons.upload')}</PrimaryButton>
      <FormModal open={uploadOpen} title={t('pages.uploadFile')} onClose={() => setUploadOpen(false)}>
        <form onSubmit={upload} className="grid gap-3">
          <label className="block text-base">
            {t('common.selectProperty')}
            <select
              className="mt-1 min-h-12 w-full rounded-xl border border-stone-300 px-3 py-2"
              value={ownerId}
              onChange={(event) => setOwnerId(event.target.value)}
            >
              <option value="">{t('common.selectProperty')}</option>
              {(properties.data ?? []).map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-base">
            {t('common.file')}
            <input
              className="mt-1 block w-full text-base"
              type="file"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
          </label>
          <PrimaryButton type="submit" disabled={!file || !ownerId}>
            {t('buttons.upload')}
          </PrimaryButton>
        </form>
      </FormModal>
      {!documents.data && !documents.error ? <p>{t('common.loading')}</p> : null}
      {documents.data?.length === 0 ? <EmptyState text={t('empty.noDocuments')} /> : null}
      <div className="space-y-3">
        {(documents.data ?? []).map((row) => (
          <Card key={row.id}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-lg font-semibold">{row.fileName}</div>
                <div className="mt-1 text-base text-stone-600">{formatBytes(row.sizeBytes)}</div>
              </div>
              <SecondaryButton onClick={() => apiDownload(`/documents/${row.id}/download`, row.fileName)}>
                {t('buttons.download')}
              </SecondaryButton>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function HandoverPage() {
  const { t, locale } = useI18n();
  const confirm = useConfirm();
  const handovers = useLoad(() => api<HandoverRow[]>('/handover'));
  const projects = useLoad(() => api<ProjectRow[]>('/projects'));
  const warranties = useLoad(() => api<Array<{ id: string; projectId: string; status: string; startsAt: string; endsAt: string; maintenanceRecords?: Array<{ id: string; title: string; status: string }> }>>('/warranties'));
  const [actionError, setActionError] = useState('');

  async function decide(id: string, decision: 'ACCEPTED' | 'REJECTED') {
    const confirmed =
      decision === 'ACCEPTED'
        ? await confirmKeys(confirm, t, 'confirm.acceptHandoverTitle', 'confirm.acceptHandoverBody', 'buttons.accept')
        : await confirmKeys(confirm, t, 'confirm.rejectHandoverTitle', 'confirm.rejectHandoverBody', 'buttons.reject', true);
    if (!confirmed) return;
    setActionError('');
    try {
      await api(`/handover/${id}/client-decision`, { method: 'POST', body: JSON.stringify({ decision }) });
      handovers.reload();
    } catch (err) {
      setActionError(tError(err, 'common.actionFailed'));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader icon={<HandoverIcon />} title={t('pages.handover')} />
      {handovers.error || projects.error ? <ErrorText text={t('common.failedToLoad')} /> : null}
      {actionError ? <ErrorText text={actionError} /> : null}
      {!handovers.data && !handovers.error ? <p>{t('common.loading')}</p> : null}
      {handovers.data?.length === 0 ? <EmptyState text={t('empty.noHandover')} /> : null}
      {(warranties.data ?? []).map((row) => {
        const project = (projects.data ?? []).find((item) => item.id === row.projectId);
        return (
          <Card key={row.id}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <h2 className="text-xl font-semibold">{t('pages.warranty')}: {project?.name ?? t('pages.handover')}</h2>
              <StatusBadge status={row.status} />
            </div>
            <p className="mt-2 text-base text-stone-700">
              {formatDate(row.startsAt, locale)} → {formatDate(row.endsAt, locale)}
            </p>
            {(row.maintenanceRecords ?? []).map((item) => (
              <p key={item.id} className="mt-1 text-base text-stone-700">
                {item.title} · {item.status}
              </p>
            ))}
          </Card>
        );
      })}
      <div className="space-y-3">
        {(handovers.data ?? []).map((row) => {
          const project = (projects.data ?? []).find((item) => item.id === row.projectId);
          return (
            <Card key={row.id}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <h2 className="text-xl font-semibold">{project?.name ?? t('pages.handover')}</h2>
                <StatusBadge status={row.status} />
              </div>
              {row.status === 'PENDING_CLIENT_ACCEPTANCE' ? (
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <PrimaryButton onClick={() => decide(row.id, 'ACCEPTED')}>{t('buttons.accept')}</PrimaryButton>
                  <SecondaryButton onClick={() => decide(row.id, 'REJECTED')}>{t('buttons.reject')}</SecondaryButton>
                </div>
              ) : null}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
