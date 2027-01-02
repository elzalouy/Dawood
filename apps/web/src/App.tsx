import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  NavLink,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  Building2,
  ClipboardCheck,
  ClipboardList,
  FileText,
  FolderKanban,
  Hammer,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Palette,
  Receipt,
  Ruler,
  ScrollText,
  ShieldCheck,
  ShoppingCart,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { api, getToken, setToken } from "./api";
import {
  COUNT_PAGE,
  can,
  isClientUser,
  navFor,
  pageForPath,
  type WebUser,
} from "./auth";
import ClientPortal from "./client/ClientPortal";
import { confirmKeys, useConfirm } from "./dialogs";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { tError, useI18n } from "./i18n";
import {
  ChangeOrdersPage,
  ContractsPage,
  DailyReportsPage,
  DesignsPage,
  DocumentsPage,
  FinancePage,
  NotificationsPage,
  HandoverPage,
  InspectionsPage,
  LeadsPage,
  ProcurementPage,
  ProjectsPage,
  PropertiesPage,
  QualityPage,
  QuotationsPage,
  RolesPage,
  SimpleListPage,
  WorkItemsPage,
} from "./LifecyclePages";
import {
  Card,
  ErrorBanner,
  LoadingState,
  PageHeader,
  PrimaryButton,
} from "./staff-ui";

type Money = { amount: string; currency: string };

type Dashboard = {
  source: string;
  scope: string;
  counts: Record<string, number>;
  money?: Record<string, Money>;
  delays?: Record<string, number>;
};

const COUNT_META: Record<string, { icon: LucideIcon; to?: string }> = {
  users: { icon: ShieldCheck, to: "/users" },
  leads: { icon: ClipboardList, to: "/leads" },
  customers: { icon: Users, to: "/customers" },
  properties: { icon: Building2, to: "/properties" },
  inspections: { icon: Ruler, to: "/inspections" },
  designs: { icon: Palette, to: "/designs" },
  quotations: { icon: Receipt, to: "/quotations" },
  contracts: { icon: ScrollText, to: "/contracts" },
  projects: { icon: FolderKanban, to: "/projects" },
  purchases: { icon: ShoppingCart, to: "/procurement" },
  qualityChecks: { icon: ClipboardCheck, to: "/quality" },
  transactions: { icon: Wallet, to: "/finance" },
  dailyReports: { icon: FileText, to: "/daily-reports" },
  changeOrders: { icon: Hammer, to: "/change-orders" },
  handovers: { icon: Package, to: "/handover" },
  pendingInspection: { icon: ClipboardCheck, to: "/work-items" },
  failedQuality: { icon: ClipboardCheck, to: "/quality" },
  pendingClient: { icon: Palette, to: "/designs" },
  assignedWork: { icon: Hammer, to: "/work-items" },
  delayedWorkItems: { icon: Hammer, to: "/work-items" },
  overdueInstallments: { icon: Wallet, to: "/contracts" },
  openProjects: { icon: FolderKanban, to: "/projects" },
};

export default function App() {
  const { t } = useI18n();
  const confirm = useConfirm();
  const [user, setUser] = useState<WebUser | null>(null);
  const [ready, setReady] = useState(false);

  async function logout() {
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.signOutTitle",
        "confirm.signOutBody",
        "buttons.signOut",
        true,
      ))
    ) {
      return;
    }
    setToken(null);
    setUser(null);
  }

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setReady(true);
      return;
    }
    api<WebUser>("/auth/me")
      .then(setUser)
      .catch(() => setToken(null))
      .finally(() => setReady(true));
  }, []);

  if (!ready) {
    return (
      <div className="staff-app flex min-h-screen items-center justify-center p-8">
        <LoadingState label={t("common.loading")} />
      </div>
    );
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={user ? <Navigate to="/" /> : <LoginPage onLogin={setUser} />}
      />
      <Route
        path="/*"
        element={
          user ? (
            isClientUser(user) ? (
              <ClientPortal user={user} onLogout={() => void logout()} />
            ) : (
              <Shell
                user={user}
                onLogout={() => void logout()}
                onUser={setUser}
              />
            )
          ) : (
            <Navigate to="/login" />
          )
        }
      />
    </Routes>
  );
}

function LoginPage({ onLogin }: { onLogin: (user: WebUser) => void }) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const [email, setEmail] = useState("management@dawood.local");
  const [password, setPassword] = useState("DawoodLocal!2026");
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.loginTitle",
        "confirm.loginBody",
        "buttons.signIn",
      ))
    ) {
      return;
    }
    try {
      const result = await api<{ accessToken: string; user: WebUser }>(
        "/auth/login",
        {
          method: "POST",
          body: JSON.stringify({ email, password }),
        },
      );
      setToken(result.accessToken);
      onLogin(result.user);
      navigate("/");
    } catch (err) {
      setError(tError(err, "common.loginFailed"));
    }
  }

  return (
    <div className="staff-app flex min-h-screen items-center justify-center p-4 sm:p-8">
      <form
        onSubmit={submit}
        className="flex min-h-[28rem] w-full max-w-lg flex-col justify-center space-y-5 rounded-3xl border border-[#e4d9c8] bg-[#fffcf7] p-6 shadow-sm sm:min-h-[32rem] sm:max-w-xl sm:space-y-6 sm:p-10 lg:min-h-[36rem] lg:max-w-2xl lg:p-12"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold sm:text-4xl">
              {t("app.name")}
            </h1>
            <p className="mt-2 text-base text-[#6b6560]">
              {t("app.localSignIn")}
            </p>
          </div>
          <LanguageSwitcher />
        </div>
        <label className="block text-base font-medium">
          {t("common.email")}
          <input
            className="mt-2 w-full rounded-xl border border-[#e4d9c8] px-4 py-3.5 text-base"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="block text-base font-medium">
          {t("common.password")}
          <input
            type="password"
            className="mt-2 w-full rounded-xl border border-[#e4d9c8] px-4 py-3.5 text-base"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <ErrorBanner message={error} />
        <PrimaryButton className="min-h-12 w-full text-base" type="submit">
          {t("buttons.signIn")}
        </PrimaryButton>
      </form>
    </div>
  );
}

function Guard({
  user,
  path,
  children,
}: {
  user: WebUser;
  path: string;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const page = pageForPath(path);
  if (page && !can(user, page.permission)) {
    return <p className="text-sm text-[#6b6560]">{t("common.forbidden")}</p>;
  }
  return <>{children}</>;
}

function Shell({
  user,
  onLogout,
  onUser,
}: {
  user: WebUser;
  onLogout: () => void;
  onUser: (user: WebUser) => void;
}) {
  const { t, tNav, tRole } = useI18n();
  const links = useMemo(() => navFor(user), [user]);
  const [open, setOpen] = useState(false);
  const memberships = user.memberships ?? [];

  async function switchCompany(companyId: string) {
    if (companyId === user.companyId) return;
    const result = await api<{ accessToken: string; user: WebUser }>(
      "/auth/switch-company",
      { method: "POST", body: JSON.stringify({ companyId }) },
    );
    setToken(result.accessToken);
    onUser(result.user);
  }

  const nav = (
    <>
      <div>
        <div className="text-lg font-semibold text-[#f6f1e8]">
          {t("app.name")}
        </div>
        <div className="mt-1 text-xs text-[#c4b49a]">{tRole(user.role)}</div>
        <div className="mt-1 truncate text-xs text-[#a8a29e]">
          {user.fullName}
        </div>
        {memberships.length > 1 ? (
          <label className="mt-3 block text-xs text-[#c4b49a]">
            {t("common.company")}
            <select
              className="mt-1 w-full rounded-lg border border-[#3f3a36] bg-[#24211e] px-2 py-2 text-sm text-[#f6f1e8]"
              value={user.companyId}
              onChange={(event) => void switchCompany(event.target.value)}
            >
              {memberships.map((row) => (
                <option key={row.companyId} value={row.companyId}>
                  {row.companyName}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto">
        {links.map((link) => {
          const Icon = link.icon;
          return (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === "/"}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm ${
                  isActive
                    ? "bg-[#e8dcc8] font-medium text-[#1c1917]"
                    : "text-[#f6f1e8] hover:bg-[#3f3a36]"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              <span className="min-w-0 break-words leading-snug">
                {tNav(link.key)}
              </span>
            </NavLink>
          );
        })}
      </nav>
      <div className="space-y-3 border-t border-[#3f3a36] pt-4 text-[#f6f1e8]">
        <LanguageSwitcher />
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex min-h-11 items-center gap-2 text-sm text-[#e8dcc8]"
        >
          <LogOut className="h-4 w-4" aria-hidden />
          {t("buttons.signOut")}
        </button>
      </div>
    </>
  );

  return (
    <div className="staff-app min-h-screen overflow-x-hidden lg:grid lg:grid-cols-[260px_1fr]">
      <header className="flex items-center justify-between gap-3 border-b border-[#e4d9c8] bg-[#24211e] px-4 py-3 text-[#f6f1e8] lg:hidden">
        <div className="min-w-0">
          <div className="break-words font-semibold">{t("app.name")}</div>
          <div className="break-words text-xs text-[#c4b49a]">
            {tRole(user.role)}
          </div>
        </div>
        <button
          type="button"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl p-2 hover:bg-[#3f3a36]"
          onClick={() => setOpen(true)}
          aria-label={t("common.openMenu")}
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            onClick={() => setOpen(false)}
            aria-label={t("common.closeMenu")}
          />
          <aside className="absolute inset-y-0 start-0 flex w-72 flex-col gap-4 bg-[#24211e] p-5">
            <div className="flex justify-end">
              <button
                type="button"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl p-2 text-[#f6f1e8] hover:bg-[#3f3a36]"
                onClick={() => setOpen(false)}
                aria-label={t("common.close")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {nav}
          </aside>
        </div>
      ) : null}

      <aside className="hidden min-h-screen flex-col gap-4 bg-[#24211e] p-5 lg:flex">
        {nav}
      </aside>
      <main className="min-w-0 overflow-x-hidden p-4 sm:p-6 lg:p-8">
        <Routes>
          <Route path="/" element={<DashboardPage user={user} />} />
          <Route
            path="/leads"
            element={
              <Guard user={user} path="/leads">
                <LeadsPage user={user} />
              </Guard>
            }
          />
          <Route
            path="/customers"
            element={
              <Guard user={user} path="/customers">
                <SimpleListPage kind="customers" user={user} />
              </Guard>
            }
          />
          <Route
            path="/properties"
            element={
              <Guard user={user} path="/properties">
                <PropertiesPage user={user} />
              </Guard>
            }
          />
          <Route
            path="/inspections"
            element={
              <Guard user={user} path="/inspections">
                <InspectionsPage user={user} />
              </Guard>
            }
          />
          <Route
            path="/designs"
            element={
              <Guard user={user} path="/designs">
                <DesignsPage user={user} />
              </Guard>
            }
          />
          <Route
            path="/quotations"
            element={
              <Guard user={user} path="/quotations">
                <QuotationsPage user={user} />
              </Guard>
            }
          />
          <Route
            path="/contracts"
            element={
              <Guard user={user} path="/contracts">
                <ContractsPage user={user} />
              </Guard>
            }
          />
          <Route
            path="/projects"
            element={
              <Guard user={user} path="/projects">
                <ProjectsPage user={user} />
              </Guard>
            }
          />
          <Route
            path="/work-items"
            element={
              <Guard user={user} path="/work-items">
                <WorkItemsPage user={user} />
              </Guard>
            }
          />
          <Route
            path="/daily-reports"
            element={
              <Guard user={user} path="/daily-reports">
                <DailyReportsPage user={user} />
              </Guard>
            }
          />
          <Route
            path="/workforce"
            element={
              <Guard user={user} path="/workforce">
                <SimpleListPage kind="workforce" user={user} />
              </Guard>
            }
          />
          <Route
            path="/procurement"
            element={
              <Guard user={user} path="/procurement">
                <ProcurementPage user={user} />
              </Guard>
            }
          />
          <Route
            path="/quality"
            element={
              <Guard user={user} path="/quality">
                <QualityPage user={user} />
              </Guard>
            }
          />
          <Route
            path="/finance"
            element={
              <Guard user={user} path="/finance">
                <FinancePage user={user} />
              </Guard>
            }
          />
          <Route
            path="/change-orders"
            element={
              <Guard user={user} path="/change-orders">
                <ChangeOrdersPage user={user} />
              </Guard>
            }
          />
          <Route
            path="/handover"
            element={
              <Guard user={user} path="/handover">
                <HandoverPage user={user} />
              </Guard>
            }
          />
          <Route
            path="/documents"
            element={
              <Guard user={user} path="/documents">
                <DocumentsPage user={user} />
              </Guard>
            }
          />
          <Route
            path="/notifications"
            element={
              <Guard user={user} path="/notifications">
                <NotificationsPage />
              </Guard>
            }
          />
          <Route
            path="/users"
            element={
              <Guard user={user} path="/users">
                <SimpleListPage kind="users" user={user} />
              </Guard>
            }
          />
          <Route
            path="/roles"
            element={
              <Guard user={user} path="/roles">
                <RolesPage user={user} />
              </Guard>
            }
          />
        </Routes>
      </main>
    </div>
  );
}

function DashboardPage({ user }: { user: WebUser }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Dashboard>("/reports/dashboard")
      .then(setData)
      .catch((err) => setError(tError(err, "common.failedToLoad")));
  }, [t]);

  function canOpen(key: string) {
    const to = COUNT_PAGE[key] ?? COUNT_META[key]?.to;
    const page = to ? pageForPath(to) : undefined;
    return Boolean(page && can(user, page.permission));
  }

  return (
    <div className="space-y-5">
      <PageHeader
        icon={LayoutDashboard}
        title={t("pages.dashboard")}
        help={t("pages.signedInAs", { name: user.fullName })}
      />
      <ErrorBanner message={error} />
      {data?.money ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Object.entries(data.money).map(([key, value]) => (
            <div
              key={key}
              className="rounded-2xl border border-[#e4d9c8] bg-[#fffcf7] p-4 shadow-sm"
            >
              <div className="text-xs font-semibold uppercase tracking-wide text-[#6b6560]">
                {t(`money.${key}`)}
              </div>
              <div className="mt-3 text-2xl font-semibold text-[#1c1917]">
                {value.amount} {value.currency}
              </div>
            </div>
          ))}
        </div>
      ) : null}
      {data?.delays ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Object.entries(data.delays).map(([key, value]) => {
            const meta = COUNT_META[key];
            const Icon = meta?.icon ?? LayoutDashboard;
            const open = canOpen(key);
            const to = COUNT_PAGE[key] ?? meta?.to;
            return (
              <button
                key={key}
                type="button"
                disabled={!open}
                onClick={() => {
                  if (to && open) navigate(to);
                }}
                className="rounded-2xl border border-[#e4d9c8] bg-[#fffcf7] p-4 text-start shadow-sm enabled:hover:border-[#c4b49a] disabled:cursor-default"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-[#6b6560]">
                    {t(`counts.${key}`)}
                  </div>
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#e8dcc8] text-[#292524]">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                </div>
                <div className="mt-3 text-3xl font-semibold text-[#1c1917]">
                  {value}
                </div>
              </button>
            );
          })}
        </div>
      ) : null}
      {data ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Object.entries(data.counts).map(([key, value]) => {
            const meta = COUNT_META[key];
            const Icon = meta?.icon ?? LayoutDashboard;
            const open = canOpen(key);
            const to = COUNT_PAGE[key] ?? meta?.to;
            return (
              <button
                key={key}
                type="button"
                disabled={!open}
                onClick={() => {
                  if (to && open) navigate(to);
                }}
                className="rounded-2xl border border-[#e4d9c8] bg-[#fffcf7] p-4 text-start shadow-sm enabled:hover:border-[#c4b49a] disabled:cursor-default"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-[#6b6560]">
                    {t(`counts.${key}`)}
                  </div>
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#e8dcc8] text-[#292524]">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                </div>
                <div className="mt-3 text-3xl font-semibold text-[#1c1917]">
                  {value}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <Card>
          <LoadingState label={t("common.loadingCounts")} />
        </Card>
      )}
    </div>
  );
}
