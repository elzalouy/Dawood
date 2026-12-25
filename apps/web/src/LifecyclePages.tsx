import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api, apiDownload, apiUpload } from './api';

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
  const [rows, setRows] = useState<any[] | null>(null);
  const [error, setError] = useState('');
  const reload = () =>
    api<any[]>(path)
      .then(setRows)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load'));
  useEffect(() => {
    void reload();
  }, [path]);
  return { rows, error, setError, reload };
}

function Field({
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
    <label className="block text-sm">
      {label}
      <input className="mt-1 w-full border rounded px-3 py-2" type={type} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="bg-white rounded-xl p-4 shadow-sm space-y-3">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Rows({ rows }: { rows: any[] | null }) {
  if (!rows) return <p>Loading…</p>;
  if (rows.length === 0) return <p className="text-stone-600">No records in the database yet.</p>;
  return <pre className="bg-stone-50 rounded-xl p-4 overflow-auto text-sm">{JSON.stringify(rows, null, 2)}</pre>;
}

export function LeadsPage({ user }: { user: User }) {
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
      setError(err instanceof Error ? err.message : 'Create failed');
    }
  }
  async function convert(id: string) {
    try {
      await api(`/leads/${id}/convert`, { method: 'POST' });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Convert failed');
    }
  }
  async function qualify(id: string) {
    try {
      await api(`/leads/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'CONTACTED' }) });
      await api(`/leads/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'QUALIFIED' }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status failed');
    }
  }
  if (user.role !== 'MANAGEMENT') return <p>Management only.</p>;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Leads</h1>
      {error ? <p className="text-red-700">{error}</p> : null}
      <Box title="Create lead">
        <form onSubmit={create} className="grid gap-3 md:grid-cols-3">
          <Field label="Full name" value={fullName} onChange={setFullName} />
          <Field label="Phone" value={phone} onChange={setPhone} />
          <Field label="Site address" value={siteAddress} onChange={setSiteAddress} />
          <button className="bg-stone-900 text-white rounded px-3 py-2">Save lead</button>
        </form>
      </Box>
      <div className="space-y-2">
        {(rows ?? []).map((lead) => (
          <div key={lead.id} className="bg-white rounded-xl p-3 shadow-sm flex justify-between gap-3">
            <div>
              <div className="font-medium">{lead.fullName}</div>
              <div className="text-sm text-stone-600">{lead.status} · {lead.phone}</div>
            </div>
            <div className="flex gap-2">
              {lead.status === 'NEW' ? <button className="underline text-sm" onClick={() => qualify(lead.id)}>Qualify</button> : null}
              {['QUALIFIED', 'SITE_VISIT_SCHEDULED', 'SITE_VISIT_COMPLETED'].includes(lead.status) ? (
                <button className="underline text-sm" onClick={() => convert(lead.id)}>Convert</button>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PropertiesPage({ user }: { user: User }) {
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
      setError(err instanceof Error ? err.message : 'Create failed');
    }
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Properties</h1>
      {error ? <p className="text-red-700">{error}</p> : null}
      {user.role === 'MANAGEMENT' ? (
        <Box title="Create property">
          <form onSubmit={create} className="grid gap-3 md:grid-cols-3">
            <label className="block text-sm">
              Customer
              <select className="mt-1 w-full border rounded px-3 py-2" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">Select customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.fullName}</option>
                ))}
              </select>
            </label>
            <Field label="Name" value={name} onChange={setName} />
            <Field label="Address" value={address} onChange={setAddress} />
            <button className="bg-stone-900 text-white rounded px-3 py-2">Save property</button>
          </form>
        </Box>
      ) : null}
      <Rows rows={rows} />
    </div>
  );
}

export function InspectionsPage({ user }: { user: User }) {
  const { rows, error, setError, reload } = useRows('/site-inspections');
  const [properties, setProperties] = useState<any[]>([]);
  const [propertyId, setPropertyId] = useState('');
  const [measurements, setMeasurements] = useState('');
  useEffect(() => {
    api<any[]>('/properties').then(setProperties).catch(() => undefined);
  }, []);
  const canWrite = ['MANAGEMENT', 'INTERIOR_DESIGN_ENGINEER', 'QUALITY_PROCUREMENT_ENGINEER'].includes(user.role);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api('/site-inspections', { method: 'POST', body: JSON.stringify({ propertyId }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed');
    }
  }
  async function complete(id: string) {
    try {
      await api(`/site-inspections/${id}/complete`, { method: 'POST', body: JSON.stringify({ measurements }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Complete failed');
    }
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Site inspections</h1>
      {error ? <p className="text-red-700">{error}</p> : null}
      {canWrite ? (
        <Box title="Schedule inspection">
          <form onSubmit={create} className="grid gap-3 md:grid-cols-2">
            <label className="block text-sm">
              Property
              <select className="mt-1 w-full border rounded px-3 py-2" value={propertyId} onChange={(e) => setPropertyId(e.target.value)}>
                <option value="">Select property</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </label>
            <Field label="Measurements for complete" value={measurements} onChange={setMeasurements} />
            <button className="bg-stone-900 text-white rounded px-3 py-2">Create inspection</button>
          </form>
        </Box>
      ) : null}
      {(rows ?? []).map((row) => (
        <div key={row.id} className="bg-white rounded-xl p-3 shadow-sm flex justify-between">
          <div>{row.status} · {row.propertyId}</div>
          {canWrite && row.status !== 'COMPLETED' ? <button className="underline text-sm" onClick={() => complete(row.id)}>Complete</button> : null}
        </div>
      ))}
    </div>
  );
}

export function DesignsPage({ user }: { user: User }) {
  const { rows, error, setError, reload } = useRows('/designs');
  const [properties, setProperties] = useState<any[]>([]);
  const [propertyId, setPropertyId] = useState('');
  const [title, setTitle] = useState('');
  useEffect(() => {
    api<any[]>('/properties').then(setProperties).catch(() => undefined);
  }, []);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api('/designs', { method: 'POST', body: JSON.stringify({ propertyId, title }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed');
    }
  }
  async function act(path: string, body?: object) {
    try {
      await api(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    }
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Designs</h1>
      {error ? <p className="text-red-700">{error}</p> : null}
      {user.role === 'INTERIOR_DESIGN_ENGINEER' ? (
        <Box title="Create design">
          <form onSubmit={create} className="grid gap-3 md:grid-cols-2">
            <label className="block text-sm">
              Property
              <select className="mt-1 w-full border rounded px-3 py-2" value={propertyId} onChange={(e) => setPropertyId(e.target.value)}>
                <option value="">Select property</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </label>
            <Field label="Title" value={title} onChange={setTitle} />
            <button className="bg-stone-900 text-white rounded px-3 py-2">Save design</button>
          </form>
        </Box>
      ) : null}
      {(rows ?? []).map((row) => (
        <div key={row.id} className="bg-white rounded-xl p-3 shadow-sm space-y-2">
          <div className="font-medium">{row.title} · {row.status}</div>
          {user.role !== 'CLIENT' && (row.status === 'DRAFT' || row.status === 'REVISION_REQUESTED') ? (
            <button className="underline text-sm" onClick={() => act(`/designs/${row.id}/submit-client`)}>Send to client</button>
          ) : null}
          {user.role === 'CLIENT' && row.status === 'PENDING_CLIENT_APPROVAL' ? (
            <div className="flex gap-3">
              <button className="underline text-sm" onClick={() => act(`/designs/${row.id}/client-decision`, { decision: 'APPROVED' })}>Approve</button>
              <button className="underline text-sm" onClick={() => act(`/designs/${row.id}/client-decision`, { decision: 'REJECTED' })}>Reject</button>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function QuotationsPage({ user }: { user: User }) {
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
      setError(err instanceof Error ? err.message : 'Load failed');
    }
  }
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      const created = await api<any>('/quotations', { method: 'POST', body: JSON.stringify({ designId }) });
      await reload();
      await open(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed');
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
      setError(err instanceof Error ? err.message : 'Line failed');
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
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  }
  async function send(id: string) {
    try {
      await api(`/quotations/${id}/send`, { method: 'POST' });
      await reload();
      await open(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Send failed');
    }
  }
  async function respond(id: string, decision: 'ACCEPTED' | 'REJECTED') {
    try {
      await api(`/quotations/${id}/client-response`, { method: 'POST', body: JSON.stringify({ decision }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Response failed');
    }
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Quotations / BOQ</h1>
      {error ? <p className="text-red-700">{error}</p> : null}
      {user.role === 'MANAGEMENT' ? (
        <Box title="Create draft quotation">
          <form onSubmit={create} className="flex gap-3">
            <select className="border rounded px-3 py-2" value={designId} onChange={(e) => setDesignId(e.target.value)}>
              <option value="">Approved design</option>
              {designs.filter((d) => d.status === 'APPROVED').map((d) => (
                <option key={d.id} value={d.id}>{d.title}</option>
              ))}
            </select>
            <button className="bg-stone-900 text-white rounded px-3 py-2">Create</button>
          </form>
        </Box>
      ) : null}
      {(rows ?? []).map((row) => (
        <div key={row.id} className="bg-white rounded-xl p-3 shadow-sm flex justify-between">
          <button className="text-left" onClick={() => open(row.id)}>
            {row.status} · {row.sellTotal?.amount} {row.sellTotal?.currency}
          </button>
          <div className="flex gap-2">
            {user.role === 'MANAGEMENT' && row.status === 'DRAFT' ? <button className="underline text-sm" onClick={() => send(row.id)}>Send</button> : null}
            {user.role === 'CLIENT' && row.status === 'SENT' ? (
              <>
                <button className="underline text-sm" onClick={() => respond(row.id, 'ACCEPTED')}>Accept</button>
                <button className="underline text-sm" onClick={() => respond(row.id, 'REJECTED')}>Reject</button>
              </>
            ) : null}
          </div>
        </div>
      ))}
      {selected ? (
        <Box title={`BOQ lines · ${selected.status}`}>
          <p className="text-sm">Sell total: {selected.sellTotal?.amount} {selected.sellTotal?.currency}</p>
          {user.role !== 'CLIENT' && selected.internalCost ? <p className="text-sm">Internal cost: {selected.internalCost.amount}</p> : null}
          {(selected.items ?? []).length === 0 ? <p className="text-stone-600">No BOQ lines yet.</p> : null}
          {(selected.items ?? []).map((item: any) => (
            <div key={item.id} className="border rounded-lg p-3 flex justify-between gap-3">
              <div>
                <div className="font-medium">{item.description}</div>
                <div className="text-sm text-stone-600">
                  {item.quantity} {item.unit} · sell {item.unitSell?.amount}
                  {item.unitCost ? ` · cost ${item.unitCost.amount}` : ''}
                </div>
              </div>
              {user.role === 'MANAGEMENT' && selected.status === 'DRAFT' ? (
                <div className="flex gap-2">
                  <button className="underline text-sm" type="button" onClick={() => fillLine(item)}>Edit</button>
                  <button className="underline text-sm" type="button" onClick={() => deleteLine(item.id)}>Delete</button>
                </div>
              ) : null}
            </div>
          ))}
          {user.role === 'MANAGEMENT' && selected.status === 'DRAFT' ? (
            <form onSubmit={saveLine} className="grid gap-3 md:grid-cols-3">
              <Field label="Description" value={description} onChange={setDescription} />
              <Field label="Quantity" value={quantity} onChange={setQuantity} />
              <Field label="Unit" value={unit} onChange={setUnit} />
              <Field label="Unit sell" value={unitSell} onChange={setUnitSell} />
              <Field label="Unit cost" value={unitCost} onChange={setUnitCost} />
              <button className="bg-stone-900 text-white rounded px-3 py-2">{editingId ? 'Save line' : 'Add line'}</button>
            </form>
          ) : null}
        </Box>
      ) : null}
    </div>
  );
}

export function ContractsPage({ user }: { user: User }) {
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
      setError(err instanceof Error ? err.message : 'Action failed');
    }
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Contracts</h1>
      {error ? <p className="text-red-700">{error}</p> : null}
      {user.role === 'MANAGEMENT' ? (
        <Box title="Create contract from accepted quotation">
          <form onSubmit={(e) => { e.preventDefault(); void act('/contracts', { quotationId }); }} className="flex gap-3">
            <select className="border rounded px-3 py-2" value={quotationId} onChange={(e) => setQuotationId(e.target.value)}>
              <option value="">Accepted quotation</option>
              {quotations.filter((q) => q.status === 'ACCEPTED').map((q) => (
                <option key={q.id} value={q.id}>{q.id.slice(0, 8)} · {q.sellTotal?.amount}</option>
              ))}
            </select>
            <button className="bg-stone-900 text-white rounded px-3 py-2">Create</button>
          </form>
        </Box>
      ) : null}
      {(rows ?? []).map((row) => (
        <div key={row.id} className="bg-white rounded-xl p-3 shadow-sm space-y-2">
          <div>{row.status} · {row.totalAmount?.amount ?? row.totalAmount}</div>
          {user.role === 'MANAGEMENT' && row.status === 'DRAFT' ? (
            <div className="grid gap-2 md:grid-cols-2">
              <Field label="Scope" value={scopeSummary} onChange={setScopeSummary} />
              <Field label="Payment schedule" value={paymentSchedule} onChange={setPaymentSchedule} />
              <button className="underline text-sm" onClick={() => act(`/contracts/${row.id}/prepare`, { scopeSummary, paymentSchedule })}>Prepare</button>
              <button className="underline text-sm" onClick={() => act(`/contracts/${row.id}/submit`)}>Submit</button>
            </div>
          ) : null}
          {user.role === 'MANAGEMENT' && row.status === 'PENDING_APPROVAL' ? <button className="underline text-sm" onClick={() => act(`/contracts/${row.id}/approve`)}>Approve</button> : null}
          {user.role === 'MANAGEMENT' && row.status === 'APPROVED' ? <button className="underline text-sm" onClick={() => act(`/contracts/${row.id}/sign`)}>Record sign</button> : null}
          {user.role === 'FINANCE_ACCOUNTANT' && row.status === 'AWAITING_INITIAL_PAYMENT' ? (
            <div className="flex gap-2">
              <Field label="Initial payment" value={amount} onChange={setAmount} />
              <button className="underline text-sm" onClick={() => act(`/contracts/${row.id}/initial-payment`, { amount })}>Record payment</button>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function ProjectsPage({ user }: { user: User }) {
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
      setError(err instanceof Error ? err.message : 'Create failed');
    }
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Projects</h1>
      {error ? <p className="text-red-700">{error}</p> : null}
      {user.role === 'MANAGEMENT' ? (
        <Box title="Open project">
          <form onSubmit={create} className="grid gap-3 md:grid-cols-2">
            <select className="border rounded px-3 py-2" value={contractId} onChange={(e) => setContractId(e.target.value)}>
              <option value="">Ready contract</option>
              {contracts.filter((c) => c.status === 'READY_FOR_EXECUTION' || c.status === 'IN_PROGRESS').map((c) => (
                <option key={c.id} value={c.id}>{c.id.slice(0, 8)} · {c.status}</option>
              ))}
            </select>
            <Field label="Project name" value={name} onChange={setName} />
            <button className="bg-stone-900 text-white rounded px-3 py-2">Open project</button>
          </form>
        </Box>
      ) : null}
      <Rows rows={rows} />
    </div>
  );
}

export function WorkItemsPage({ user }: { user: User }) {
  const { rows, error, setError, reload } = useRows('/work-items');
  const [projects, setProjects] = useState<any[]>([]);
  const [projectId, setProjectId] = useState('');
  const [title, setTitle] = useState('');
  const [workerId, setWorkerId] = useState('');
  useEffect(() => {
    api<any[]>('/projects').then(setProjects).catch(() => undefined);
  }, []);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api('/work-items', { method: 'POST', body: JSON.stringify({ projectId, title }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed');
    }
  }
  async function assign(id: string) {
    try {
      await api(`/work-items/${id}/assign`, { method: 'POST', body: JSON.stringify({ userId: workerId }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assign failed');
    }
  }
  async function status(id: string, next: string) {
    try {
      await api(`/work-items/${id}/status`, { method: 'POST', body: JSON.stringify({ status: next }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status failed');
    }
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Work items</h1>
      {error ? <p className="text-red-700">{error}</p> : null}
      {user.role === 'MANAGEMENT' ? (
        <Box title="Create and assign">
          <form onSubmit={create} className="grid gap-3 md:grid-cols-2">
            <select className="border rounded px-3 py-2" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">Project</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <Field label="Title" value={title} onChange={setTitle} />
            <Field label="Worker user id" value={workerId} onChange={setWorkerId} />
            <button className="bg-stone-900 text-white rounded px-3 py-2">Create work item</button>
          </form>
        </Box>
      ) : null}
      {(rows ?? []).map((row) => (
        <div key={row.id} className="bg-white rounded-xl p-3 shadow-sm flex justify-between gap-3">
          <div>{row.title} · {row.status}</div>
          <div className="flex gap-2">
            {user.role === 'MANAGEMENT' ? <button className="underline text-sm" onClick={() => assign(row.id)}>Assign</button> : null}
            {user.role === 'MANAGEMENT' && row.status === 'APPROVED' ? <button className="underline text-sm" onClick={() => status(row.id, 'COMPLETED')}>Complete</button> : null}
            {user.role === 'EXECUTION_TEAM_WORKER' && row.status === 'READY' ? <button className="underline text-sm" onClick={() => status(row.id, 'IN_PROGRESS')}>Start</button> : null}
            {user.role === 'EXECUTION_TEAM_WORKER' && row.status === 'IN_PROGRESS' ? <button className="underline text-sm" onClick={() => status(row.id, 'PENDING_INSPECTION')}>Submit inspection</button> : null}
          </div>
        </div>
      ))}
    </div>
  );
}

export function DailyReportsPage({ user }: { user: User }) {
  const { rows, error, setError, reload } = useRows('/daily-reports');
  const [projects, setProjects] = useState<any[]>([]);
  const [projectId, setProjectId] = useState('');
  const [summary, setSummary] = useState('');
  useEffect(() => {
    api<any[]>('/projects').then(setProjects).catch(() => undefined);
  }, []);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api('/daily-reports', {
        method: 'POST',
        body: JSON.stringify({ projectId, reportDate: new Date().toISOString().slice(0, 10), summary }),
      });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    }
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Daily reports</h1>
      {error ? <p className="text-red-700">{error}</p> : null}
      {user.role === 'MANAGEMENT' || user.role === 'EXECUTION_TEAM_WORKER' ? (
        <Box title="Write daily report">
          <form onSubmit={create} className="grid gap-3 md:grid-cols-2">
            <select className="border rounded px-3 py-2" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">Project</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <Field label="Summary" value={summary} onChange={setSummary} />
            <button className="bg-stone-900 text-white rounded px-3 py-2">Save report</button>
          </form>
        </Box>
      ) : null}
      <Rows rows={rows} />
    </div>
  );
}

export function ProcurementPage({ user }: { user: User }) {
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
      purchases.setError(err instanceof Error ? err.message : 'Action failed');
    }
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Procurement, expenses, stock</h1>
      {purchases.error ? <p className="text-red-700">{purchases.error}</p> : null}
      {user.role === 'QUALITY_PROCUREMENT_ENGINEER' ? (
        <>
          <Box title="Create purchase">
            <button className="bg-stone-900 text-white rounded px-3 py-2" onClick={() => run('/procurement', { totalAmount: amount })}>Create draft purchase</button>
          </Box>
          <Box title="Create stock item">
            <div className="grid gap-3 md:grid-cols-3">
              <Field label="SKU" value={sku} onChange={setSku} />
              <Field label="Name" value={stockName} onChange={setStockName} />
              <Field label="Quantity" value={qty} onChange={setQty} />
              <button className="bg-stone-900 text-white rounded px-3 py-2" onClick={() => run('/stock', { sku, name: stockName, quantity: qty, unit: 'pcs' })}>Save stock</button>
            </div>
          </Box>
        </>
      ) : null}
      {user.role === 'QUALITY_PROCUREMENT_ENGINEER' || user.role === 'FINANCE_ACCOUNTANT' ? (
        <Box title="Create expense">
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Amount" value={amount} onChange={setAmount} />
            <Field label="Description" value={description} onChange={setDescription} />
            <button className="bg-stone-900 text-white rounded px-3 py-2" onClick={() => run('/expenses', { amount, description })}>Save expense</button>
          </div>
        </Box>
      ) : null}
      <h2 className="font-semibold">Purchases</h2>
      {(purchases.rows ?? []).map((row) => (
        <div key={row.id} className="bg-white rounded-xl p-3 shadow-sm flex justify-between">
          <div>{row.status} · {row.totalAmount}</div>
          <div className="flex gap-2">
            {user.role === 'QUALITY_PROCUREMENT_ENGINEER' && row.status === 'DRAFT' ? <button className="underline text-sm" onClick={() => run(`/procurement/${row.id}/submit`)}>Submit</button> : null}
            {(user.role === 'MANAGEMENT' || user.role === 'FINANCE_ACCOUNTANT') && row.status === 'PENDING_APPROVAL' ? <button className="underline text-sm" onClick={() => run(`/procurement/${row.id}/approve`)}>Approve</button> : null}
            {user.role === 'FINANCE_ACCOUNTANT' && row.status === 'APPROVED' ? <button className="underline text-sm" onClick={() => run(`/procurement/${row.id}/pay`)}>Pay</button> : null}
            {user.role === 'QUALITY_PROCUREMENT_ENGINEER' && row.status === 'ORDERED' ? <button className="underline text-sm" onClick={() => run(`/procurement/${row.id}/receive`, { sku, name: stockName, quantity: qty, unit: 'pcs' })}>Receive</button> : null}
          </div>
        </div>
      ))}
      <h2 className="font-semibold">Expenses</h2>
      {(expenses.rows ?? []).map((row) => (
        <div key={row.id} className="bg-white rounded-xl p-3 shadow-sm flex justify-between">
          <div>{row.status === 'ORDERED' ? 'PAID' : row.status} · {row.description} · {row.amount}</div>
          <div className="flex gap-2">
            {(user.role === 'QUALITY_PROCUREMENT_ENGINEER' || user.role === 'FINANCE_ACCOUNTANT') && row.status === 'DRAFT' ? <button className="underline text-sm" onClick={() => run(`/expenses/${row.id}/submit`)}>Submit</button> : null}
            {(user.role === 'MANAGEMENT' || user.role === 'FINANCE_ACCOUNTANT') && row.status === 'PENDING_APPROVAL' ? <button className="underline text-sm" onClick={() => run(`/expenses/${row.id}/approve`)}>Approve</button> : null}
            {user.role === 'FINANCE_ACCOUNTANT' && row.status === 'APPROVED' ? <button className="underline text-sm" onClick={() => run(`/expenses/${row.id}/pay`)}>Pay</button> : null}
          </div>
        </div>
      ))}
      <h2 className="font-semibold">Stock</h2>
      {(stock.rows ?? []).map((row) => (
        <div key={row.id} className="bg-white rounded-xl p-3 shadow-sm flex justify-between">
          <div>{row.sku} · {row.name} · {row.quantity} {row.unit}</div>
          {user.role === 'QUALITY_PROCUREMENT_ENGINEER' ? (
            <div className="flex gap-2">
              <button className="underline text-sm" onClick={() => run(`/stock/${row.id}/move`, { direction: 'IN', quantity: '1' })}>Receive 1</button>
              <button className="underline text-sm" onClick={() => run(`/stock/${row.id}/move`, { direction: 'OUT', quantity: '1' })}>Issue 1</button>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function QualityPage({ user }: { user: User }) {
  const { rows, error, setError, reload } = useRows('/quality-checks');
  const [workItems, setWorkItems] = useState<any[]>([]);
  const [workItemId, setWorkItemId] = useState('');
  useEffect(() => {
    if (user.role !== 'CLIENT') api<any[]>('/work-items').then(setWorkItems).catch(() => undefined);
  }, [user.role]);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api('/quality-checks', { method: 'POST', body: JSON.stringify({ workItemId }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed');
    }
  }
  async function decide(id: string, status: string) {
    try {
      await api(`/quality-checks/${id}/decide`, { method: 'POST', body: JSON.stringify({ status, clientVisible: true }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Decide failed');
    }
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Quality checks</h1>
      {error ? <p className="text-red-700">{error}</p> : null}
      {user.role === 'QUALITY_PROCUREMENT_ENGINEER' ? (
        <Box title="Create check">
          <form onSubmit={create} className="flex gap-3">
            <select className="border rounded px-3 py-2" value={workItemId} onChange={(e) => setWorkItemId(e.target.value)}>
              <option value="">Work item</option>
              {workItems.map((w) => <option key={w.id} value={w.id}>{w.title} · {w.status}</option>)}
            </select>
            <button className="bg-stone-900 text-white rounded px-3 py-2">Create</button>
          </form>
        </Box>
      ) : null}
      {(rows ?? []).map((row) => (
        <div key={row.id} className="bg-white rounded-xl p-3 shadow-sm flex justify-between">
          <div>{row.status}</div>
          {user.role === 'QUALITY_PROCUREMENT_ENGINEER' && row.status === 'PENDING' ? (
            <div className="flex gap-2">
              <button className="underline text-sm" onClick={() => decide(row.id, 'PASSED')}>Pass</button>
              <button className="underline text-sm" onClick={() => decide(row.id, 'FAILED')}>Fail</button>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function FinancePage({ user }: { user: User }) {
  const { rows, error, setError, reload } = useRows('/finance/transactions');
  const [amount, setAmount] = useState('100.00');
  async function post(event: FormEvent) {
    event.preventDefault();
    try {
      await api('/finance/transactions', { method: 'POST', body: JSON.stringify({ kind: 'PROGRESS', amount }) });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Post failed');
    }
  }
  async function reverse(id: string) {
    try {
      await api(`/finance/transactions/${id}/reverse`, { method: 'POST' });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reverse failed');
    }
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Finance</h1>
      {error ? <p className="text-red-700">{error}</p> : null}
      {user.role === 'FINANCE_ACCOUNTANT' ? (
        <Box title="Post transaction">
          <form onSubmit={post} className="flex gap-3">
            <Field label="Amount" value={amount} onChange={setAmount} />
            <button className="bg-stone-900 text-white rounded px-3 py-2">Post</button>
          </form>
        </Box>
      ) : null}
      {(rows ?? []).map((row) => (
        <div key={row.id} className="bg-white rounded-xl p-3 shadow-sm flex justify-between">
          <div>{row.kind} · {row.amount?.amount} · {row.status}</div>
          {user.role === 'FINANCE_ACCOUNTANT' && row.kind !== 'REVERSAL' ? <button className="underline text-sm" onClick={() => reverse(row.id)}>Reverse</button> : null}
        </div>
      ))}
    </div>
  );
}

export function ChangeOrdersPage({ user }: { user: User }) {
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
      setError(err instanceof Error ? err.message : 'Create failed');
    }
  }
  async function act(path: string, body?: object) {
    try {
      await api(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    }
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Change orders</h1>
      {error ? <p className="text-red-700">{error}</p> : null}
      {user.role === 'MANAGEMENT' ? (
        <Box title="Create change order">
          <form onSubmit={create} className="grid gap-3 md:grid-cols-3">
            <select className="border rounded px-3 py-2" value={contractId} onChange={(e) => setContractId(e.target.value)}>
              <option value="">Contract</option>
              {contracts.map((c) => <option key={c.id} value={c.id}>{c.id.slice(0, 8)}</option>)}
            </select>
            <Field label="Title" value={title} onChange={setTitle} />
            <Field label="Amount delta" value={amountDelta} onChange={setAmountDelta} />
            <button className="bg-stone-900 text-white rounded px-3 py-2">Save</button>
          </form>
        </Box>
      ) : null}
      {(rows ?? []).map((row) => (
        <div key={row.id} className="bg-white rounded-xl p-3 shadow-sm flex justify-between">
          <div>{row.title} · {row.status}</div>
          <div className="flex gap-2">
            {user.role === 'MANAGEMENT' && row.status === 'DRAFT' ? <button className="underline text-sm" onClick={() => act(`/change-orders/${row.id}/send`)}>Send</button> : null}
            {user.role === 'CLIENT' && row.status === 'PENDING_CLIENT' ? (
              <>
                <button className="underline text-sm" onClick={() => act(`/change-orders/${row.id}/client-response`, { decision: 'APPROVED' })}>Approve</button>
                <button className="underline text-sm" onClick={() => act(`/change-orders/${row.id}/client-response`, { decision: 'REJECTED' })}>Reject</button>
              </>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

export function HandoverPage({ user }: { user: User }) {
  const { rows, error, setError, reload } = useRows('/handover');
  const [projects, setProjects] = useState<any[]>([]);
  const [projectId, setProjectId] = useState('');
  useEffect(() => {
    if (user.role !== 'CLIENT') api<any[]>('/projects').then(setProjects).catch(() => undefined);
  }, [user.role]);
  async function act(path: string, body?: object) {
    try {
      await api(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    }
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Handover</h1>
      {error ? <p className="text-red-700">{error}</p> : null}
      {user.role === 'MANAGEMENT' ? (
        <Box title="Start handover">
          <div className="flex gap-3">
            <select className="border rounded px-3 py-2" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">Project</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <button className="bg-stone-900 text-white rounded px-3 py-2" onClick={() => act('/handover', { projectId })}>Start</button>
          </div>
        </Box>
      ) : null}
      {(rows ?? []).map((row) => (
        <div key={row.id} className="bg-white rounded-xl p-3 shadow-sm flex justify-between">
          <div>{row.status}</div>
          <div className="flex gap-2">
            {(user.role === 'MANAGEMENT' || user.role === 'QUALITY_PROCUREMENT_ENGINEER') && row.status === 'PENDING_INTERNAL_REVIEW' ? (
              <button className="underline text-sm" onClick={() => act(`/handover/${row.id}/internal-pass`)}>Internal pass</button>
            ) : null}
            {user.role === 'CLIENT' && row.status === 'PENDING_CLIENT_ACCEPTANCE' ? (
              <button className="underline text-sm" onClick={() => act(`/handover/${row.id}/client-decision`, { decision: 'ACCEPTED' })}>Accept</button>
            ) : null}
            {user.role === 'MANAGEMENT' && row.status === 'ACCEPTED' ? (
              <button className="underline text-sm" onClick={() => act(`/handover/${row.id}/complete`)}>Mark handed over</button>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

export function DocumentsPage({ user }: { user: User }) {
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
      setError(err instanceof Error ? err.message : 'Upload failed');
    }
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Documents</h1>
      {error ? <p className="text-red-700">{error}</p> : null}
      <Box title="Upload file">
        <form onSubmit={upload} className="grid gap-3 md:grid-cols-2">
          <label className="block text-sm">
            Property
            <select className="mt-1 w-full border rounded px-3 py-2" value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
              <option value="">Select property</option>
              {properties.map((row) => (
                <option key={row.id} value={row.id}>{row.name}</option>
              ))}
            </select>
          </label>
          <input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <button className="bg-stone-900 text-white rounded px-3 py-2">Upload</button>
        </form>
      </Box>
      {(rows ?? []).map((row) => (
        <div key={row.id} className="bg-white rounded-xl p-3 shadow-sm flex justify-between">
          <div>{row.fileName} · {row.sizeBytes} bytes</div>
          <button className="underline text-sm" onClick={() => apiDownload(`/documents/${row.id}/download`, row.fileName)}>Download</button>
        </div>
      ))}
    </div>
  );
}

export function SimpleListPage({ title, path }: { title: string; path: string }) {
  const { rows, error } = useRows(path);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {error ? <p className="text-red-700">{error}</p> : null}
      <Rows rows={rows} />
    </div>
  );
}
