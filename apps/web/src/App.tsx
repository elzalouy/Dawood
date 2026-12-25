import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { api, getToken, setToken } from './api';

type Role =
  | 'SUPER_ADMIN'
  | 'MANAGEMENT'
  | 'INTERIOR_DESIGN_ENGINEER'
  | 'QUALITY_PROCUREMENT_ENGINEER'
  | 'EXECUTION_TEAM_WORKER'
  | 'FINANCE_ACCOUNTANT'
  | 'CLIENT';

type AuthUserDto = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  clientId: string | null;
};

const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: 'Super Admin',
  MANAGEMENT: 'Management',
  INTERIOR_DESIGN_ENGINEER: 'Interior Design Engineer',
  QUALITY_PROCUREMENT_ENGINEER: 'Quality & Procurement Engineer',
  EXECUTION_TEAM_WORKER: 'Execution Team / Worker',
  FINANCE_ACCOUNTANT: 'Finance / Accountant',
  CLIENT: 'Client',
};

type Dashboard = {
  source: string;
  scope: string;
  counts: Record<string, number>;
};

export default function App() {
  const [user, setUser] = useState<AuthUserDto | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setReady(true);
      return;
    }
    api<AuthUserDto>('/auth/me')
      .then(setUser)
      .catch(() => setToken(null))
      .finally(() => setReady(true));
  }, []);

  if (!ready) return <div className="p-8">Loading…</div>;

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" /> : <LoginPage onLogin={setUser} />} />
      <Route
        path="/*"
        element={user ? <Shell user={user} onLogout={() => { setToken(null); setUser(null); }} /> : <Navigate to="/login" />}
      />
    </Routes>
  );
}

function LoginPage({ onLogin }: { onLogin: (user: AuthUserDto) => void }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('management@dawood.local');
  const [password, setPassword] = useState('DawoodLocal!2026');
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    try {
      const result = await api<{ accessToken: string; user: AuthUserDto }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(result.accessToken);
      onLogin(result.user);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-md bg-white rounded-2xl shadow p-8 space-y-4">
        <h1 className="text-2xl font-semibold">Dawood</h1>
        <p className="text-sm text-stone-600">Construction and interior finishing. Local sign-in.</p>
        <label className="block text-sm">
          Email
          <input className="mt-1 w-full border rounded px-3 py-2" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block text-sm">
          Password
          <input type="password" className="mt-1 w-full border rounded px-3 py-2" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <button className="w-full bg-stone-900 text-white rounded py-2">Sign in</button>
      </form>
    </div>
  );
}

function Shell({ user, onLogout }: { user: AuthUserDto; onLogout: () => void }) {
  const links = useMemo(() => navFor(user.role), [user.role]);
  return (
    <div className="min-h-screen grid grid-cols-[240px_1fr]">
      <aside className="bg-stone-900 text-stone-100 p-5 space-y-4">
        <div>
          <div className="text-lg font-semibold">Dawood</div>
          <div className="text-xs text-stone-400">{ROLE_LABELS[user.role]}</div>
        </div>
        <nav className="space-y-1">
          {links.map((link) => (
            <Link key={link.to} to={link.to} className="block rounded px-2 py-1 hover:bg-stone-800">
              {link.label}
            </Link>
          ))}
        </nav>
        <button onClick={onLogout} className="text-sm text-stone-300 underline">
          Sign out
        </button>
      </aside>
      <main className="p-8">
        <Routes>
          <Route path="/" element={<DashboardPage user={user} />} />
          <Route path="/leads" element={<ListPage title="Leads" path="/leads" />} />
          <Route path="/customers" element={<ListPage title="Customers" path="/customers" />} />
          <Route path="/properties" element={<ListPage title="Properties" path="/properties" />} />
          <Route path="/inspections" element={<ListPage title="Site inspections" path="/site-inspections" />} />
          <Route path="/designs" element={<ListPage title="Designs" path="/designs" />} />
          <Route path="/quotations" element={<ListPage title="Quotations" path="/quotations" />} />
          <Route path="/contracts" element={<ListPage title="Contracts" path="/contracts" />} />
          <Route path="/projects" element={<ListPage title="Projects" path="/projects" />} />
          <Route path="/work-items" element={<ListPage title="Work items" path="/work-items" />} />
          <Route path="/daily-reports" element={<ListPage title="Daily reports" path="/daily-reports" />} />
          <Route path="/workforce" element={<ListPage title="Workforce" path="/workforce" />} />
          <Route path="/procurement" element={<ListPage title="Procurement" path="/procurement" />} />
          <Route path="/quality" element={<ListPage title="Quality checks" path="/quality-checks" />} />
          <Route path="/finance" element={<ListPage title="Finance transactions" path="/finance/transactions" />} />
          <Route path="/change-orders" element={<ListPage title="Change orders" path="/change-orders" />} />
          <Route path="/handover" element={<ListPage title="Handover" path="/handover" />} />
          <Route path="/users" element={<ListPage title="Users" path="/users" />} />
          <Route path="/portal" element={<PortalPage />} />
        </Routes>
      </main>
    </div>
  );
}

function navFor(role: Role) {
  if (role === 'CLIENT') {
    return [
      { to: '/', label: 'Dashboard' },
      { to: '/portal', label: 'My work' },
      { to: '/designs', label: 'Designs' },
      { to: '/quotations', label: 'Quotations' },
      { to: '/contracts', label: 'Contracts' },
      { to: '/change-orders', label: 'Change orders' },
      { to: '/handover', label: 'Handover' },
    ];
  }
  const links = [{ to: '/', label: 'Dashboard' }];
  if (role === 'SUPER_ADMIN') links.push({ to: '/users', label: 'Users' });
  if (role === 'MANAGEMENT') {
    links.push(
      { to: '/leads', label: 'Leads' },
      { to: '/customers', label: 'Customers' },
      { to: '/properties', label: 'Properties' },
      { to: '/inspections', label: 'Inspections' },
      { to: '/designs', label: 'Designs' },
      { to: '/quotations', label: 'Quotations' },
      { to: '/contracts', label: 'Contracts' },
      { to: '/projects', label: 'Projects' },
      { to: '/work-items', label: 'Work items' },
      { to: '/daily-reports', label: 'Daily reports' },
      { to: '/workforce', label: 'Workforce' },
      { to: '/change-orders', label: 'Change orders' },
      { to: '/handover', label: 'Handover' },
    );
  }
  if (role === 'INTERIOR_DESIGN_ENGINEER') {
    links.push({ to: '/properties', label: 'Properties' }, { to: '/inspections', label: 'Inspections' }, { to: '/designs', label: 'Designs' });
  }
  if (role === 'QUALITY_PROCUREMENT_ENGINEER') {
    links.push(
      { to: '/inspections', label: 'Inspections' },
      { to: '/procurement', label: 'Procurement' },
      { to: '/quality', label: 'Quality' },
      { to: '/handover', label: 'Handover' },
    );
  }
  if (role === 'EXECUTION_TEAM_WORKER') {
    links.push(
      { to: '/projects', label: 'Assigned projects' },
      { to: '/work-items', label: 'My work items' },
      { to: '/daily-reports', label: 'Daily reports' },
    );
  }
  if (role === 'FINANCE_ACCOUNTANT') {
    links.push(
      { to: '/customers', label: 'Customers' },
      { to: '/quotations', label: 'Quotations' },
      { to: '/contracts', label: 'Contracts' },
      { to: '/finance', label: 'Finance' },
      { to: '/procurement', label: 'Procurement' },
      { to: '/change-orders', label: 'Change orders' },
    );
  }
  return links;
}

function DashboardPage({ user }: { user: AuthUserDto }) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<Dashboard>('/reports/dashboard')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load'));
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <p className="text-stone-600">
        Signed in as {user.fullName}. Counts come from PostgreSQL. Empty modules show 0.
      </p>
      {error ? <p className="text-red-700">{error}</p> : null}
      {data ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Object.entries(data.counts).map(([key, value]) => (
            <div key={key} className="bg-white rounded-xl p-4 shadow-sm">
              <div className="text-xs uppercase tracking-wide text-stone-500">{key}</div>
              <div className="text-3xl font-semibold mt-1">{value}</div>
            </div>
          ))}
        </div>
      ) : (
        <p>Loading counts…</p>
      )}
    </div>
  );
}

function ListPage({ title, path }: { title: string; path: string }) {
  const [rows, setRows] = useState<unknown[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<unknown[]>(path)
      .then(setRows)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load'));
  }, [path]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {error ? <p className="text-red-700">{error}</p> : null}
      {!rows ? <p>Loading…</p> : null}
      {rows && rows.length === 0 ? <p className="text-stone-600">No records in the database yet.</p> : null}
      {rows && rows.length > 0 ? (
        <pre className="bg-white rounded-xl p-4 overflow-auto text-sm shadow-sm">{JSON.stringify(rows, null, 2)}</pre>
      ) : null}
    </div>
  );
}

function PortalPage() {
  const [data, setData] = useState<unknown>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api('/portal/summary')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load'));
  }, []);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Client portal</h1>
      <p className="text-stone-600">This page shows only client-safe fields for your own records.</p>
      {error ? <p className="text-red-700">{error}</p> : null}
      {data ? <pre className="bg-white rounded-xl p-4 overflow-auto text-sm shadow-sm">{JSON.stringify(data, null, 2)}</pre> : <p>Loading…</p>}
    </div>
  );
}
