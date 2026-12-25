import { useEffect, useState, type FormEvent } from 'react';
import {
  Boxes,
  Building2,
  Check,
  ClipboardCheck,
  ClipboardList,
  Download,
  FileText,
  FolderKanban,
  Hammer,
  HardHat,
  Package,
  Palette,
  Pencil,
  Plus,
  Receipt,
  Ruler,
  Save,
  ScrollText,
  Send,
  ShoppingCart,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { api, apiDownload, apiUpload } from './api';
import { useI18n } from './i18n';
import {
  ActionRow,
  Card,
  DangerButton,
  DataTable,
  EmptyState,
  ErrorBanner,
  Field,
  FileField,
  formatDate,
  formatMoney,
  LoadingState,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SelectField,
  shortId,
  StatusBadge,
} from './staff-ui';

type Role =
  | 'SUPER_ADMIN'
  | 'MANAGEMENT'
  | 'INTERIOR_DESIGN_ENGINEER'
  | 'QUALITY_PROCUREMENT_ENGINEER'
  | 'EXECUTION_TEAM_WORKER'
  | 'FINANCE_ACCOUNTANT'
  | 'CLIENT';

type User = { id: string; role: Role; clientId: string | null };

function useRows(path: string) {
  const { t } = useI18n();
  const [rows, setRows] = useState<any[] | null>(null);
  const [error, setError] = useState('');
  const reload = () =>
    api<any[]>(path)
      .then(setRows)
      .catch((err) => setError(err instanceof Error ? err.message : t('common.failedToLoad')));
  useEffect(() => {
    void reload();
  }, [path]);
  return { rows, error, setError, reload };
}

export function LeadsPage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows('/leads');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [siteAddress, setSiteAddress] = useState('');
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api('/leads', { method: 'POST', body: JSON.stringify({ fullName, phone, siteAddress }) });
      setFullName('');
      setPhone('');
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.createFailed'));
    }
  }
  async function convert(id: string) {
    try {
      await api(`/leads/${id}/convert`, { method: 'POST' });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  }
  async function qualify(id: string) {
    try {
      await api(`/leads/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'CONTACTED' }) });
      await api(`/leads/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'QUALIFIED' }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  }
  if (user.role !== 'MANAGEMENT') return <p>{t('common.managementOnly')}</p>;
  return (
    <div className="space-y-5">
      <PageHeader icon={ClipboardList} title={t('pages.leads')} help={t('app.tagline')} />
      <ErrorBanner message={error} />
      <Card title={t('pages.createLead')} icon={UserPlus}>
        <form onSubmit={create} className="grid gap-3 md:grid-cols-3">
          <Field label={t('common.fullName')} value={fullName} onChange={setFullName} />
          <Field label={t('common.phone')} value={phone} onChange={setPhone} />
          <Field label={t('common.siteAddress')} value={siteAddress} onChange={setSiteAddress} />
          <PrimaryButton icon={Save} type="submit">{t('buttons.saveLead')}</PrimaryButton>
        </form>
      </Card>
      <DataTable
        rows={rows}
        empty={t('empty.noLeads')}
        emptyIcon={ClipboardList}
        columns={[
          { header: t('common.fullName'), render: (lead) => <span className="font-medium">{lead.fullName}</span> },
          { header: t('common.phone'), render: (lead) => lead.phone ?? '—' },
          { header: t('common.siteAddress'), render: (lead) => lead.siteAddress ?? '—' },
          { header: t('pages.leads'), render: (lead) => <StatusBadge status={lead.status} /> },
          {
            header: t('buttons.save'),
            render: (lead) => (
              <ActionRow>
                {lead.status === 'NEW' ? (
                  <SecondaryButton icon={Check} type="button" onClick={() => qualify(lead.id)}>{t('buttons.qualify')}</SecondaryButton>
                ) : null}
                {['QUALIFIED', 'SITE_VISIT_SCHEDULED', 'SITE_VISIT_COMPLETED'].includes(lead.status) ? (
                  <SecondaryButton icon={UserPlus} type="button" onClick={() => convert(lead.id)}>{t('buttons.convert')}</SecondaryButton>
                ) : null}
              </ActionRow>
            ),
          },
        ]}
      />
    </div>
  );
}

export function PropertiesPage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows('/properties');
  const [customers, setCustomers] = useState<any[]>([]);
  const [customerId, setCustomerId] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  useEffect(() => {
    if (user.role === 'MANAGEMENT') api<any[]>('/customers').then(setCustomers).catch(() => undefined);
  }, [user.role]);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api('/properties', { method: 'POST', body: JSON.stringify({ customerId, name, address }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.createFailed'));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader icon={Building2} title={t('pages.properties')} help={t('app.tagline')} />
      <ErrorBanner message={error} />
      {user.role === 'MANAGEMENT' ? (
        <Card title={t('pages.createProperty')} icon={Plus}>
          <form onSubmit={create} className="grid gap-3 md:grid-cols-3">
            <SelectField label={t('common.customer')} value={customerId} onChange={setCustomerId}>
              <option value="">{t('common.selectCustomer')}</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.fullName}</option>
              ))}
            </SelectField>
            <Field label={t('common.name')} value={name} onChange={setName} />
            <Field label={t('common.address')} value={address} onChange={setAddress} />
            <PrimaryButton icon={Save} type="submit">{t('buttons.saveProperty')}</PrimaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t('empty.noProperties')}
        emptyIcon={Building2}
        columns={[
          { header: t('common.name'), render: (row) => <span className="font-medium">{row.name}</span> },
          { header: t('common.address'), render: (row) => row.address ?? '—' },
          { header: t('common.property'), render: (row) => row.city ?? '—' },
        ]}
      />
    </div>
  );
}

export function InspectionsPage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows('/site-inspections');
  const [properties, setProperties] = useState<any[]>([]);
  const [propertyId, setPropertyId] = useState('');
  const [measurements, setMeasurements] = useState('');
  useEffect(() => {
    api<any[]>('/properties').then(setProperties).catch(() => undefined);
  }, []);
  const canWrite = ['MANAGEMENT', 'INTERIOR_DESIGN_ENGINEER', 'QUALITY_PROCUREMENT_ENGINEER'].includes(user.role);
  const propertyName = (id: string) => properties.find((p) => p.id === id)?.name ?? shortId(id);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api('/site-inspections', { method: 'POST', body: JSON.stringify({ propertyId }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.createFailed'));
    }
  }
  async function complete(id: string) {
    try {
      await api(`/site-inspections/${id}/complete`, { method: 'POST', body: JSON.stringify({ measurements }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader icon={Ruler} title={t('pages.siteInspections')} help={t('app.tagline')} />
      <ErrorBanner message={error} />
      {canWrite ? (
        <Card title={t('pages.scheduleInspection')} icon={Plus}>
          <form onSubmit={create} className="grid gap-3 md:grid-cols-2">
            <SelectField label={t('common.property')} value={propertyId} onChange={setPropertyId}>
              <option value="">{t('common.selectProperty')}</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </SelectField>
            <Field label={t('common.summary')} value={measurements} onChange={setMeasurements} />
            <PrimaryButton icon={Plus} type="submit">{t('buttons.createInspection')}</PrimaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t('empty.noInspections')}
        emptyIcon={Ruler}
        columns={[
          { header: t('common.property'), render: (row) => propertyName(row.propertyId) },
          { header: t('pages.siteInspections'), render: (row) => <StatusBadge status={row.status} /> },
          { header: t('common.summary'), render: (row) => row.measurements ?? '—' },
          {
            header: t('buttons.complete'),
            render: (row) =>
              canWrite && row.status !== 'COMPLETED' ? (
                <SecondaryButton icon={Check} type="button" onClick={() => complete(row.id)}>{t('buttons.complete')}</SecondaryButton>
              ) : (
                '—'
              ),
          },
        ]}
      />
    </div>
  );
}

export function DesignsPage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows('/designs');
  const [properties, setProperties] = useState<any[]>([]);
  const [propertyId, setPropertyId] = useState('');
  const [title, setTitle] = useState('');
  useEffect(() => {
    api<any[]>('/properties').then(setProperties).catch(() => undefined);
  }, []);
  const propertyName = (id: string) => properties.find((p) => p.id === id)?.name ?? shortId(id);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api('/designs', { method: 'POST', body: JSON.stringify({ propertyId, title }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.createFailed'));
    }
  }
  async function act(path: string, body?: object) {
    try {
      await api(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader icon={Palette} title={t('pages.designs')} help={t('app.tagline')} />
      <ErrorBanner message={error} />
      {user.role === 'INTERIOR_DESIGN_ENGINEER' ? (
        <Card title={t('pages.createDesign')} icon={Plus}>
          <form onSubmit={create} className="grid gap-3 md:grid-cols-2">
            <SelectField label={t('common.property')} value={propertyId} onChange={setPropertyId}>
              <option value="">{t('common.selectProperty')}</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </SelectField>
            <Field label={t('common.title')} value={title} onChange={setTitle} />
            <PrimaryButton icon={Save} type="submit">{t('buttons.saveDesign')}</PrimaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t('empty.noDesigns')}
        emptyIcon={Palette}
        columns={[
          { header: t('common.title'), render: (row) => <span className="font-medium">{row.title}</span> },
          { header: t('common.property'), render: (row) => propertyName(row.propertyId) },
          { header: t('pages.designs'), render: (row) => <StatusBadge status={row.status} /> },
          {
            header: t('buttons.send'),
            render: (row) => (
              <ActionRow>
                {user.role !== 'CLIENT' && (row.status === 'DRAFT' || row.status === 'REVISION_REQUESTED') ? (
                  <SecondaryButton icon={Send} type="button" onClick={() => act(`/designs/${row.id}/submit-client`)}>{t('buttons.sendToClient')}</SecondaryButton>
                ) : null}
                {user.role === 'CLIENT' && row.status === 'PENDING_CLIENT_APPROVAL' ? (
                  <>
                    <SecondaryButton icon={Check} type="button" onClick={() => act(`/designs/${row.id}/client-decision`, { decision: 'APPROVED' })}>{t('buttons.approve')}</SecondaryButton>
                    <DangerButton icon={X} type="button" onClick={() => act(`/designs/${row.id}/client-decision`, { decision: 'REJECTED' })}>{t('buttons.reject')}</DangerButton>
                  </>
                ) : null}
              </ActionRow>
            ),
          },
        ]}
      />
    </div>
  );
}

export function QuotationsPage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows('/quotations');
  const [designs, setDesigns] = useState<any[]>([]);
  const [designId, setDesignId] = useState('');
  const [selected, setSelected] = useState<any | null>(null);
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('m2');
  const [unitSell, setUnitSell] = useState('');
  const [unitCost, setUnitCost] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  useEffect(() => {
    if (user.role === 'MANAGEMENT') api<any[]>('/designs').then(setDesigns).catch(() => undefined);
  }, [user.role]);
  async function open(id: string) {
    try {
      setSelected(await api(`/quotations/${id}`));
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.failedToLoad'));
    }
  }
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      const created = await api<any>('/quotations', { method: 'POST', body: JSON.stringify({ designId }) });
      await reload();
      await open(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.createFailed'));
    }
  }
  function fillLine(item: any) {
    setEditingId(item.id);
    setDescription(item.description);
    setQuantity(String(item.quantity));
    setUnit(item.unit);
    setUnitSell(item.unitSell?.amount ?? '');
    setUnitCost(item.unitCost?.amount ?? '');
  }
  function clearLine() {
    setEditingId(null);
    setDescription('');
    setQuantity('1');
    setUnit('m2');
    setUnitSell('');
    setUnitCost('');
  }
  async function saveLine(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    const body = JSON.stringify({ description, quantity, unit, unitSell, unitCost });
    try {
      const updated = editingId
        ? await api(`/quotations/${selected.id}/items/${editingId}`, { method: 'PATCH', body })
        : await api(`/quotations/${selected.id}/items`, { method: 'POST', body });
      setSelected(updated);
      clearLine();
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  }
  async function deleteLine(itemId: string) {
    if (!selected) return;
    try {
      const updated = await api(`/quotations/${selected.id}/items/${itemId}`, { method: 'DELETE' });
      setSelected(updated);
      if (editingId === itemId) clearLine();
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  }
  async function send(id: string) {
    try {
      await api(`/quotations/${id}/send`, { method: 'POST' });
      await reload();
      await open(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  }
  async function respond(id: string, decision: 'ACCEPTED' | 'REJECTED') {
    try {
      await api(`/quotations/${id}/client-response`, { method: 'POST', body: JSON.stringify({ decision }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader icon={Receipt} title={t('pages.quotationsBoq')} help={t('app.tagline')} />
      <ErrorBanner message={error} />
      {user.role === 'MANAGEMENT' ? (
        <Card title={t('pages.createDraftQuotation')} icon={Plus}>
          <form onSubmit={create} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <SelectField label={t('pages.designs')} value={designId} onChange={setDesignId}>
                <option value="">{t('pages.designs')}</option>
                {designs.filter((d) => d.status === 'APPROVED').map((d) => (
                  <option key={d.id} value={d.id}>{d.title}</option>
                ))}
              </SelectField>
            </div>
            <PrimaryButton icon={Plus} type="submit">{t('buttons.create')}</PrimaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t('empty.noQuotations')}
        emptyIcon={Receipt}
        columns={[
          {
            header: t('pages.quotationsBoq'),
            render: (row) => (
              <button className="font-medium underline-offset-2 hover:underline" type="button" onClick={() => open(row.id)}>
                {shortId(row.id)}
              </button>
            ),
          },
          { header: t('pages.quotationsBoq'), render: (row) => <StatusBadge status={row.status} /> },
          { header: t('common.amount'), render: (row) => formatMoney(row.sellTotal) },
          {
            header: t('buttons.send'),
            render: (row) => (
              <ActionRow>
                {user.role === 'MANAGEMENT' && row.status === 'DRAFT' ? (
                  <SecondaryButton icon={Send} type="button" onClick={() => send(row.id)}>{t('buttons.send')}</SecondaryButton>
                ) : null}
                {user.role === 'CLIENT' && row.status === 'SENT' ? (
                  <>
                    <SecondaryButton icon={Check} type="button" onClick={() => respond(row.id, 'ACCEPTED')}>{t('buttons.accept')}</SecondaryButton>
                    <DangerButton icon={X} type="button" onClick={() => respond(row.id, 'REJECTED')}>{t('buttons.reject')}</DangerButton>
                  </>
                ) : null}
              </ActionRow>
            ),
          },
        ]}
      />
      {selected ? (
        <Card title={`${t('pages.quotationsBoq')} · ${shortId(selected.id)}`} icon={Receipt}>
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={selected.status} />
            <p className="text-sm">{t('common.amount')}: {formatMoney(selected.sellTotal)}</p>
            {user.role !== 'CLIENT' && selected.internalCost ? (
              <p className="text-sm">{formatMoney(selected.internalCost)}</p>
            ) : null}
          </div>
          {(selected.items ?? []).length === 0 ? <EmptyState title={t('empty.noBoqLines')} icon={Receipt} /> : null}
          <div className="space-y-2">
            {(selected.items ?? []).map((item: any) => (
              <div key={item.id} className="flex flex-col justify-between gap-3 rounded-xl border border-[#e4d9c8] p-3 sm:flex-row">
                <div>
                  <div className="font-medium">{item.description}</div>
                  <div className="text-sm text-[#6b6560]">
                    {item.quantity} {item.unit} · {formatMoney(item.unitSell)}
                    {item.unitCost ? ` · ${formatMoney(item.unitCost)}` : ''}
                  </div>
                </div>
                {user.role === 'MANAGEMENT' && selected.status === 'DRAFT' ? (
                  <ActionRow>
                    <SecondaryButton icon={Pencil} type="button" onClick={() => fillLine(item)}>{t('buttons.edit')}</SecondaryButton>
                    <DangerButton icon={Trash2} type="button" onClick={() => deleteLine(item.id)}>{t('buttons.delete')}</DangerButton>
                  </ActionRow>
                ) : null}
              </div>
            ))}
          </div>
          {user.role === 'MANAGEMENT' && selected.status === 'DRAFT' ? (
            <form onSubmit={saveLine} className="grid gap-3 md:grid-cols-3">
              <Field label={t('common.description')} value={description} onChange={setDescription} />
              <Field label={t('common.quantity')} value={quantity} onChange={setQuantity} />
              <Field label={t('common.unit')} value={unit} onChange={setUnit} />
              <Field label={t('common.amount')} value={unitSell} onChange={setUnitSell} />
              <Field label={t('common.amount')} value={unitCost} onChange={setUnitCost} />
              <PrimaryButton icon={Save} type="submit">{editingId ? t('buttons.saveLine') : t('buttons.addLine')}</PrimaryButton>
            </form>
          ) : null}
        </Card>
      ) : null}
    </div>
  );
}

export function ContractsPage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows('/contracts');
  const [quotations, setQuotations] = useState<any[]>([]);
  const [quotationId, setQuotationId] = useState('');
  const [scopeSummary, setScopeSummary] = useState('Finishing works');
  const [paymentSchedule, setPaymentSchedule] = useState('30% initial, 70% on handover');
  const [amount, setAmount] = useState('1000.00');
  useEffect(() => {
    if (user.role !== 'CLIENT') api<any[]>('/quotations').then(setQuotations).catch(() => undefined);
  }, [user.role]);
  async function act(path: string, body?: object) {
    try {
      await api(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader icon={ScrollText} title={t('pages.contracts')} help={t('app.tagline')} />
      <ErrorBanner message={error} />
      {user.role === 'MANAGEMENT' ? (
        <Card title={t('pages.createContract')} icon={Plus}>
          <form onSubmit={(e) => { e.preventDefault(); void act('/contracts', { quotationId }); }} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <SelectField label={t('pages.quotationsBoq')} value={quotationId} onChange={setQuotationId}>
                <option value="">{t('pages.quotationsBoq')}</option>
                {quotations.filter((q) => q.status === 'ACCEPTED').map((q) => (
                  <option key={q.id} value={q.id}>{shortId(q.id)} · {formatMoney(q.sellTotal)}</option>
                ))}
              </SelectField>
            </div>
            <PrimaryButton icon={Plus} type="submit">{t('buttons.create')}</PrimaryButton>
          </form>
        </Card>
      ) : null}
      {(rows ?? null) == null ? <LoadingState /> : null}
      {rows && rows.length === 0 ? <EmptyState title={t('empty.noContracts')} icon={ScrollText} /> : null}
      <div className="space-y-3">
        {(rows ?? []).map((row) => (
          <Card key={row.id}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="font-medium">{shortId(row.id)}</div>
                <div className="text-sm text-[#6b6560]">{formatMoney(row.totalAmount)}</div>
              </div>
              <StatusBadge status={row.status} />
            </div>
            {user.role === 'MANAGEMENT' && row.status === 'DRAFT' ? (
              <div className="grid gap-3 md:grid-cols-2">
                <Field label={t('common.summary')} value={scopeSummary} onChange={setScopeSummary} />
                <Field label={t('common.description')} value={paymentSchedule} onChange={setPaymentSchedule} />
                <SecondaryButton icon={Pencil} type="button" onClick={() => act(`/contracts/${row.id}/prepare`, { scopeSummary, paymentSchedule })}>{t('buttons.prepare')}</SecondaryButton>
                <SecondaryButton icon={Send} type="button" onClick={() => act(`/contracts/${row.id}/submit`)}>{t('buttons.submit')}</SecondaryButton>
              </div>
            ) : null}
            {user.role === 'MANAGEMENT' && row.status === 'PENDING_APPROVAL' ? (
              <SecondaryButton icon={Check} type="button" onClick={() => act(`/contracts/${row.id}/approve`)}>{t('buttons.approve')}</SecondaryButton>
            ) : null}
            {user.role === 'MANAGEMENT' && row.status === 'APPROVED' ? (
              <SecondaryButton icon={Check} type="button" onClick={() => act(`/contracts/${row.id}/sign`)}>{t('buttons.recordSign')}</SecondaryButton>
            ) : null}
            {user.role === 'FINANCE_ACCOUNTANT' && row.status === 'AWAITING_INITIAL_PAYMENT' ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <Field label={t('common.amount')} value={amount} onChange={setAmount} />
                <SecondaryButton icon={Wallet} type="button" onClick={() => act(`/contracts/${row.id}/initial-payment`, { amount })}>{t('buttons.recordPayment')}</SecondaryButton>
              </div>
            ) : null}
          </Card>
        ))}
      </div>
    </div>
  );
}

export function ProjectsPage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows('/projects');
  const [contracts, setContracts] = useState<any[]>([]);
  const [contractId, setContractId] = useState('');
  const [name, setName] = useState('');
  useEffect(() => {
    if (user.role === 'MANAGEMENT') api<any[]>('/contracts').then(setContracts).catch(() => undefined);
  }, [user.role]);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api('/projects', { method: 'POST', body: JSON.stringify({ contractId, name }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.createFailed'));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader icon={FolderKanban} title={t('pages.projects')} help={t('app.tagline')} />
      <ErrorBanner message={error} />
      {user.role === 'MANAGEMENT' ? (
        <Card title={t('pages.openProject')} icon={Plus}>
          <form onSubmit={create} className="grid gap-3 md:grid-cols-2">
            <SelectField label={t('pages.contracts')} value={contractId} onChange={setContractId}>
              <option value="">{t('pages.contracts')}</option>
              {contracts.filter((c) => c.status === 'READY_FOR_EXECUTION' || c.status === 'IN_PROGRESS').map((c) => (
                <option key={c.id} value={c.id}>{shortId(c.id)} · {c.status}</option>
              ))}
            </SelectField>
            <Field label={t('common.name')} value={name} onChange={setName} />
            <PrimaryButton icon={Plus} type="submit">{t('buttons.openProject')}</PrimaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t('empty.noProjects')}
        emptyIcon={FolderKanban}
        columns={[
          { header: t('common.name'), render: (row) => <span className="font-medium">{row.name}</span> },
          { header: t('pages.projects'), render: (row) => <StatusBadge status={row.status} /> },
          { header: t('pages.contracts'), render: (row) => shortId(row.contractId) },
        ]}
      />
    </div>
  );
}

export function WorkItemsPage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows('/work-items');
  const [projects, setProjects] = useState<any[]>([]);
  const [projectId, setProjectId] = useState('');
  const [title, setTitle] = useState('');
  const [workerId, setWorkerId] = useState('');
  useEffect(() => {
    api<any[]>('/projects').then(setProjects).catch(() => undefined);
  }, []);
  const projectName = (id: string) => projects.find((p) => p.id === id)?.name ?? shortId(id);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api('/work-items', { method: 'POST', body: JSON.stringify({ projectId, title }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.createFailed'));
    }
  }
  async function assign(id: string) {
    try {
      await api(`/work-items/${id}/assign`, { method: 'POST', body: JSON.stringify({ userId: workerId }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  }
  async function status(id: string, next: string) {
    try {
      await api(`/work-items/${id}/status`, { method: 'POST', body: JSON.stringify({ status: next }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader icon={Hammer} title={t('pages.workItems')} help={t('app.tagline')} />
      <ErrorBanner message={error} />
      {user.role === 'MANAGEMENT' ? (
        <Card title={t('pages.createAndAssign')} icon={Plus}>
          <form onSubmit={create} className="grid gap-3 md:grid-cols-2">
            <SelectField label={t('common.project')} value={projectId} onChange={setProjectId}>
              <option value="">{t('common.project')}</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </SelectField>
            <Field label={t('common.title')} value={title} onChange={setTitle} />
            <Field label={t('common.name')} value={workerId} onChange={setWorkerId} />
            <PrimaryButton icon={Plus} type="submit">{t('buttons.createWorkItem')}</PrimaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t('empty.noWorkItems')}
        emptyIcon={Hammer}
        columns={[
          { header: t('common.title'), render: (row) => <span className="font-medium">{row.title}</span> },
          { header: t('common.project'), render: (row) => projectName(row.projectId) },
          { header: t('pages.workItems'), render: (row) => <StatusBadge status={row.status} /> },
          {
            header: t('buttons.assign'),
            render: (row) => (
              <ActionRow>
                {user.role === 'MANAGEMENT' ? <SecondaryButton icon={UserPlus} type="button" onClick={() => assign(row.id)}>{t('buttons.assign')}</SecondaryButton> : null}
                {user.role === 'MANAGEMENT' && row.status === 'APPROVED' ? <SecondaryButton icon={Check} type="button" onClick={() => status(row.id, 'COMPLETED')}>{t('buttons.complete')}</SecondaryButton> : null}
                {user.role === 'EXECUTION_TEAM_WORKER' && row.status === 'READY' ? <SecondaryButton icon={Hammer} type="button" onClick={() => status(row.id, 'IN_PROGRESS')}>{t('buttons.start')}</SecondaryButton> : null}
                {user.role === 'EXECUTION_TEAM_WORKER' && row.status === 'IN_PROGRESS' ? <SecondaryButton icon={ClipboardCheck} type="button" onClick={() => status(row.id, 'PENDING_INSPECTION')}>{t('buttons.submitInspection')}</SecondaryButton> : null}
              </ActionRow>
            ),
          },
        ]}
      />
    </div>
  );
}

export function DailyReportsPage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows('/daily-reports');
  const [projects, setProjects] = useState<any[]>([]);
  const [projectId, setProjectId] = useState('');
  const [summary, setSummary] = useState('');
  useEffect(() => {
    api<any[]>('/projects').then(setProjects).catch(() => undefined);
  }, []);
  const projectName = (id: string) => projects.find((p) => p.id === id)?.name ?? shortId(id);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api('/daily-reports', {
        method: 'POST',
        body: JSON.stringify({ projectId, reportDate: new Date().toISOString().slice(0, 10), summary }),
      });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.saveFailed'));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader icon={FileText} title={t('pages.dailyReports')} help={t('app.tagline')} />
      <ErrorBanner message={error} />
      {user.role === 'MANAGEMENT' || user.role === 'EXECUTION_TEAM_WORKER' ? (
        <Card title={t('pages.writeDailyReport')} icon={Plus}>
          <form onSubmit={create} className="grid gap-3 md:grid-cols-2">
            <SelectField label={t('common.project')} value={projectId} onChange={setProjectId}>
              <option value="">{t('common.project')}</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </SelectField>
            <Field label={t('common.summary')} value={summary} onChange={setSummary} />
            <PrimaryButton icon={Save} type="submit">{t('buttons.saveReport')}</PrimaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t('empty.noDailyReports')}
        emptyIcon={FileText}
        columns={[
          { header: t('common.project'), render: (row) => projectName(row.projectId) },
          { header: t('common.summary'), render: (row) => row.summary ?? '—' },
          { header: t('pages.dailyReports'), render: (row) => formatDate(row.reportDate) },
        ]}
      />
    </div>
  );
}

export function ProcurementPage({ user }: { user: User }) {
  const { t } = useI18n();
  const purchases = useRows('/procurement');
  const expenses = useRows('/expenses');
  const stock = useRows('/stock');
  const [amount, setAmount] = useState('100.00');
  const [description, setDescription] = useState('Site expense');
  const [sku, setSku] = useState('PAINT-01');
  const [stockName, setStockName] = useState('Paint');
  const [qty, setQty] = useState('10');
  async function run(path: string, body?: object) {
    try {
      await api(path, { method: 'POST', body: body ? JSON.stringify(body) : '{}' });
      await Promise.all([purchases.reload(), expenses.reload(), stock.reload()]);
    } catch (err) {
      purchases.setError(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader icon={ShoppingCart} title={t('pages.procurement')} help={t('app.tagline')} />
      <ErrorBanner message={purchases.error} />
      {user.role === 'QUALITY_PROCUREMENT_ENGINEER' ? (
        <>
          <Card title={t('pages.createPurchase')} icon={Plus}>
            <PrimaryButton icon={Plus} type="button" onClick={() => run('/procurement', { totalAmount: amount })}>{t('buttons.createDraftPurchase')}</PrimaryButton>
          </Card>
          <Card title={t('pages.createStockItem')} icon={Boxes}>
            <div className="grid gap-3 md:grid-cols-3">
              <Field label="SKU" value={sku} onChange={setSku} />
              <Field label={t('common.name')} value={stockName} onChange={setStockName} />
              <Field label={t('common.quantity')} value={qty} onChange={setQty} />
              <PrimaryButton icon={Save} type="button" onClick={() => run('/stock', { sku, name: stockName, quantity: qty, unit: 'pcs' })}>{t('buttons.saveStock')}</PrimaryButton>
            </div>
          </Card>
        </>
      ) : null}
      {user.role === 'QUALITY_PROCUREMENT_ENGINEER' || user.role === 'FINANCE_ACCOUNTANT' ? (
        <Card title={t('pages.createExpense')} icon={Wallet}>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label={t('common.amount')} value={amount} onChange={setAmount} />
            <Field label={t('common.description')} value={description} onChange={setDescription} />
            <PrimaryButton icon={Save} type="button" onClick={() => run('/expenses', { amount, description })}>{t('buttons.saveExpense')}</PrimaryButton>
          </div>
        </Card>
      ) : null}
      <h2 className="text-base font-semibold">{t('pages.purchases')}</h2>
      <DataTable
        rows={purchases.rows}
        empty={t('empty.noPurchases')}
        emptyIcon={ShoppingCart}
        columns={[
          { header: t('pages.purchases'), render: (row) => <StatusBadge status={row.status} /> },
          { header: t('common.amount'), render: (row) => `${row.totalAmount ?? '—'} ${row.currency ?? ''}`.trim() },
          {
            header: t('buttons.submit'),
            render: (row) => (
              <ActionRow>
                {user.role === 'QUALITY_PROCUREMENT_ENGINEER' && row.status === 'DRAFT' ? <SecondaryButton icon={Send} type="button" onClick={() => run(`/procurement/${row.id}/submit`)}>{t('buttons.submit')}</SecondaryButton> : null}
                {(user.role === 'MANAGEMENT' || user.role === 'FINANCE_ACCOUNTANT') && row.status === 'PENDING_APPROVAL' ? <SecondaryButton icon={Check} type="button" onClick={() => run(`/procurement/${row.id}/approve`)}>{t('buttons.approve')}</SecondaryButton> : null}
                {user.role === 'FINANCE_ACCOUNTANT' && row.status === 'APPROVED' ? <SecondaryButton icon={Wallet} type="button" onClick={() => run(`/procurement/${row.id}/pay`)}>{t('buttons.pay')}</SecondaryButton> : null}
                {user.role === 'QUALITY_PROCUREMENT_ENGINEER' && row.status === 'ORDERED' ? <SecondaryButton icon={Package} type="button" onClick={() => run(`/procurement/${row.id}/receive`, { sku, name: stockName, quantity: qty, unit: 'pcs' })}>{t('buttons.receive')}</SecondaryButton> : null}
              </ActionRow>
            ),
          },
        ]}
      />
      <h2 className="text-base font-semibold">{t('pages.expenses')}</h2>
      <DataTable
        rows={expenses.rows}
        empty={t('empty.noExpenses')}
        emptyIcon={Wallet}
        columns={[
          { header: t('pages.expenses'), render: (row) => <StatusBadge status={row.status === 'ORDERED' ? 'PAID' : row.status} /> },
          { header: t('common.description'), render: (row) => row.description ?? '—' },
          { header: t('common.amount'), render: (row) => `${row.amount ?? '—'} ${row.currency ?? ''}`.trim() },
          {
            header: t('buttons.submit'),
            render: (row) => (
              <ActionRow>
                {(user.role === 'QUALITY_PROCUREMENT_ENGINEER' || user.role === 'FINANCE_ACCOUNTANT') && row.status === 'DRAFT' ? <SecondaryButton icon={Send} type="button" onClick={() => run(`/expenses/${row.id}/submit`)}>{t('buttons.submit')}</SecondaryButton> : null}
                {(user.role === 'MANAGEMENT' || user.role === 'FINANCE_ACCOUNTANT') && row.status === 'PENDING_APPROVAL' ? <SecondaryButton icon={Check} type="button" onClick={() => run(`/expenses/${row.id}/approve`)}>{t('buttons.approve')}</SecondaryButton> : null}
                {user.role === 'FINANCE_ACCOUNTANT' && row.status === 'APPROVED' ? <SecondaryButton icon={Wallet} type="button" onClick={() => run(`/expenses/${row.id}/pay`)}>{t('buttons.pay')}</SecondaryButton> : null}
              </ActionRow>
            ),
          },
        ]}
      />
      <h2 className="text-base font-semibold">{t('pages.stock')}</h2>
      <DataTable
        rows={stock.rows}
        empty={t('empty.noStock')}
        emptyIcon={Boxes}
        columns={[
          { header: 'SKU', render: (row) => row.sku },
          { header: t('common.name'), render: (row) => row.name },
          { header: t('common.quantity'), render: (row) => `${row.quantity} ${row.unit}` },
          {
            header: t('buttons.receive'),
            render: (row) =>
              user.role === 'QUALITY_PROCUREMENT_ENGINEER' ? (
                <ActionRow>
                  <SecondaryButton icon={Plus} type="button" onClick={() => run(`/stock/${row.id}/move`, { direction: 'IN', quantity: '1' })}>{t('buttons.receiveOne')}</SecondaryButton>
                  <SecondaryButton icon={Package} type="button" onClick={() => run(`/stock/${row.id}/move`, { direction: 'OUT', quantity: '1' })}>{t('buttons.issueOne')}</SecondaryButton>
                </ActionRow>
              ) : (
                '—'
              ),
          },
        ]}
      />
    </div>
  );
}

export function QualityPage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows('/quality-checks');
  const [workItems, setWorkItems] = useState<any[]>([]);
  const [workItemId, setWorkItemId] = useState('');
  useEffect(() => {
    if (user.role !== 'CLIENT') api<any[]>('/work-items').then(setWorkItems).catch(() => undefined);
  }, [user.role]);
  const workTitle = (id: string) => workItems.find((w) => w.id === id)?.title ?? shortId(id);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api('/quality-checks', { method: 'POST', body: JSON.stringify({ workItemId }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.createFailed'));
    }
  }
  async function decide(id: string, status: string) {
    try {
      await api(`/quality-checks/${id}/decide`, { method: 'POST', body: JSON.stringify({ status, clientVisible: true }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader icon={ClipboardCheck} title={t('pages.qualityChecks')} help={t('app.tagline')} />
      <ErrorBanner message={error} />
      {user.role === 'QUALITY_PROCUREMENT_ENGINEER' ? (
        <Card title={t('pages.createCheck')} icon={Plus}>
          <form onSubmit={create} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <SelectField label={t('pages.workItems')} value={workItemId} onChange={setWorkItemId}>
                <option value="">{t('pages.workItems')}</option>
                {workItems.map((w) => <option key={w.id} value={w.id}>{w.title} · {w.status}</option>)}
              </SelectField>
            </div>
            <PrimaryButton icon={Plus} type="submit">{t('buttons.create')}</PrimaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t('empty.noQualityChecks')}
        emptyIcon={ClipboardCheck}
        columns={[
          { header: t('pages.workItems'), render: (row) => workTitle(row.workItemId) },
          { header: t('pages.qualityChecks'), render: (row) => <StatusBadge status={row.status} /> },
          {
            header: t('buttons.pass'),
            render: (row) =>
              user.role === 'QUALITY_PROCUREMENT_ENGINEER' && row.status === 'PENDING' ? (
                <ActionRow>
                  <SecondaryButton icon={Check} type="button" onClick={() => decide(row.id, 'PASSED')}>{t('buttons.pass')}</SecondaryButton>
                  <DangerButton icon={X} type="button" onClick={() => decide(row.id, 'FAILED')}>{t('buttons.fail')}</DangerButton>
                </ActionRow>
              ) : (
                '—'
              ),
          },
        ]}
      />
    </div>
  );
}

export function FinancePage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows('/finance/transactions');
  const [amount, setAmount] = useState('100.00');
  async function post(event: FormEvent) {
    event.preventDefault();
    try {
      await api('/finance/transactions', { method: 'POST', body: JSON.stringify({ kind: 'PROGRESS', amount }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  }
  async function reverse(id: string) {
    try {
      await api(`/finance/transactions/${id}/reverse`, { method: 'POST' });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader icon={Wallet} title={t('pages.finance')} help={t('app.tagline')} />
      <ErrorBanner message={error} />
      {user.role === 'FINANCE_ACCOUNTANT' ? (
        <Card title={t('pages.postTransaction')} icon={Plus}>
          <form onSubmit={post} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field label={t('common.amount')} value={amount} onChange={setAmount} />
            <PrimaryButton icon={Save} type="submit">{t('buttons.post')}</PrimaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t('empty.noTransactions')}
        emptyIcon={Wallet}
        columns={[
          { header: t('pages.finance'), render: (row) => row.kind },
          { header: t('common.amount'), render: (row) => formatMoney(row.amount) },
          { header: t('pages.finance'), render: (row) => <StatusBadge status={row.status} /> },
          {
            header: t('buttons.reverse'),
            render: (row) =>
              user.role === 'FINANCE_ACCOUNTANT' && row.kind !== 'REVERSAL' ? (
                <SecondaryButton icon={X} type="button" onClick={() => reverse(row.id)}>{t('buttons.reverse')}</SecondaryButton>
              ) : (
                '—'
              ),
          },
        ]}
      />
    </div>
  );
}

export function ChangeOrdersPage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows('/change-orders');
  const [contracts, setContracts] = useState<any[]>([]);
  const [contractId, setContractId] = useState('');
  const [title, setTitle] = useState('');
  const [amountDelta, setAmountDelta] = useState('0');
  useEffect(() => {
    if (user.role !== 'CLIENT') api<any[]>('/contracts').then(setContracts).catch(() => undefined);
  }, [user.role]);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api('/change-orders', { method: 'POST', body: JSON.stringify({ contractId, title, amountDelta }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.createFailed'));
    }
  }
  async function act(path: string, body?: object) {
    try {
      await api(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader icon={Boxes} title={t('pages.changeOrders')} help={t('app.tagline')} />
      <ErrorBanner message={error} />
      {user.role === 'MANAGEMENT' ? (
        <Card title={t('pages.createChangeOrder')} icon={Plus}>
          <form onSubmit={create} className="grid gap-3 md:grid-cols-3">
            <SelectField label={t('pages.contracts')} value={contractId} onChange={setContractId}>
              <option value="">{t('pages.contracts')}</option>
              {contracts.map((c) => <option key={c.id} value={c.id}>{shortId(c.id)}</option>)}
            </SelectField>
            <Field label={t('common.title')} value={title} onChange={setTitle} />
            <Field label={t('common.amount')} value={amountDelta} onChange={setAmountDelta} />
            <PrimaryButton icon={Save} type="submit">{t('buttons.save')}</PrimaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t('empty.noChangeOrders')}
        emptyIcon={Boxes}
        columns={[
          { header: t('common.title'), render: (row) => <span className="font-medium">{row.title}</span> },
          { header: t('common.amount'), render: (row) => formatMoney(row.amountDelta) },
          { header: t('pages.changeOrders'), render: (row) => <StatusBadge status={row.status} /> },
          {
            header: t('buttons.send'),
            render: (row) => (
              <ActionRow>
                {user.role === 'MANAGEMENT' && row.status === 'DRAFT' ? <SecondaryButton icon={Send} type="button" onClick={() => act(`/change-orders/${row.id}/send`)}>{t('buttons.send')}</SecondaryButton> : null}
                {user.role === 'CLIENT' && row.status === 'PENDING_CLIENT' ? (
                  <>
                    <SecondaryButton icon={Check} type="button" onClick={() => act(`/change-orders/${row.id}/client-response`, { decision: 'APPROVED' })}>{t('buttons.approve')}</SecondaryButton>
                    <DangerButton icon={X} type="button" onClick={() => act(`/change-orders/${row.id}/client-response`, { decision: 'REJECTED' })}>{t('buttons.reject')}</DangerButton>
                  </>
                ) : null}
              </ActionRow>
            ),
          },
        ]}
      />
    </div>
  );
}

export function HandoverPage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows('/handover');
  const [projects, setProjects] = useState<any[]>([]);
  const [projectId, setProjectId] = useState('');
  useEffect(() => {
    if (user.role !== 'CLIENT') api<any[]>('/projects').then(setProjects).catch(() => undefined);
  }, [user.role]);
  const projectName = (id: string) => projects.find((p) => p.id === id)?.name ?? shortId(id);
  async function act(path: string, body?: object) {
    try {
      await api(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader icon={Package} title={t('pages.handover')} help={t('app.tagline')} />
      <ErrorBanner message={error} />
      {user.role === 'MANAGEMENT' ? (
        <Card title={t('pages.startHandover')} icon={Plus}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <SelectField label={t('common.project')} value={projectId} onChange={setProjectId}>
                <option value="">{t('common.project')}</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </SelectField>
            </div>
            <PrimaryButton icon={Plus} type="button" onClick={() => act('/handover', { projectId })}>{t('buttons.create')}</PrimaryButton>
          </div>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t('empty.noHandover')}
        emptyIcon={Package}
        columns={[
          { header: t('common.project'), render: (row) => projectName(row.projectId) },
          { header: t('pages.handover'), render: (row) => <StatusBadge status={row.status} /> },
          {
            header: t('buttons.approve'),
            render: (row) => (
              <ActionRow>
                {(user.role === 'MANAGEMENT' || user.role === 'QUALITY_PROCUREMENT_ENGINEER') && row.status === 'PENDING_INTERNAL_REVIEW' ? (
                  <SecondaryButton icon={Check} type="button" onClick={() => act(`/handover/${row.id}/internal-pass`)}>{t('buttons.internalPass')}</SecondaryButton>
                ) : null}
                {user.role === 'CLIENT' && row.status === 'PENDING_CLIENT_ACCEPTANCE' ? (
                  <SecondaryButton icon={Check} type="button" onClick={() => act(`/handover/${row.id}/client-decision`, { decision: 'ACCEPTED' })}>{t('buttons.accept')}</SecondaryButton>
                ) : null}
                {user.role === 'MANAGEMENT' && row.status === 'ACCEPTED' ? (
                  <SecondaryButton icon={Package} type="button" onClick={() => act(`/handover/${row.id}/complete`)}>{t('buttons.markHandedOver')}</SecondaryButton>
                ) : null}
              </ActionRow>
            ),
          },
        ]}
      />
    </div>
  );
}

export function DocumentsPage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows('/documents');
  const [properties, setProperties] = useState<any[]>([]);
  const [ownerId, setOwnerId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
    api<any[]>('/properties')
      .then(setProperties)
      .catch(() => undefined);
  }, []);
  async function upload(event: FormEvent) {
    event.preventDefault();
    if (!file || !ownerId) return;
    const property = properties.find((row) => row.id === ownerId);
    const form = new FormData();
    form.append('file', file);
    form.append('ownerType', 'property');
    form.append('ownerId', ownerId);
    const clientId = user.clientId ?? property?.clientId;
    if (clientId) form.append('clientId', clientId);
    try {
      await apiUpload('/documents', form);
      setFile(null);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader icon={FileText} title={t('pages.documents')} help={t('app.tagline')} />
      <ErrorBanner message={error} />
      <Card title={t('pages.uploadFile')} icon={Upload}>
        <form onSubmit={upload} className="grid gap-3 md:grid-cols-2">
          <SelectField label={t('common.property')} value={ownerId} onChange={setOwnerId}>
            <option value="">{t('common.selectProperty')}</option>
            {properties.map((row) => (
              <option key={row.id} value={row.id}>{row.name}</option>
            ))}
          </SelectField>
          <FileField label={t('pages.uploadFile')} onChange={setFile} />
          <PrimaryButton icon={Upload} type="submit">{t('buttons.upload')}</PrimaryButton>
        </form>
      </Card>
      <DataTable
        rows={rows}
        empty={t('empty.noDocuments')}
        emptyIcon={FileText}
        columns={[
          { header: t('common.name'), render: (row) => <span className="font-medium">{row.fileName}</span> },
          { header: t('common.quantity'), render: (row) => `${row.sizeBytes} B` },
          {
            header: t('buttons.download'),
            render: (row) => (
              <SecondaryButton icon={Download} type="button" onClick={() => apiDownload(`/documents/${row.id}/download`, row.fileName)}>
                {t('buttons.download')}
              </SecondaryButton>
            ),
          },
        ]}
      />
    </div>
  );
}

export function SimpleListPage({ kind }: { kind: 'customers' | 'workforce' | 'users' }) {
  const { t, tRole } = useI18n();
  const path = kind === 'customers' ? '/customers' : kind === 'workforce' ? '/workforce' : '/users';
  const { rows, error } = useRows(path);
  const title = kind === 'customers' ? t('nav.customers') : kind === 'workforce' ? t('nav.workforce') : t('nav.users');
  const icon = kind === 'customers' ? Users : kind === 'workforce' ? HardHat : Users;

  return (
    <div className="space-y-5">
      <PageHeader icon={icon} title={title} help={t('app.tagline')} />
      <ErrorBanner message={error} />
      {kind === 'customers' ? (
        <DataTable
          rows={rows}
          empty={t('empty.noCustomers')}
          emptyIcon={Users}
          columns={[
            { header: t('common.fullName'), render: (row) => <span className="font-medium">{row.fullName}</span> },
            { header: t('common.phone'), render: (row) => row.phone ?? '—' },
            { header: t('common.email'), render: (row) => row.email ?? '—' },
          ]}
        />
      ) : null}
      {kind === 'workforce' ? (
        <DataTable
          rows={rows}
          empty={t('empty.noWorkforce')}
          emptyIcon={HardHat}
          columns={[
            { header: t('common.fullName'), render: (row) => <span className="font-medium">{row.fullName}</span> },
            { header: t('common.name'), render: (row) => row.trade ?? '—' },
            { header: t('common.project'), render: (row) => String(row.assignments?.length ?? 0) },
            { header: t('common.amount'), render: (row) => (row.salaryAmount ? `${row.salaryAmount} ${row.salaryCurrency ?? ''}`.trim() : '—') },
          ]}
        />
      ) : null}
      {kind === 'users' ? (
        <DataTable
          rows={rows}
          empty={t('empty.noUsers')}
          emptyIcon={Users}
          columns={[
            { header: t('common.fullName'), render: (row) => <span className="font-medium">{row.fullName}</span> },
            { header: t('common.email'), render: (row) => row.email },
            { header: t('nav.users'), render: (row) => tRole(row.role) },
            { header: t('pages.dashboard'), render: (row) => (row.isActive ? t('status.OPEN') : t('status.CANCELLED')) },
          ]}
        />
      ) : null}
    </div>
  );
}
