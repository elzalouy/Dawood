import { useEffect, useState, type FormEvent } from "react";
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
} from "lucide-react";
import { api, apiDownload, apiUpload } from "./api";
import { tError, tStatus, useI18n } from "./i18n";
import {
  ActionRow,
  ActiveBadge,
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
} from "./staff-ui";

type Role =
  | "SUPER_ADMIN"
  | "MANAGEMENT"
  | "INTERIOR_DESIGN_ENGINEER"
  | "QUALITY_PROCUREMENT_ENGINEER"
  | "EXECUTION_TEAM_WORKER"
  | "FINANCE_ACCOUNTANT"
  | "CLIENT";

type User = { id: string; role: Role; clientId: string | null };

function can(user: User, ...roles: Role[]) {
  return user.role === "SUPER_ADMIN" || roles.includes(user.role);
}

const STAFF_ROLES: Role[] = [
  "SUPER_ADMIN",
  "MANAGEMENT",
  "INTERIOR_DESIGN_ENGINEER",
  "QUALITY_PROCUREMENT_ENGINEER",
  "EXECUTION_TEAM_WORKER",
  "FINANCE_ACCOUNTANT",
  "CLIENT",
];

function useRows(path: string) {
  const { t } = useI18n();
  const [rows, setRows] = useState<any[] | null>(null);
  const [error, setError] = useState("");
  const reload = () =>
    api<any[]>(path)
      .then(setRows)
      .catch((err) => setError(tError(err, "common.failedToLoad")));
  useEffect(() => {
    void reload();
  }, [path]);
  return { rows, error, setError, reload };
}

export function LeadsPage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows("/leads");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [siteAddress, setSiteAddress] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAddress, setEditAddress] = useState("");
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/leads", {
        method: "POST",
        body: JSON.stringify({ fullName, phone, siteAddress }),
      });
      setFullName("");
      setPhone("");
      await reload();
    } catch (err) {
      setError(tError(err, "common.createFailed"));
    }
  }
  function startEdit(lead: any) {
    setEditing(lead);
    setEditName(lead.fullName ?? "");
    setEditPhone(lead.phone ?? "");
    setEditAddress(lead.siteAddress ?? "");
  }
  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    try {
      await api(`/leads/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          fullName: editName,
          phone: editPhone,
          siteAddress: editAddress,
        }),
      });
      setEditing(null);
      await reload();
    } catch (err) {
      setError(tError(err, "common.saveFailed"));
    }
  }
  async function convert(id: string) {
    try {
      await api(`/leads/${id}/convert`, { method: "POST" });
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  async function qualify(id: string) {
    try {
      await api(`/leads/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "CONTACTED" }),
      });
      await api(`/leads/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "QUALIFIED" }),
      });
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  if (!can(user, "MANAGEMENT")) return <p>{t("common.managementOnly")}</p>;
  return (
    <div className="space-y-5">
      <PageHeader
        icon={ClipboardList}
        title={t("pages.leads")}
        help={t("app.tagline")}
      />
      <ErrorBanner message={error} />
      <Card title={t("pages.createLead")} icon={UserPlus}>
        <form onSubmit={create} className="grid gap-3 md:grid-cols-3">
          <Field
            label={t("common.fullName")}
            value={fullName}
            onChange={setFullName}
          />
          <Field label={t("common.phone")} value={phone} onChange={setPhone} />
          <Field
            label={t("common.siteAddress")}
            value={siteAddress}
            onChange={setSiteAddress}
          />
          <PrimaryButton icon={Save} type="submit">
            {t("buttons.saveLead")}
          </PrimaryButton>
        </form>
      </Card>
      {editing ? (
        <Card title={t("buttons.edit")} icon={Pencil}>
          <form onSubmit={saveEdit} className="grid gap-3 md:grid-cols-3">
            <Field
              label={t("common.fullName")}
              value={editName}
              onChange={setEditName}
            />
            <Field
              label={t("common.phone")}
              value={editPhone}
              onChange={setEditPhone}
            />
            <Field
              label={t("common.siteAddress")}
              value={editAddress}
              onChange={setEditAddress}
            />
            <PrimaryButton icon={Save} type="submit">
              {t("buttons.save")}
            </PrimaryButton>
            <SecondaryButton
              icon={X}
              type="button"
              onClick={() => setEditing(null)}
            >
              {t("buttons.close")}
            </SecondaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t("empty.noLeads")}
        emptyIcon={ClipboardList}
        columns={[
          {
            header: t("common.fullName"),
            render: (lead) => (
              <span className="font-medium">{lead.fullName}</span>
            ),
          },
          { header: t("common.phone"), render: (lead) => lead.phone ?? "—" },
          {
            header: t("common.siteAddress"),
            render: (lead) => lead.siteAddress ?? "—",
          },
          {
            header: t("common.status"),
            render: (lead) => <StatusBadge status={lead.status} />,
          },
          {
            header: t("common.actions"),
            render: (lead) => (
              <ActionRow>
                <SecondaryButton
                  icon={Pencil}
                  type="button"
                  onClick={() => startEdit(lead)}
                >
                  {t("buttons.edit")}
                </SecondaryButton>
                {lead.status === "NEW" ? (
                  <SecondaryButton
                    icon={Check}
                    type="button"
                    onClick={() => qualify(lead.id)}
                  >
                    {t("buttons.qualify")}
                  </SecondaryButton>
                ) : null}
                {[
                  "QUALIFIED",
                  "SITE_VISIT_SCHEDULED",
                  "SITE_VISIT_COMPLETED",
                ].includes(lead.status) ? (
                  <SecondaryButton
                    icon={UserPlus}
                    type="button"
                    onClick={() => convert(lead.id)}
                  >
                    {t("buttons.convert")}
                  </SecondaryButton>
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
  const { rows, error, setError, reload } = useRows("/properties");
  const [customers, setCustomers] = useState<any[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [editName, setEditName] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editCity, setEditCity] = useState("");
  useEffect(() => {
    if (can(user, "MANAGEMENT"))
      api<any[]>("/customers")
        .then(setCustomers)
        .catch(() => undefined);
  }, [user.role]);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/properties", {
        method: "POST",
        body: JSON.stringify({ customerId, name, address }),
      });
      await reload();
    } catch (err) {
      setError(tError(err, "common.createFailed"));
    }
  }
  function startEdit(row: any) {
    setEditing(row);
    setEditName(row.name ?? "");
    setEditAddress(row.address ?? "");
    setEditCity(row.city ?? "");
  }
  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    try {
      await api(`/properties/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: editName,
          address: editAddress,
          city: editCity,
        }),
      });
      setEditing(null);
      await reload();
    } catch (err) {
      setError(tError(err, "common.saveFailed"));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader
        icon={Building2}
        title={t("pages.properties")}
        help={t("app.tagline")}
      />
      <ErrorBanner message={error} />
      {can(user, "MANAGEMENT") ? (
        <Card title={t("pages.createProperty")} icon={Plus}>
          <form onSubmit={create} className="grid gap-3 md:grid-cols-3">
            <SelectField
              label={t("common.customer")}
              value={customerId}
              onChange={setCustomerId}
            >
              <option value="">{t("common.selectCustomer")}</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName}
                </option>
              ))}
            </SelectField>
            <Field label={t("common.name")} value={name} onChange={setName} />
            <Field
              label={t("common.address")}
              value={address}
              onChange={setAddress}
            />
            <PrimaryButton icon={Save} type="submit">
              {t("buttons.saveProperty")}
            </PrimaryButton>
          </form>
        </Card>
      ) : null}
      {editing && can(user, "MANAGEMENT") ? (
        <Card title={t("buttons.edit")} icon={Pencil}>
          <form onSubmit={saveEdit} className="grid gap-3 md:grid-cols-3">
            <Field
              label={t("common.name")}
              value={editName}
              onChange={setEditName}
            />
            <Field
              label={t("common.address")}
              value={editAddress}
              onChange={setEditAddress}
            />
            <Field
              label={t("common.city")}
              value={editCity}
              onChange={setEditCity}
            />
            <PrimaryButton icon={Save} type="submit">
              {t("buttons.save")}
            </PrimaryButton>
            <SecondaryButton
              icon={X}
              type="button"
              onClick={() => setEditing(null)}
            >
              {t("buttons.close")}
            </SecondaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t("empty.noProperties")}
        emptyIcon={Building2}
        columns={[
          {
            header: t("common.name"),
            render: (row) => <span className="font-medium">{row.name}</span>,
          },
          { header: t("common.address"), render: (row) => row.address ?? "—" },
          { header: t("common.city"), render: (row) => row.city ?? "—" },
          {
            header: t("common.actions"),
            render: (row) =>
              can(user, "MANAGEMENT") ? (
                <SecondaryButton
                  icon={Pencil}
                  type="button"
                  onClick={() => startEdit(row)}
                >
                  {t("buttons.edit")}
                </SecondaryButton>
              ) : (
                "—"
              ),
          },
        ]}
      />
    </div>
  );
}

export function InspectionsPage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows("/site-inspections");
  const [properties, setProperties] = useState<any[]>([]);
  const [propertyId, setPropertyId] = useState("");
  const [measurements, setMeasurements] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [editMeasurements, setEditMeasurements] = useState("");
  const [editNotes, setEditNotes] = useState("");
  useEffect(() => {
    api<any[]>("/properties")
      .then(setProperties)
      .catch(() => undefined);
  }, []);
  const canWrite = can(
    user,
    "MANAGEMENT",
    "INTERIOR_DESIGN_ENGINEER",
    "QUALITY_PROCUREMENT_ENGINEER",
  );
  const propertyName = (id: string) =>
    properties.find((p) => p.id === id)?.name ?? shortId(id);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/site-inspections", {
        method: "POST",
        body: JSON.stringify({ propertyId }),
      });
      await reload();
    } catch (err) {
      setError(tError(err, "common.createFailed"));
    }
  }
  async function complete(id: string) {
    try {
      await api(`/site-inspections/${id}/complete`, {
        method: "POST",
        body: JSON.stringify({ measurements }),
      });
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  function startEdit(row: any) {
    setEditing(row);
    setEditMeasurements(row.measurements ?? "");
    setEditNotes(row.notes ?? "");
  }
  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    try {
      await api(`/site-inspections/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          measurements: editMeasurements,
          notes: editNotes,
        }),
      });
      setEditing(null);
      await reload();
    } catch (err) {
      setError(tError(err, "common.saveFailed"));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader
        icon={Ruler}
        title={t("pages.siteInspections")}
        help={t("app.tagline")}
      />
      <ErrorBanner message={error} />
      {canWrite ? (
        <Card title={t("pages.scheduleInspection")} icon={Plus}>
          <form onSubmit={create} className="grid gap-3 md:grid-cols-2">
            <SelectField
              label={t("common.property")}
              value={propertyId}
              onChange={setPropertyId}
            >
              <option value="">{t("common.selectProperty")}</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </SelectField>
            <Field
              label={t("common.measurements")}
              value={measurements}
              onChange={setMeasurements}
            />
            <PrimaryButton icon={Plus} type="submit">
              {t("buttons.createInspection")}
            </PrimaryButton>
          </form>
        </Card>
      ) : null}
      {editing && canWrite ? (
        <Card title={t("buttons.edit")} icon={Pencil}>
          <form onSubmit={saveEdit} className="grid gap-3 md:grid-cols-2">
            <Field
              label={t("common.measurements")}
              value={editMeasurements}
              onChange={setEditMeasurements}
            />
            <Field
              label={t("common.notes")}
              value={editNotes}
              onChange={setEditNotes}
            />
            <PrimaryButton icon={Save} type="submit">
              {t("buttons.save")}
            </PrimaryButton>
            <SecondaryButton
              icon={X}
              type="button"
              onClick={() => setEditing(null)}
            >
              {t("buttons.close")}
            </SecondaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t("empty.noInspections")}
        emptyIcon={Ruler}
        columns={[
          {
            header: t("common.property"),
            render: (row) => propertyName(row.propertyId),
          },
          {
            header: t("common.status"),
            render: (row) => <StatusBadge status={row.status} />,
          },
          {
            header: t("common.measurements"),
            render: (row) => row.measurements ?? "—",
          },
          {
            header: t("common.actions"),
            render: (row) =>
              canWrite ? (
                <ActionRow>
                  {row.status !== "CANCELLED" ? (
                    <SecondaryButton
                      icon={Pencil}
                      type="button"
                      onClick={() => startEdit(row)}
                    >
                      {t("buttons.edit")}
                    </SecondaryButton>
                  ) : null}
                  {row.status !== "COMPLETED" ? (
                    <SecondaryButton
                      icon={Check}
                      type="button"
                      onClick={() => complete(row.id)}
                    >
                      {t("buttons.complete")}
                    </SecondaryButton>
                  ) : null}
                </ActionRow>
              ) : (
                "—"
              ),
          },
        ]}
      />
    </div>
  );
}

export function DesignsPage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows("/designs");
  const [properties, setProperties] = useState<any[]>([]);
  const [propertyId, setPropertyId] = useState("");
  const [title, setTitle] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSummary, setEditSummary] = useState("");
  useEffect(() => {
    api<any[]>("/properties")
      .then(setProperties)
      .catch(() => undefined);
  }, []);
  const propertyName = (id: string) =>
    properties.find((p) => p.id === id)?.name ?? shortId(id);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/designs", {
        method: "POST",
        body: JSON.stringify({ propertyId, title }),
      });
      await reload();
    } catch (err) {
      setError(tError(err, "common.createFailed"));
    }
  }
  async function act(path: string, body?: object) {
    try {
      await api(path, {
        method: "POST",
        body: body ? JSON.stringify(body) : undefined,
      });
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  function startEdit(row: any) {
    setEditing(row);
    setEditTitle(row.title ?? "");
    setEditSummary(row.summary ?? "");
  }
  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    try {
      await api(`/designs/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({ title: editTitle, summary: editSummary }),
      });
      setEditing(null);
      await reload();
    } catch (err) {
      setError(tError(err, "common.saveFailed"));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader
        icon={Palette}
        title={t("pages.designs")}
        help={t("app.tagline")}
      />
      <ErrorBanner message={error} />
      {can(user, "INTERIOR_DESIGN_ENGINEER") ? (
        <Card title={t("pages.createDesign")} icon={Plus}>
          <form onSubmit={create} className="grid gap-3 md:grid-cols-2">
            <SelectField
              label={t("common.property")}
              value={propertyId}
              onChange={setPropertyId}
            >
              <option value="">{t("common.selectProperty")}</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </SelectField>
            <Field
              label={t("common.title")}
              value={title}
              onChange={setTitle}
            />
            <PrimaryButton icon={Save} type="submit">
              {t("buttons.saveDesign")}
            </PrimaryButton>
          </form>
        </Card>
      ) : null}
      {editing && can(user, "INTERIOR_DESIGN_ENGINEER", "MANAGEMENT") ? (
        <Card title={t("buttons.edit")} icon={Pencil}>
          <form onSubmit={saveEdit} className="grid gap-3 md:grid-cols-2">
            <Field
              label={t("common.title")}
              value={editTitle}
              onChange={setEditTitle}
            />
            <Field
              label={t("common.summary")}
              value={editSummary}
              onChange={setEditSummary}
            />
            <PrimaryButton icon={Save} type="submit">
              {t("buttons.save")}
            </PrimaryButton>
            <SecondaryButton
              icon={X}
              type="button"
              onClick={() => setEditing(null)}
            >
              {t("buttons.close")}
            </SecondaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t("empty.noDesigns")}
        emptyIcon={Palette}
        columns={[
          {
            header: t("common.title"),
            render: (row) => <span className="font-medium">{row.title}</span>,
          },
          {
            header: t("common.property"),
            render: (row) => propertyName(row.propertyId),
          },
          {
            header: t("common.status"),
            render: (row) => <StatusBadge status={row.status} />,
          },
          {
            header: t("common.actions"),
            render: (row) => (
              <ActionRow>
                {can(user, "INTERIOR_DESIGN_ENGINEER", "MANAGEMENT") &&
                (row.status === "DRAFT" ||
                  row.status === "REVISION_REQUESTED") ? (
                  <SecondaryButton
                    icon={Pencil}
                    type="button"
                    onClick={() => startEdit(row)}
                  >
                    {t("buttons.edit")}
                  </SecondaryButton>
                ) : null}
                {user.role !== "CLIENT" &&
                (row.status === "DRAFT" ||
                  row.status === "REVISION_REQUESTED") ? (
                  <SecondaryButton
                    icon={Send}
                    type="button"
                    onClick={() => act(`/designs/${row.id}/submit-client`)}
                  >
                    {t("buttons.sendToClient")}
                  </SecondaryButton>
                ) : null}
                {user.role === "CLIENT" &&
                row.status === "PENDING_CLIENT_APPROVAL" ? (
                  <>
                    <SecondaryButton
                      icon={Check}
                      type="button"
                      onClick={() =>
                        act(`/designs/${row.id}/client-decision`, {
                          decision: "APPROVED",
                        })
                      }
                    >
                      {t("buttons.approve")}
                    </SecondaryButton>
                    <DangerButton
                      icon={X}
                      type="button"
                      onClick={() =>
                        act(`/designs/${row.id}/client-decision`, {
                          decision: "REJECTED",
                        })
                      }
                    >
                      {t("buttons.reject")}
                    </DangerButton>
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
  const { rows, error, setError, reload } = useRows("/quotations");
  const [designs, setDesigns] = useState<any[]>([]);
  const [designId, setDesignId] = useState("");
  const [selected, setSelected] = useState<any | null>(null);
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("m2");
  const [unitSell, setUnitSell] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  useEffect(() => {
    if (can(user, "MANAGEMENT"))
      api<any[]>("/designs")
        .then(setDesigns)
        .catch(() => undefined);
  }, [user.role]);
  async function open(id: string) {
    try {
      setSelected(await api(`/quotations/${id}`));
      setEditingId(null);
    } catch (err) {
      setError(tError(err, "common.failedToLoad"));
    }
  }
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      const created = await api<any>("/quotations", {
        method: "POST",
        body: JSON.stringify({ designId }),
      });
      await reload();
      await open(created.id);
    } catch (err) {
      setError(tError(err, "common.createFailed"));
    }
  }
  function fillLine(item: any) {
    setEditingId(item.id);
    setDescription(item.description);
    setQuantity(String(item.quantity));
    setUnit(item.unit);
    setUnitSell(item.unitSell?.amount ?? "");
    setUnitCost(item.unitCost?.amount ?? "");
  }
  function clearLine() {
    setEditingId(null);
    setDescription("");
    setQuantity("1");
    setUnit("m2");
    setUnitSell("");
    setUnitCost("");
  }
  async function saveLine(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    const body = JSON.stringify({
      description,
      quantity,
      unit,
      unitSell,
      unitCost,
    });
    try {
      const updated = editingId
        ? await api(`/quotations/${selected.id}/items/${editingId}`, {
            method: "PATCH",
            body,
          })
        : await api(`/quotations/${selected.id}/items`, {
            method: "POST",
            body,
          });
      setSelected(updated);
      clearLine();
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  async function deleteLine(itemId: string) {
    if (!selected) return;
    try {
      const updated = await api(`/quotations/${selected.id}/items/${itemId}`, {
        method: "DELETE",
      });
      setSelected(updated);
      if (editingId === itemId) clearLine();
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  async function send(id: string) {
    try {
      await api(`/quotations/${id}/send`, { method: "POST" });
      await reload();
      await open(id);
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  async function respond(id: string, decision: "ACCEPTED" | "REJECTED") {
    try {
      await api(`/quotations/${id}/client-response`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader
        icon={Receipt}
        title={t("pages.quotationsBoq")}
        help={t("app.tagline")}
      />
      <ErrorBanner message={error} />
      {can(user, "MANAGEMENT") ? (
        <Card title={t("pages.createDraftQuotation")} icon={Plus}>
          <form
            onSubmit={create}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <SelectField
                label={t("pages.designs")}
                value={designId}
                onChange={setDesignId}
              >
                <option value="">{t("pages.designs")}</option>
                {designs
                  .filter((d) => d.status === "APPROVED")
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
              </SelectField>
            </div>
            <PrimaryButton icon={Plus} type="submit">
              {t("buttons.create")}
            </PrimaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t("empty.noQuotations")}
        emptyIcon={Receipt}
        columns={[
          {
            header: t("common.id"),
            render: (row) => (
              <button
                className="font-medium underline-offset-2 hover:underline"
                type="button"
                onClick={() => open(row.id)}
              >
                {shortId(row.id)}
              </button>
            ),
          },
          {
            header: t("common.status"),
            render: (row) => <StatusBadge status={row.status} />,
          },
          {
            header: t("common.amount"),
            render: (row) => formatMoney(row.sellTotal),
          },
          {
            header: t("common.actions"),
            render: (row) => (
              <ActionRow>
                {can(user, "MANAGEMENT") && row.status === "DRAFT" ? (
                  <>
                    <SecondaryButton
                      icon={Pencil}
                      type="button"
                      onClick={() => open(row.id)}
                    >
                      {t("buttons.edit")}
                    </SecondaryButton>
                    <SecondaryButton
                      icon={Send}
                      type="button"
                      onClick={() => send(row.id)}
                    >
                      {t("buttons.send")}
                    </SecondaryButton>
                  </>
                ) : null}
                {user.role === "CLIENT" && row.status === "SENT" ? (
                  <>
                    <SecondaryButton
                      icon={Check}
                      type="button"
                      onClick={() => respond(row.id, "ACCEPTED")}
                    >
                      {t("buttons.accept")}
                    </SecondaryButton>
                    <DangerButton
                      icon={X}
                      type="button"
                      onClick={() => respond(row.id, "REJECTED")}
                    >
                      {t("buttons.reject")}
                    </DangerButton>
                  </>
                ) : null}
              </ActionRow>
            ),
          },
        ]}
      />
      {selected ? (
        <Card
          title={`${t("pages.quotationsBoq")} · ${shortId(selected.id)}`}
          icon={Receipt}
        >
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={selected.status} />
            <p className="text-sm">
              {t("common.amount")}: {formatMoney(selected.sellTotal)}
            </p>
            {user.role !== "CLIENT" && selected.internalCost ? (
              <p className="text-sm">
                {t("common.internalCost")}: {formatMoney(selected.internalCost)}
              </p>
            ) : null}
          </div>
          {(selected.items ?? []).length === 0 ? (
            <EmptyState title={t("empty.noBoqLines")} icon={Receipt} />
          ) : null}
          <div className="space-y-2">
            {(selected.items ?? []).map((item: any) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#e4d9c8] p-3 sm:flex-row"
              >
                <div>
                  <div className="font-medium">{item.description}</div>
                  <div className="text-sm text-[#6b6560]">
                    {item.quantity} {item.unit} · {formatMoney(item.unitSell)}
                    {item.unitCost ? ` · ${formatMoney(item.unitCost)}` : ""}
                  </div>
                </div>
                {can(user, "MANAGEMENT") && selected.status === "DRAFT" ? (
                  <ActionRow>
                    <SecondaryButton
                      icon={Pencil}
                      type="button"
                      onClick={() => fillLine(item)}
                    >
                      {t("buttons.edit")}
                    </SecondaryButton>
                    <DangerButton
                      icon={Trash2}
                      type="button"
                      onClick={() => deleteLine(item.id)}
                    >
                      {t("buttons.delete")}
                    </DangerButton>
                  </ActionRow>
                ) : null}
              </div>
            ))}
          </div>
          {can(user, "MANAGEMENT") && selected.status === "DRAFT" ? (
            <form onSubmit={saveLine} className="grid gap-3 md:grid-cols-3">
              <Field
                label={t("common.description")}
                value={description}
                onChange={setDescription}
              />
              <Field
                label={t("common.quantity")}
                value={quantity}
                onChange={setQuantity}
              />
              <Field label={t("common.unit")} value={unit} onChange={setUnit} />
              <Field
                label={t("common.unitSell")}
                value={unitSell}
                onChange={setUnitSell}
              />
              <Field
                label={t("common.unitCost")}
                value={unitCost}
                onChange={setUnitCost}
              />
              <PrimaryButton icon={Save} type="submit">
                {editingId ? t("buttons.saveLine") : t("buttons.addLine")}
              </PrimaryButton>
            </form>
          ) : null}
        </Card>
      ) : null}
    </div>
  );
}

export function ContractsPage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows("/contracts");
  const [quotations, setQuotations] = useState<any[]>([]);
  const [quotationId, setQuotationId] = useState("");
  const [scopeSummary, setScopeSummary] = useState(() =>
    t("defaults.finishingWorks"),
  );
  const [paymentSchedule, setPaymentSchedule] = useState(() =>
    t("defaults.paymentSchedule"),
  );
  const [amount, setAmount] = useState("1000.00");
  const [editingId, setEditingId] = useState<string | null>(null);
  useEffect(() => {
    if (user.role !== "CLIENT")
      api<any[]>("/quotations")
        .then(setQuotations)
        .catch(() => undefined);
  }, [user.role]);
  async function act(path: string, body?: object) {
    try {
      await api(path, {
        method: "POST",
        body: body ? JSON.stringify(body) : undefined,
      });
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  function startEdit(row: any) {
    setEditingId(row.id);
    setScopeSummary(row.scopeSummary || t("defaults.finishingWorks"));
    setPaymentSchedule(row.paymentSchedule || t("defaults.paymentSchedule"));
  }
  async function saveEdit(id: string) {
    try {
      await api(`/contracts/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ scopeSummary, paymentSchedule }),
      });
      setEditingId(null);
      await reload();
    } catch (err) {
      setError(tError(err, "common.saveFailed"));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader
        icon={ScrollText}
        title={t("pages.contracts")}
        help={t("app.tagline")}
      />
      <ErrorBanner message={error} />
      {can(user, "MANAGEMENT") ? (
        <Card title={t("pages.createContract")} icon={Plus}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void act("/contracts", { quotationId });
            }}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <SelectField
                label={t("pages.quotationsBoq")}
                value={quotationId}
                onChange={setQuotationId}
              >
                <option value="">{t("pages.quotationsBoq")}</option>
                {quotations
                  .filter((q) => q.status === "ACCEPTED")
                  .map((q) => (
                    <option key={q.id} value={q.id}>
                      {shortId(q.id)} · {formatMoney(q.sellTotal)}
                    </option>
                  ))}
              </SelectField>
            </div>
            <PrimaryButton icon={Plus} type="submit">
              {t("buttons.create")}
            </PrimaryButton>
          </form>
        </Card>
      ) : null}
      {(rows ?? null) == null ? <LoadingState /> : null}
      {rows && rows.length === 0 ? (
        <EmptyState title={t("empty.noContracts")} icon={ScrollText} />
      ) : null}
      <div className="space-y-3">
        {(rows ?? []).map((row) => (
          <Card key={row.id}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="font-medium">{shortId(row.id)}</div>
                <div className="text-sm text-[#6b6560]">
                  {formatMoney(row.totalAmount)}
                </div>
              </div>
              <StatusBadge status={row.status} />
            </div>
            {can(user, "MANAGEMENT") && row.status === "DRAFT" ? (
              <div className="grid gap-3 md:grid-cols-2">
                {editingId === row.id ? (
                  <>
                    <Field
                      label={t("common.scope")}
                      value={scopeSummary}
                      onChange={setScopeSummary}
                    />
                    <Field
                      label={t("common.paymentSchedule")}
                      value={paymentSchedule}
                      onChange={setPaymentSchedule}
                    />
                    <PrimaryButton
                      icon={Save}
                      type="button"
                      onClick={() => saveEdit(row.id)}
                    >
                      {t("buttons.save")}
                    </PrimaryButton>
                    <SecondaryButton
                      icon={X}
                      type="button"
                      onClick={() => setEditingId(null)}
                    >
                      {t("buttons.close")}
                    </SecondaryButton>
                  </>
                ) : (
                  <SecondaryButton
                    icon={Pencil}
                    type="button"
                    onClick={() => startEdit(row)}
                  >
                    {t("buttons.edit")}
                  </SecondaryButton>
                )}
                <SecondaryButton
                  icon={Pencil}
                  type="button"
                  onClick={() =>
                    act(`/contracts/${row.id}/prepare`, {
                      scopeSummary,
                      paymentSchedule,
                    })
                  }
                >
                  {t("buttons.prepare")}
                </SecondaryButton>
                <SecondaryButton
                  icon={Send}
                  type="button"
                  onClick={() => act(`/contracts/${row.id}/submit`)}
                >
                  {t("buttons.submit")}
                </SecondaryButton>
              </div>
            ) : null}
            {can(user, "MANAGEMENT") && row.status === "PENDING_APPROVAL" ? (
              <SecondaryButton
                icon={Check}
                type="button"
                onClick={() => act(`/contracts/${row.id}/approve`)}
              >
                {t("buttons.approve")}
              </SecondaryButton>
            ) : null}
            {can(user, "MANAGEMENT") && row.status === "APPROVED" ? (
              <SecondaryButton
                icon={Check}
                type="button"
                onClick={() => act(`/contracts/${row.id}/sign`)}
              >
                {t("buttons.recordSign")}
              </SecondaryButton>
            ) : null}
            {can(user, "FINANCE_ACCOUNTANT") &&
            row.status === "AWAITING_INITIAL_PAYMENT" ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <Field
                  label={t("common.amount")}
                  value={amount}
                  onChange={setAmount}
                />
                <SecondaryButton
                  icon={Wallet}
                  type="button"
                  onClick={() =>
                    act(`/contracts/${row.id}/initial-payment`, { amount })
                  }
                >
                  {t("buttons.recordPayment")}
                </SecondaryButton>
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
  const { rows, error, setError, reload } = useRows("/projects");
  const [contracts, setContracts] = useState<any[]>([]);
  const [contractId, setContractId] = useState("");
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [editName, setEditName] = useState("");
  useEffect(() => {
    if (can(user, "MANAGEMENT"))
      api<any[]>("/contracts")
        .then(setContracts)
        .catch(() => undefined);
  }, [user.role]);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/projects", {
        method: "POST",
        body: JSON.stringify({ contractId, name }),
      });
      await reload();
    } catch (err) {
      setError(tError(err, "common.createFailed"));
    }
  }
  function startEdit(row: any) {
    setEditing(row);
    setEditName(row.name ?? "");
  }
  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    try {
      await api(`/projects/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: editName }),
      });
      setEditing(null);
      await reload();
    } catch (err) {
      setError(tError(err, "common.saveFailed"));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader
        icon={FolderKanban}
        title={t("pages.projects")}
        help={t("app.tagline")}
      />
      <ErrorBanner message={error} />
      {can(user, "MANAGEMENT") ? (
        <Card title={t("pages.openProject")} icon={Plus}>
          <form onSubmit={create} className="grid gap-3 md:grid-cols-2">
            <SelectField
              label={t("pages.contracts")}
              value={contractId}
              onChange={setContractId}
            >
              <option value="">{t("pages.contracts")}</option>
              {contracts
                .filter(
                  (c) =>
                    c.status === "READY_FOR_EXECUTION" ||
                    c.status === "IN_PROGRESS",
                )
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {shortId(c.id)} · {tStatus(c.status)}
                  </option>
                ))}
            </SelectField>
            <Field label={t("common.name")} value={name} onChange={setName} />
            <PrimaryButton icon={Plus} type="submit">
              {t("buttons.openProject")}
            </PrimaryButton>
          </form>
        </Card>
      ) : null}
      {editing && can(user, "MANAGEMENT") ? (
        <Card title={t("buttons.edit")} icon={Pencil}>
          <form onSubmit={saveEdit} className="grid gap-3 md:grid-cols-2">
            <Field
              label={t("common.name")}
              value={editName}
              onChange={setEditName}
            />
            <PrimaryButton icon={Save} type="submit">
              {t("buttons.save")}
            </PrimaryButton>
            <SecondaryButton
              icon={X}
              type="button"
              onClick={() => setEditing(null)}
            >
              {t("buttons.close")}
            </SecondaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t("empty.noProjects")}
        emptyIcon={FolderKanban}
        columns={[
          {
            header: t("common.name"),
            render: (row) => <span className="font-medium">{row.name}</span>,
          },
          {
            header: t("common.status"),
            render: (row) => <StatusBadge status={row.status} />,
          },
          {
            header: t("pages.contracts"),
            render: (row) => shortId(row.contractId),
          },
          {
            header: t("common.actions"),
            render: (row) =>
              can(user, "MANAGEMENT") ? (
                <SecondaryButton
                  icon={Pencil}
                  type="button"
                  onClick={() => startEdit(row)}
                >
                  {t("buttons.edit")}
                </SecondaryButton>
              ) : (
                "—"
              ),
          },
        ]}
      />
    </div>
  );
}

export function WorkItemsPage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows("/work-items");
  const [projects, setProjects] = useState<any[]>([]);
  const [projectId, setProjectId] = useState("");
  const [title, setTitle] = useState("");
  const [workerId, setWorkerId] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [editTitle, setEditTitle] = useState("");
  useEffect(() => {
    api<any[]>("/projects")
      .then(setProjects)
      .catch(() => undefined);
  }, []);
  const projectName = (id: string) =>
    projects.find((p) => p.id === id)?.name ?? shortId(id);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/work-items", {
        method: "POST",
        body: JSON.stringify({ projectId, title }),
      });
      await reload();
    } catch (err) {
      setError(tError(err, "common.createFailed"));
    }
  }
  async function assign(id: string) {
    try {
      await api(`/work-items/${id}/assign`, {
        method: "POST",
        body: JSON.stringify({ userId: workerId }),
      });
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  async function status(id: string, next: string) {
    try {
      await api(`/work-items/${id}/status`, {
        method: "POST",
        body: JSON.stringify({ status: next }),
      });
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  function startEdit(row: any) {
    setEditing(row);
    setEditTitle(row.title ?? "");
  }
  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    try {
      await api(`/work-items/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({ title: editTitle }),
      });
      setEditing(null);
      await reload();
    } catch (err) {
      setError(tError(err, "common.saveFailed"));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader
        icon={Hammer}
        title={t("pages.workItems")}
        help={t("app.tagline")}
      />
      <ErrorBanner message={error} />
      {can(user, "MANAGEMENT") ? (
        <Card title={t("pages.createAndAssign")} icon={Plus}>
          <form onSubmit={create} className="grid gap-3 md:grid-cols-2">
            <SelectField
              label={t("common.project")}
              value={projectId}
              onChange={setProjectId}
            >
              <option value="">{t("common.project")}</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </SelectField>
            <Field
              label={t("common.title")}
              value={title}
              onChange={setTitle}
            />
            <Field
              label={t("common.workerUserId")}
              value={workerId}
              onChange={setWorkerId}
            />
            <PrimaryButton icon={Plus} type="submit">
              {t("buttons.createWorkItem")}
            </PrimaryButton>
          </form>
        </Card>
      ) : null}
      {editing && can(user, "MANAGEMENT") ? (
        <Card title={t("buttons.edit")} icon={Pencil}>
          <form onSubmit={saveEdit} className="grid gap-3 md:grid-cols-2">
            <Field
              label={t("common.title")}
              value={editTitle}
              onChange={setEditTitle}
            />
            <PrimaryButton icon={Save} type="submit">
              {t("buttons.save")}
            </PrimaryButton>
            <SecondaryButton
              icon={X}
              type="button"
              onClick={() => setEditing(null)}
            >
              {t("buttons.close")}
            </SecondaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t("empty.noWorkItems")}
        emptyIcon={Hammer}
        columns={[
          {
            header: t("common.title"),
            render: (row) => <span className="font-medium">{row.title}</span>,
          },
          {
            header: t("common.project"),
            render: (row) => projectName(row.projectId),
          },
          {
            header: t("common.status"),
            render: (row) => <StatusBadge status={row.status} />,
          },
          {
            header: t("common.actions"),
            render: (row) => (
              <ActionRow>
                {can(user, "MANAGEMENT") ? (
                  <SecondaryButton
                    icon={Pencil}
                    type="button"
                    onClick={() => startEdit(row)}
                  >
                    {t("buttons.edit")}
                  </SecondaryButton>
                ) : null}
                {can(user, "MANAGEMENT") ? (
                  <SecondaryButton
                    icon={UserPlus}
                    type="button"
                    onClick={() => assign(row.id)}
                  >
                    {t("buttons.assign")}
                  </SecondaryButton>
                ) : null}
                {can(user, "MANAGEMENT") && row.status === "APPROVED" ? (
                  <SecondaryButton
                    icon={Check}
                    type="button"
                    onClick={() => status(row.id, "COMPLETED")}
                  >
                    {t("buttons.complete")}
                  </SecondaryButton>
                ) : null}
                {can(user, "EXECUTION_TEAM_WORKER") &&
                row.status === "READY" ? (
                  <SecondaryButton
                    icon={Hammer}
                    type="button"
                    onClick={() => status(row.id, "IN_PROGRESS")}
                  >
                    {t("buttons.start")}
                  </SecondaryButton>
                ) : null}
                {can(user, "EXECUTION_TEAM_WORKER") &&
                row.status === "IN_PROGRESS" ? (
                  <SecondaryButton
                    icon={ClipboardCheck}
                    type="button"
                    onClick={() => status(row.id, "PENDING_INSPECTION")}
                  >
                    {t("buttons.submitInspection")}
                  </SecondaryButton>
                ) : null}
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
  const { rows, error, setError, reload } = useRows("/daily-reports");
  const [projects, setProjects] = useState<any[]>([]);
  const [projectId, setProjectId] = useState("");
  const [summary, setSummary] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [editSummary, setEditSummary] = useState("");
  useEffect(() => {
    api<any[]>("/projects")
      .then(setProjects)
      .catch(() => undefined);
  }, []);
  const projectName = (id: string) =>
    projects.find((p) => p.id === id)?.name ?? shortId(id);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/daily-reports", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          reportDate: new Date().toISOString().slice(0, 10),
          summary,
        }),
      });
      await reload();
    } catch (err) {
      setError(tError(err, "common.saveFailed"));
    }
  }
  function startEdit(row: any) {
    setEditing(row);
    setEditSummary(row.summary ?? "");
  }
  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    try {
      await api(`/daily-reports/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({ summary: editSummary }),
      });
      setEditing(null);
      await reload();
    } catch (err) {
      setError(tError(err, "common.saveFailed"));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader
        icon={FileText}
        title={t("pages.dailyReports")}
        help={t("app.tagline")}
      />
      <ErrorBanner message={error} />
      {can(user, "MANAGEMENT", "EXECUTION_TEAM_WORKER") ? (
        <Card title={t("pages.writeDailyReport")} icon={Plus}>
          <form onSubmit={create} className="grid gap-3 md:grid-cols-2">
            <SelectField
              label={t("common.project")}
              value={projectId}
              onChange={setProjectId}
            >
              <option value="">{t("common.project")}</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </SelectField>
            <Field
              label={t("common.summary")}
              value={summary}
              onChange={setSummary}
            />
            <PrimaryButton icon={Save} type="submit">
              {t("buttons.saveReport")}
            </PrimaryButton>
          </form>
        </Card>
      ) : null}
      {editing && can(user, "MANAGEMENT", "EXECUTION_TEAM_WORKER") ? (
        <Card title={t("buttons.edit")} icon={Pencil}>
          <form onSubmit={saveEdit} className="grid gap-3 md:grid-cols-2">
            <Field
              label={t("common.summary")}
              value={editSummary}
              onChange={setEditSummary}
            />
            <PrimaryButton icon={Save} type="submit">
              {t("buttons.save")}
            </PrimaryButton>
            <SecondaryButton
              icon={X}
              type="button"
              onClick={() => setEditing(null)}
            >
              {t("buttons.close")}
            </SecondaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t("empty.noDailyReports")}
        emptyIcon={FileText}
        columns={[
          {
            header: t("common.project"),
            render: (row) => projectName(row.projectId),
          },
          { header: t("common.summary"), render: (row) => row.summary ?? "—" },
          {
            header: t("common.date"),
            render: (row) => formatDate(row.reportDate),
          },
          {
            header: t("common.actions"),
            render: (row) =>
              can(user, "MANAGEMENT", "EXECUTION_TEAM_WORKER") ? (
                <SecondaryButton
                  icon={Pencil}
                  type="button"
                  onClick={() => startEdit(row)}
                >
                  {t("buttons.edit")}
                </SecondaryButton>
              ) : (
                "—"
              ),
          },
        ]}
      />
    </div>
  );
}

export function ProcurementPage({ user }: { user: User }) {
  const { t } = useI18n();
  const purchases = useRows("/procurement");
  const expenses = useRows("/expenses");
  const stock = useRows("/stock");
  const [amount, setAmount] = useState("100.00");
  const [description, setDescription] = useState(() =>
    t("defaults.siteExpense"),
  );
  const [sku, setSku] = useState("PAINT-01");
  const [stockName, setStockName] = useState(() => t("defaults.paint"));
  const [qty, setQty] = useState("10");
  const [editingPurchase, setEditingPurchase] = useState<any | null>(null);
  const [editPurchaseAmount, setEditPurchaseAmount] = useState("");
  const [editingExpense, setEditingExpense] = useState<any | null>(null);
  const [editExpenseAmount, setEditExpenseAmount] = useState("");
  const [editExpenseDescription, setEditExpenseDescription] = useState("");
  const [editingStock, setEditingStock] = useState<any | null>(null);
  const [editStockName, setEditStockName] = useState("");
  const [editStockUnit, setEditStockUnit] = useState("");
  async function run(path: string, body?: object) {
    try {
      await api(path, {
        method: "POST",
        body: body ? JSON.stringify(body) : "{}",
      });
      await Promise.all([
        purchases.reload(),
        expenses.reload(),
        stock.reload(),
      ]);
    } catch (err) {
      purchases.setError(tError(err, "common.actionFailed"));
    }
  }
  async function savePurchase(event: FormEvent) {
    event.preventDefault();
    if (!editingPurchase) return;
    try {
      await api(`/procurement/${editingPurchase.id}`, {
        method: "PATCH",
        body: JSON.stringify({ totalAmount: editPurchaseAmount }),
      });
      setEditingPurchase(null);
      await purchases.reload();
    } catch (err) {
      purchases.setError(tError(err, "common.saveFailed"));
    }
  }
  async function saveExpense(event: FormEvent) {
    event.preventDefault();
    if (!editingExpense) return;
    try {
      await api(`/expenses/${editingExpense.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          amount: editExpenseAmount,
          description: editExpenseDescription,
        }),
      });
      setEditingExpense(null);
      await expenses.reload();
    } catch (err) {
      purchases.setError(tError(err, "common.saveFailed"));
    }
  }
  async function saveStock(event: FormEvent) {
    event.preventDefault();
    if (!editingStock) return;
    try {
      await api(`/stock/${editingStock.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: editStockName, unit: editStockUnit }),
      });
      setEditingStock(null);
      await stock.reload();
    } catch (err) {
      purchases.setError(tError(err, "common.saveFailed"));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader
        icon={ShoppingCart}
        title={t("pages.procurement")}
        help={t("app.tagline")}
      />
      <ErrorBanner message={purchases.error} />
      {can(user, "QUALITY_PROCUREMENT_ENGINEER") ? (
        <>
          <Card title={t("pages.createPurchase")} icon={Plus}>
            <PrimaryButton
              icon={Plus}
              type="button"
              onClick={() => run("/procurement", { totalAmount: amount })}
            >
              {t("buttons.createDraftPurchase")}
            </PrimaryButton>
          </Card>
          <Card title={t("pages.createStockItem")} icon={Boxes}>
            <div className="grid gap-3 md:grid-cols-3">
              <Field label={t("common.sku")} value={sku} onChange={setSku} />
              <Field
                label={t("common.name")}
                value={stockName}
                onChange={setStockName}
              />
              <Field
                label={t("common.quantity")}
                value={qty}
                onChange={setQty}
              />
              <PrimaryButton
                icon={Save}
                type="button"
                onClick={() =>
                  run("/stock", {
                    sku,
                    name: stockName,
                    quantity: qty,
                    unit: "pcs",
                  })
                }
              >
                {t("buttons.saveStock")}
              </PrimaryButton>
            </div>
          </Card>
        </>
      ) : null}
      {can(user, "QUALITY_PROCUREMENT_ENGINEER", "FINANCE_ACCOUNTANT") ? (
        <Card title={t("pages.createExpense")} icon={Wallet}>
          <div className="grid gap-3 md:grid-cols-2">
            <Field
              label={t("common.amount")}
              value={amount}
              onChange={setAmount}
            />
            <Field
              label={t("common.description")}
              value={description}
              onChange={setDescription}
            />
            <PrimaryButton
              icon={Save}
              type="button"
              onClick={() => run("/expenses", { amount, description })}
            >
              {t("buttons.saveExpense")}
            </PrimaryButton>
          </div>
        </Card>
      ) : null}
      {editingPurchase && can(user, "QUALITY_PROCUREMENT_ENGINEER") ? (
        <Card title={t("buttons.edit")} icon={Pencil}>
          <form onSubmit={savePurchase} className="grid gap-3 md:grid-cols-2">
            <Field
              label={t("common.amount")}
              value={editPurchaseAmount}
              onChange={setEditPurchaseAmount}
            />
            <PrimaryButton icon={Save} type="submit">
              {t("buttons.save")}
            </PrimaryButton>
            <SecondaryButton
              icon={X}
              type="button"
              onClick={() => setEditingPurchase(null)}
            >
              {t("buttons.close")}
            </SecondaryButton>
          </form>
        </Card>
      ) : null}
      <h2 className="text-base font-semibold">{t("pages.purchases")}</h2>
      <DataTable
        rows={purchases.rows}
        empty={t("empty.noPurchases")}
        emptyIcon={ShoppingCart}
        columns={[
          {
            header: t("common.status"),
            render: (row) => <StatusBadge status={row.status} />,
          },
          {
            header: t("common.amount"),
            render: (row) =>
              `${row.totalAmount ?? "—"} ${row.currency ?? ""}`.trim(),
          },
          {
            header: t("common.actions"),
            render: (row) => (
              <ActionRow>
                {can(user, "QUALITY_PROCUREMENT_ENGINEER") &&
                row.status === "DRAFT" ? (
                  <SecondaryButton
                    icon={Pencil}
                    type="button"
                    onClick={() => {
                      setEditingPurchase(row);
                      setEditPurchaseAmount(String(row.totalAmount ?? ""));
                    }}
                  >
                    {t("buttons.edit")}
                  </SecondaryButton>
                ) : null}
                {can(user, "QUALITY_PROCUREMENT_ENGINEER") &&
                row.status === "DRAFT" ? (
                  <SecondaryButton
                    icon={Send}
                    type="button"
                    onClick={() => run(`/procurement/${row.id}/submit`)}
                  >
                    {t("buttons.submit")}
                  </SecondaryButton>
                ) : null}
                {can(user, "MANAGEMENT", "FINANCE_ACCOUNTANT") &&
                row.status === "PENDING_APPROVAL" ? (
                  <SecondaryButton
                    icon={Check}
                    type="button"
                    onClick={() => run(`/procurement/${row.id}/approve`)}
                  >
                    {t("buttons.approve")}
                  </SecondaryButton>
                ) : null}
                {can(user, "FINANCE_ACCOUNTANT") &&
                row.status === "APPROVED" ? (
                  <SecondaryButton
                    icon={Wallet}
                    type="button"
                    onClick={() => run(`/procurement/${row.id}/pay`)}
                  >
                    {t("buttons.pay")}
                  </SecondaryButton>
                ) : null}
                {can(user, "QUALITY_PROCUREMENT_ENGINEER") &&
                row.status === "ORDERED" ? (
                  <SecondaryButton
                    icon={Package}
                    type="button"
                    onClick={() =>
                      run(`/procurement/${row.id}/receive`, {
                        sku,
                        name: stockName,
                        quantity: qty,
                        unit: "pcs",
                      })
                    }
                  >
                    {t("buttons.receive")}
                  </SecondaryButton>
                ) : null}
              </ActionRow>
            ),
          },
        ]}
      />
      {editingExpense &&
      can(user, "QUALITY_PROCUREMENT_ENGINEER", "FINANCE_ACCOUNTANT") ? (
        <Card title={t("buttons.edit")} icon={Pencil}>
          <form onSubmit={saveExpense} className="grid gap-3 md:grid-cols-2">
            <Field
              label={t("common.amount")}
              value={editExpenseAmount}
              onChange={setEditExpenseAmount}
            />
            <Field
              label={t("common.description")}
              value={editExpenseDescription}
              onChange={setEditExpenseDescription}
            />
            <PrimaryButton icon={Save} type="submit">
              {t("buttons.save")}
            </PrimaryButton>
            <SecondaryButton
              icon={X}
              type="button"
              onClick={() => setEditingExpense(null)}
            >
              {t("buttons.close")}
            </SecondaryButton>
          </form>
        </Card>
      ) : null}
      <h2 className="text-base font-semibold">{t("pages.expenses")}</h2>
      <DataTable
        rows={expenses.rows}
        empty={t("empty.noExpenses")}
        emptyIcon={Wallet}
        columns={[
          {
            header: t("common.status"),
            render: (row) => (
              <StatusBadge
                status={row.status === "ORDERED" ? "PAID" : row.status}
              />
            ),
          },
          {
            header: t("common.description"),
            render: (row) => row.description ?? "—",
          },
          {
            header: t("common.amount"),
            render: (row) =>
              `${row.amount ?? "—"} ${row.currency ?? ""}`.trim(),
          },
          {
            header: t("common.actions"),
            render: (row) => (
              <ActionRow>
                {can(
                  user,
                  "QUALITY_PROCUREMENT_ENGINEER",
                  "FINANCE_ACCOUNTANT",
                ) && row.status === "DRAFT" ? (
                  <SecondaryButton
                    icon={Pencil}
                    type="button"
                    onClick={() => {
                      setEditingExpense(row);
                      setEditExpenseAmount(String(row.amount ?? ""));
                      setEditExpenseDescription(row.description ?? "");
                    }}
                  >
                    {t("buttons.edit")}
                  </SecondaryButton>
                ) : null}
                {can(
                  user,
                  "QUALITY_PROCUREMENT_ENGINEER",
                  "FINANCE_ACCOUNTANT",
                ) && row.status === "DRAFT" ? (
                  <SecondaryButton
                    icon={Send}
                    type="button"
                    onClick={() => run(`/expenses/${row.id}/submit`)}
                  >
                    {t("buttons.submit")}
                  </SecondaryButton>
                ) : null}
                {can(user, "MANAGEMENT", "FINANCE_ACCOUNTANT") &&
                row.status === "PENDING_APPROVAL" ? (
                  <SecondaryButton
                    icon={Check}
                    type="button"
                    onClick={() => run(`/expenses/${row.id}/approve`)}
                  >
                    {t("buttons.approve")}
                  </SecondaryButton>
                ) : null}
                {can(user, "FINANCE_ACCOUNTANT") &&
                row.status === "APPROVED" ? (
                  <SecondaryButton
                    icon={Wallet}
                    type="button"
                    onClick={() => run(`/expenses/${row.id}/pay`)}
                  >
                    {t("buttons.pay")}
                  </SecondaryButton>
                ) : null}
              </ActionRow>
            ),
          },
        ]}
      />
      {editingStock && can(user, "QUALITY_PROCUREMENT_ENGINEER") ? (
        <Card title={t("buttons.edit")} icon={Pencil}>
          <form onSubmit={saveStock} className="grid gap-3 md:grid-cols-2">
            <Field
              label={t("common.name")}
              value={editStockName}
              onChange={setEditStockName}
            />
            <Field
              label={t("common.unit")}
              value={editStockUnit}
              onChange={setEditStockUnit}
            />
            <PrimaryButton icon={Save} type="submit">
              {t("buttons.save")}
            </PrimaryButton>
            <SecondaryButton
              icon={X}
              type="button"
              onClick={() => setEditingStock(null)}
            >
              {t("buttons.close")}
            </SecondaryButton>
          </form>
        </Card>
      ) : null}
      <h2 className="text-base font-semibold">{t("pages.stock")}</h2>
      <DataTable
        rows={stock.rows}
        empty={t("empty.noStock")}
        emptyIcon={Boxes}
        columns={[
          { header: t("common.sku"), render: (row) => row.sku },
          { header: t("common.name"), render: (row) => row.name },
          {
            header: t("common.quantity"),
            render: (row) =>
              `${row.quantity} ${row.unit === "pcs" ? t("common.pcs") : row.unit === "m2" ? t("common.m2") : row.unit}`,
          },
          {
            header: t("common.actions"),
            render: (row) =>
              can(user, "QUALITY_PROCUREMENT_ENGINEER") ? (
                <ActionRow>
                  <SecondaryButton
                    icon={Pencil}
                    type="button"
                    onClick={() => {
                      setEditingStock(row);
                      setEditStockName(row.name ?? "");
                      setEditStockUnit(row.unit ?? "");
                    }}
                  >
                    {t("buttons.edit")}
                  </SecondaryButton>
                  <SecondaryButton
                    icon={Plus}
                    type="button"
                    onClick={() =>
                      run(`/stock/${row.id}/move`, {
                        direction: "IN",
                        quantity: "1",
                      })
                    }
                  >
                    {t("buttons.receiveOne")}
                  </SecondaryButton>
                  <SecondaryButton
                    icon={Package}
                    type="button"
                    onClick={() =>
                      run(`/stock/${row.id}/move`, {
                        direction: "OUT",
                        quantity: "1",
                      })
                    }
                  >
                    {t("buttons.issueOne")}
                  </SecondaryButton>
                </ActionRow>
              ) : (
                "—"
              ),
          },
        ]}
      />
    </div>
  );
}

export function QualityPage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows("/quality-checks");
  const [workItems, setWorkItems] = useState<any[]>([]);
  const [workItemId, setWorkItemId] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [editNotes, setEditNotes] = useState("");
  useEffect(() => {
    if (user.role !== "CLIENT")
      api<any[]>("/work-items")
        .then(setWorkItems)
        .catch(() => undefined);
  }, [user.role]);
  const workTitle = (id: string) =>
    workItems.find((w) => w.id === id)?.title ?? shortId(id);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/quality-checks", {
        method: "POST",
        body: JSON.stringify({ workItemId }),
      });
      await reload();
    } catch (err) {
      setError(tError(err, "common.createFailed"));
    }
  }
  async function decide(id: string, status: string) {
    try {
      await api(`/quality-checks/${id}/decide`, {
        method: "POST",
        body: JSON.stringify({ status, clientVisible: true }),
      });
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  function startEdit(row: any) {
    setEditing(row);
    setEditNotes(row.notes ?? "");
  }
  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    try {
      await api(`/quality-checks/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({ notes: editNotes }),
      });
      setEditing(null);
      await reload();
    } catch (err) {
      setError(tError(err, "common.saveFailed"));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader
        icon={ClipboardCheck}
        title={t("pages.qualityChecks")}
        help={t("app.tagline")}
      />
      <ErrorBanner message={error} />
      {can(user, "QUALITY_PROCUREMENT_ENGINEER") ? (
        <Card title={t("pages.createCheck")} icon={Plus}>
          <form
            onSubmit={create}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <SelectField
                label={t("pages.workItems")}
                value={workItemId}
                onChange={setWorkItemId}
              >
                <option value="">{t("pages.workItems")}</option>
                {workItems.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.title} · {tStatus(w.status)}
                  </option>
                ))}
              </SelectField>
            </div>
            <PrimaryButton icon={Plus} type="submit">
              {t("buttons.create")}
            </PrimaryButton>
          </form>
        </Card>
      ) : null}
      {editing && can(user, "QUALITY_PROCUREMENT_ENGINEER") ? (
        <Card title={t("buttons.edit")} icon={Pencil}>
          <form onSubmit={saveEdit} className="grid gap-3 md:grid-cols-2">
            <Field
              label={t("common.notes")}
              value={editNotes}
              onChange={setEditNotes}
            />
            <PrimaryButton icon={Save} type="submit">
              {t("buttons.save")}
            </PrimaryButton>
            <SecondaryButton
              icon={X}
              type="button"
              onClick={() => setEditing(null)}
            >
              {t("buttons.close")}
            </SecondaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t("empty.noQualityChecks")}
        emptyIcon={ClipboardCheck}
        columns={[
          {
            header: t("pages.workItems"),
            render: (row) => workTitle(row.workItemId),
          },
          {
            header: t("common.status"),
            render: (row) => <StatusBadge status={row.status} />,
          },
          {
            header: t("common.actions"),
            render: (row) =>
              can(user, "QUALITY_PROCUREMENT_ENGINEER") &&
              row.status === "PENDING" ? (
                <ActionRow>
                  <SecondaryButton
                    icon={Pencil}
                    type="button"
                    onClick={() => startEdit(row)}
                  >
                    {t("buttons.edit")}
                  </SecondaryButton>
                  <SecondaryButton
                    icon={Check}
                    type="button"
                    onClick={() => decide(row.id, "PASSED")}
                  >
                    {t("buttons.pass")}
                  </SecondaryButton>
                  <DangerButton
                    icon={X}
                    type="button"
                    onClick={() => decide(row.id, "FAILED")}
                  >
                    {t("buttons.fail")}
                  </DangerButton>
                </ActionRow>
              ) : (
                "—"
              ),
          },
        ]}
      />
    </div>
  );
}

export function FinancePage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows("/finance/transactions");
  const [amount, setAmount] = useState("100.00");
  async function post(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/finance/transactions", {
        method: "POST",
        body: JSON.stringify({ kind: "PROGRESS", amount }),
      });
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  async function reverse(id: string) {
    try {
      await api(`/finance/transactions/${id}/reverse`, { method: "POST" });
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader
        icon={Wallet}
        title={t("pages.finance")}
        help={t("app.tagline")}
      />
      <ErrorBanner message={error} />
      {can(user, "FINANCE_ACCOUNTANT") ? (
        <p className="text-sm text-[#6b6560]">{t("pages.postedCannotEdit")}</p>
      ) : null}
      {can(user, "FINANCE_ACCOUNTANT") ? (
        <Card title={t("pages.postTransaction")} icon={Plus}>
          <form
            onSubmit={post}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <Field
              label={t("common.amount")}
              value={amount}
              onChange={setAmount}
            />
            <PrimaryButton icon={Save} type="submit">
              {t("buttons.post")}
            </PrimaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t("empty.noTransactions")}
        emptyIcon={Wallet}
        columns={[
          {
            header: t("common.kind"),
            render: (row) => <StatusBadge status={row.kind} />,
          },
          {
            header: t("common.amount"),
            render: (row) => formatMoney(row.amount),
          },
          {
            header: t("common.status"),
            render: (row) => <StatusBadge status={row.status} />,
          },
          {
            header: t("common.actions"),
            render: (row) =>
              can(user, "FINANCE_ACCOUNTANT") && row.kind !== "REVERSAL" ? (
                <SecondaryButton
                  icon={X}
                  type="button"
                  onClick={() => reverse(row.id)}
                >
                  {t("buttons.reverse")}
                </SecondaryButton>
              ) : (
                "—"
              ),
          },
        ]}
      />
    </div>
  );
}

export function ChangeOrdersPage({ user }: { user: User }) {
  const { t } = useI18n();
  const { rows, error, setError, reload } = useRows("/change-orders");
  const [contracts, setContracts] = useState<any[]>([]);
  const [contractId, setContractId] = useState("");
  const [title, setTitle] = useState("");
  const [amountDelta, setAmountDelta] = useState("0");
  const [editing, setEditing] = useState<any | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editAmount, setEditAmount] = useState("");
  useEffect(() => {
    if (user.role !== "CLIENT")
      api<any[]>("/contracts")
        .then(setContracts)
        .catch(() => undefined);
  }, [user.role]);
  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/change-orders", {
        method: "POST",
        body: JSON.stringify({ contractId, title, amountDelta }),
      });
      await reload();
    } catch (err) {
      setError(tError(err, "common.createFailed"));
    }
  }
  async function act(path: string, body?: object) {
    try {
      await api(path, {
        method: "POST",
        body: body ? JSON.stringify(body) : undefined,
      });
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  function startEdit(row: any) {
    setEditing(row);
    setEditTitle(row.title ?? "");
    setEditAmount(row.amountDelta?.amount ?? String(row.amountDelta ?? ""));
  }
  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    try {
      await api(`/change-orders/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({ title: editTitle, amountDelta: editAmount }),
      });
      setEditing(null);
      await reload();
    } catch (err) {
      setError(tError(err, "common.saveFailed"));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader
        icon={Boxes}
        title={t("pages.changeOrders")}
        help={t("app.tagline")}
      />
      <ErrorBanner message={error} />
      {can(user, "MANAGEMENT") ? (
        <Card title={t("pages.createChangeOrder")} icon={Plus}>
          <form onSubmit={create} className="grid gap-3 md:grid-cols-3">
            <SelectField
              label={t("pages.contracts")}
              value={contractId}
              onChange={setContractId}
            >
              <option value="">{t("pages.contracts")}</option>
              {contracts.map((c) => (
                <option key={c.id} value={c.id}>
                  {shortId(c.id)}
                </option>
              ))}
            </SelectField>
            <Field
              label={t("common.title")}
              value={title}
              onChange={setTitle}
            />
            <Field
              label={t("common.amount")}
              value={amountDelta}
              onChange={setAmountDelta}
            />
            <PrimaryButton icon={Save} type="submit">
              {t("buttons.save")}
            </PrimaryButton>
          </form>
        </Card>
      ) : null}
      {editing && can(user, "MANAGEMENT") ? (
        <Card title={t("buttons.edit")} icon={Pencil}>
          <form onSubmit={saveEdit} className="grid gap-3 md:grid-cols-2">
            <Field
              label={t("common.title")}
              value={editTitle}
              onChange={setEditTitle}
            />
            <Field
              label={t("common.amount")}
              value={editAmount}
              onChange={setEditAmount}
            />
            <PrimaryButton icon={Save} type="submit">
              {t("buttons.save")}
            </PrimaryButton>
            <SecondaryButton
              icon={X}
              type="button"
              onClick={() => setEditing(null)}
            >
              {t("buttons.close")}
            </SecondaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t("empty.noChangeOrders")}
        emptyIcon={Boxes}
        columns={[
          {
            header: t("common.title"),
            render: (row) => <span className="font-medium">{row.title}</span>,
          },
          {
            header: t("common.amount"),
            render: (row) => formatMoney(row.amountDelta),
          },
          {
            header: t("common.status"),
            render: (row) => <StatusBadge status={row.status} />,
          },
          {
            header: t("common.actions"),
            render: (row) => (
              <ActionRow>
                {can(user, "MANAGEMENT") && row.status === "DRAFT" ? (
                  <SecondaryButton
                    icon={Pencil}
                    type="button"
                    onClick={() => startEdit(row)}
                  >
                    {t("buttons.edit")}
                  </SecondaryButton>
                ) : null}
                {can(user, "MANAGEMENT") && row.status === "DRAFT" ? (
                  <SecondaryButton
                    icon={Send}
                    type="button"
                    onClick={() => act(`/change-orders/${row.id}/send`)}
                  >
                    {t("buttons.send")}
                  </SecondaryButton>
                ) : null}
                {user.role === "CLIENT" && row.status === "PENDING_CLIENT" ? (
                  <>
                    <SecondaryButton
                      icon={Check}
                      type="button"
                      onClick={() =>
                        act(`/change-orders/${row.id}/client-response`, {
                          decision: "APPROVED",
                        })
                      }
                    >
                      {t("buttons.approve")}
                    </SecondaryButton>
                    <DangerButton
                      icon={X}
                      type="button"
                      onClick={() =>
                        act(`/change-orders/${row.id}/client-response`, {
                          decision: "REJECTED",
                        })
                      }
                    >
                      {t("buttons.reject")}
                    </DangerButton>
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
  const { rows, error, setError, reload } = useRows("/handover");
  const [projects, setProjects] = useState<any[]>([]);
  const [projectId, setProjectId] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [editNotes, setEditNotes] = useState("");
  useEffect(() => {
    if (user.role !== "CLIENT")
      api<any[]>("/projects")
        .then(setProjects)
        .catch(() => undefined);
  }, [user.role]);
  const projectName = (id: string) =>
    projects.find((p) => p.id === id)?.name ?? shortId(id);
  const canEditHandover = can(
    user,
    "MANAGEMENT",
    "QUALITY_PROCUREMENT_ENGINEER",
  );
  async function act(path: string, body?: object) {
    try {
      await api(path, {
        method: "POST",
        body: body ? JSON.stringify(body) : undefined,
      });
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  function startEdit(row: any) {
    setEditing(row);
    setEditNotes(row.notes ?? "");
  }
  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    try {
      await api(`/handover/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({ notes: editNotes }),
      });
      setEditing(null);
      await reload();
    } catch (err) {
      setError(tError(err, "common.saveFailed"));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader
        icon={Package}
        title={t("pages.handover")}
        help={t("app.tagline")}
      />
      <ErrorBanner message={error} />
      {can(user, "MANAGEMENT") ? (
        <Card title={t("pages.startHandover")} icon={Plus}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <SelectField
                label={t("common.project")}
                value={projectId}
                onChange={setProjectId}
              >
                <option value="">{t("common.project")}</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </SelectField>
            </div>
            <PrimaryButton
              icon={Plus}
              type="button"
              onClick={() => act("/handover", { projectId })}
            >
              {t("buttons.startHandover")}
            </PrimaryButton>
          </div>
        </Card>
      ) : null}
      {editing && canEditHandover ? (
        <Card title={t("buttons.edit")} icon={Pencil}>
          <form onSubmit={saveEdit} className="grid gap-3 md:grid-cols-2">
            <Field
              label={t("common.notes")}
              value={editNotes}
              onChange={setEditNotes}
            />
            <PrimaryButton icon={Save} type="submit">
              {t("buttons.save")}
            </PrimaryButton>
            <SecondaryButton
              icon={X}
              type="button"
              onClick={() => setEditing(null)}
            >
              {t("buttons.close")}
            </SecondaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t("empty.noHandover")}
        emptyIcon={Package}
        columns={[
          {
            header: t("common.project"),
            render: (row) => projectName(row.projectId),
          },
          { header: t("common.notes"), render: (row) => row.notes ?? "—" },
          {
            header: t("common.status"),
            render: (row) => <StatusBadge status={row.status} />,
          },
          {
            header: t("common.actions"),
            render: (row) => (
              <ActionRow>
                {canEditHandover ? (
                  <SecondaryButton
                    icon={Pencil}
                    type="button"
                    onClick={() => startEdit(row)}
                  >
                    {t("buttons.edit")}
                  </SecondaryButton>
                ) : null}
                {can(user, "MANAGEMENT", "QUALITY_PROCUREMENT_ENGINEER") &&
                row.status === "PENDING_INTERNAL_REVIEW" ? (
                  <SecondaryButton
                    icon={Check}
                    type="button"
                    onClick={() => act(`/handover/${row.id}/internal-pass`)}
                  >
                    {t("buttons.internalPass")}
                  </SecondaryButton>
                ) : null}
                {user.role === "CLIENT" &&
                row.status === "PENDING_CLIENT_ACCEPTANCE" ? (
                  <SecondaryButton
                    icon={Check}
                    type="button"
                    onClick={() =>
                      act(`/handover/${row.id}/client-decision`, {
                        decision: "ACCEPTED",
                      })
                    }
                  >
                    {t("buttons.accept")}
                  </SecondaryButton>
                ) : null}
                {can(user, "MANAGEMENT") && row.status === "ACCEPTED" ? (
                  <SecondaryButton
                    icon={Package}
                    type="button"
                    onClick={() => act(`/handover/${row.id}/complete`)}
                  >
                    {t("buttons.markHandedOver")}
                  </SecondaryButton>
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
  const { rows, error, setError, reload } = useRows("/documents");
  const [properties, setProperties] = useState<any[]>([]);
  const [ownerId, setOwnerId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [editing, setEditing] = useState<any | null>(null);
  const [editName, setEditName] = useState("");
  useEffect(() => {
    api<any[]>("/properties")
      .then(setProperties)
      .catch(() => undefined);
  }, []);
  async function upload(event: FormEvent) {
    event.preventDefault();
    if (!file || !ownerId) return;
    const property = properties.find((row) => row.id === ownerId);
    const form = new FormData();
    form.append("file", file);
    form.append("ownerType", "property");
    form.append("ownerId", ownerId);
    const clientId = user.clientId ?? property?.clientId;
    if (clientId) form.append("clientId", clientId);
    try {
      await apiUpload("/documents", form);
      setFile(null);
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  function startEdit(row: any) {
    setEditing(row);
    setEditName(row.fileName ?? "");
  }
  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    try {
      await api(`/documents/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({ fileName: editName }),
      });
      setEditing(null);
      await reload();
    } catch (err) {
      setError(tError(err, "common.saveFailed"));
    }
  }
  const canEditDocs = can(
    user,
    "MANAGEMENT",
    "INTERIOR_DESIGN_ENGINEER",
    "QUALITY_PROCUREMENT_ENGINEER",
    "FINANCE_ACCOUNTANT",
  );
  return (
    <div className="space-y-5">
      <PageHeader
        icon={FileText}
        title={t("pages.documents")}
        help={t("app.tagline")}
      />
      <ErrorBanner message={error} />
      <Card title={t("pages.uploadFile")} icon={Upload}>
        <form onSubmit={upload} className="grid gap-3 md:grid-cols-2">
          <SelectField
            label={t("common.property")}
            value={ownerId}
            onChange={setOwnerId}
          >
            <option value="">{t("common.selectProperty")}</option>
            {properties.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </SelectField>
          <FileField label={t("pages.uploadFile")} onChange={setFile} />
          <PrimaryButton icon={Upload} type="submit">
            {t("buttons.upload")}
          </PrimaryButton>
        </form>
      </Card>
      {editing && canEditDocs ? (
        <Card title={t("buttons.edit")} icon={Pencil}>
          <form onSubmit={saveEdit} className="grid gap-3 md:grid-cols-2">
            <Field
              label={t("common.name")}
              value={editName}
              onChange={setEditName}
            />
            <PrimaryButton icon={Save} type="submit">
              {t("buttons.save")}
            </PrimaryButton>
            <SecondaryButton
              icon={X}
              type="button"
              onClick={() => setEditing(null)}
            >
              {t("buttons.close")}
            </SecondaryButton>
          </form>
        </Card>
      ) : null}
      <DataTable
        rows={rows}
        empty={t("empty.noDocuments")}
        emptyIcon={FileText}
        columns={[
          {
            header: t("common.name"),
            render: (row) => (
              <span className="font-medium">{row.fileName}</span>
            ),
          },
          {
            header: t("common.fileSize"),
            render: (row) => t("common.bytes", { n: row.sizeBytes ?? 0 }),
          },
          {
            header: t("common.actions"),
            render: (row) => (
              <ActionRow>
                {canEditDocs ? (
                  <SecondaryButton
                    icon={Pencil}
                    type="button"
                    onClick={() => startEdit(row)}
                  >
                    {t("buttons.edit")}
                  </SecondaryButton>
                ) : null}
                <SecondaryButton
                  icon={Download}
                  type="button"
                  onClick={() =>
                    apiDownload(`/documents/${row.id}/download`, row.fileName)
                  }
                >
                  {t("buttons.download")}
                </SecondaryButton>
              </ActionRow>
            ),
          },
        ]}
      />
    </div>
  );
}

export function SimpleListPage({
  kind,
  user,
}: {
  kind: "customers" | "workforce" | "users";
  user: User;
}) {
  const { t, tRole } = useI18n();
  const path =
    kind === "customers"
      ? "/customers"
      : kind === "workforce"
        ? "/workforce"
        : "/users";
  const { rows, error, setError, reload } = useRows(path);
  const title =
    kind === "customers"
      ? t("nav.customers")
      : kind === "workforce"
        ? t("nav.workforce")
        : t("nav.users");
  const icon =
    kind === "customers" ? Users : kind === "workforce" ? HardHat : Users;
  const [editing, setEditing] = useState<any | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editTrade, setEditTrade] = useState("");
  const [editSalary, setEditSalary] = useState("");
  const [editRole, setEditRole] = useState<Role>("MANAGEMENT");
  const [editActive, setEditActive] = useState("true");
  const canEditCustomers = kind === "customers" && can(user, "MANAGEMENT");
  const canEditWorkforce = kind === "workforce" && can(user, "MANAGEMENT");
  const canEditUsers = kind === "users" && user.role === "SUPER_ADMIN";

  function startEdit(row: any) {
    setEditing(row);
    setEditName(row.fullName ?? "");
    setEditPhone(row.phone ?? "");
    setEditEmail(row.email ?? "");
    setEditNotes(row.notes ?? "");
    setEditTrade(row.trade ?? "");
    setEditSalary(row.salaryAmount ?? "");
    setEditRole(row.role ?? "MANAGEMENT");
    setEditActive(row.isActive === false ? "false" : "true");
  }

  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    try {
      if (kind === "customers") {
        await api(`/customers/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            fullName: editName,
            phone: editPhone,
            email: editEmail || undefined,
            notes: editNotes,
          }),
        });
      } else if (kind === "workforce") {
        await api(`/workforce/workers/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            fullName: editName,
            trade: editTrade,
            salaryAmount: editSalary,
          }),
        });
      } else {
        await api(`/users/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            fullName: editName,
            role: editRole,
            isActive: editActive === "true",
          }),
        });
      }
      setEditing(null);
      await reload();
    } catch (err) {
      setError(tError(err, "common.saveFailed"));
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader icon={icon} title={title} help={t("app.tagline")} />
      <ErrorBanner message={error} />
      {editing && (canEditCustomers || canEditWorkforce || canEditUsers) ? (
        <Card title={t("buttons.edit")} icon={Pencil}>
          <form onSubmit={saveEdit} className="grid gap-3 md:grid-cols-2">
            <Field
              label={t("common.fullName")}
              value={editName}
              onChange={setEditName}
            />
            {kind === "customers" ? (
              <>
                <Field
                  label={t("common.phone")}
                  value={editPhone}
                  onChange={setEditPhone}
                />
                <Field
                  label={t("common.email")}
                  value={editEmail}
                  onChange={setEditEmail}
                />
                <Field
                  label={t("common.notes")}
                  value={editNotes}
                  onChange={setEditNotes}
                />
              </>
            ) : null}
            {kind === "workforce" ? (
              <>
                <Field
                  label={t("common.trade")}
                  value={editTrade}
                  onChange={setEditTrade}
                />
                <Field
                  label={t("common.salary")}
                  value={editSalary}
                  onChange={setEditSalary}
                />
              </>
            ) : null}
            {kind === "users" ? (
              <>
                <SelectField
                  label={t("common.role")}
                  value={editRole}
                  onChange={(value) => setEditRole(value as Role)}
                >
                  {STAFF_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {tRole(role)}
                    </option>
                  ))}
                </SelectField>
                <SelectField
                  label={t("common.status")}
                  value={editActive}
                  onChange={setEditActive}
                >
                  <option value="true">{t("common.active")}</option>
                  <option value="false">{t("common.inactive")}</option>
                </SelectField>
              </>
            ) : null}
            <PrimaryButton icon={Save} type="submit">
              {t("buttons.save")}
            </PrimaryButton>
            <SecondaryButton
              icon={X}
              type="button"
              onClick={() => setEditing(null)}
            >
              {t("buttons.close")}
            </SecondaryButton>
          </form>
        </Card>
      ) : null}
      {kind === "customers" ? (
        <DataTable
          rows={rows}
          empty={t("empty.noCustomers")}
          emptyIcon={Users}
          columns={[
            {
              header: t("common.fullName"),
              render: (row) => (
                <span className="font-medium">{row.fullName}</span>
              ),
            },
            { header: t("common.phone"), render: (row) => row.phone ?? "—" },
            { header: t("common.email"), render: (row) => row.email ?? "—" },
            {
              header: t("common.actions"),
              render: (row) =>
                canEditCustomers ? (
                  <SecondaryButton
                    icon={Pencil}
                    type="button"
                    onClick={() => startEdit(row)}
                  >
                    {t("buttons.edit")}
                  </SecondaryButton>
                ) : (
                  "—"
                ),
            },
          ]}
        />
      ) : null}
      {kind === "workforce" ? (
        <DataTable
          rows={rows}
          empty={t("empty.noWorkforce")}
          emptyIcon={HardHat}
          columns={[
            {
              header: t("common.fullName"),
              render: (row) => (
                <span className="font-medium">{row.fullName}</span>
              ),
            },
            { header: t("common.trade"), render: (row) => row.trade ?? "—" },
            {
              header: t("common.assignments"),
              render: (row) => String(row.assignments?.length ?? 0),
            },
            {
              header: t("common.salary"),
              render: (row) =>
                row.salaryAmount
                  ? `${row.salaryAmount} ${row.salaryCurrency ?? ""}`.trim()
                  : "—",
            },
            {
              header: t("common.actions"),
              render: (row) =>
                canEditWorkforce ? (
                  <SecondaryButton
                    icon={Pencil}
                    type="button"
                    onClick={() => startEdit(row)}
                  >
                    {t("buttons.edit")}
                  </SecondaryButton>
                ) : (
                  "—"
                ),
            },
          ]}
        />
      ) : null}
      {kind === "users" ? (
        <DataTable
          rows={rows}
          empty={t("empty.noUsers")}
          emptyIcon={Users}
          columns={[
            {
              header: t("common.fullName"),
              render: (row) => (
                <span className="font-medium">{row.fullName}</span>
              ),
            },
            { header: t("common.email"), render: (row) => row.email },
            { header: t("common.role"), render: (row) => tRole(row.role) },
            {
              header: t("common.status"),
              render: (row) => <ActiveBadge isActive={Boolean(row.isActive)} />,
            },
            {
              header: t("common.actions"),
              render: (row) =>
                canEditUsers ? (
                  <SecondaryButton
                    icon={Pencil}
                    type="button"
                    onClick={() => startEdit(row)}
                  >
                    {t("buttons.edit")}
                  </SecondaryButton>
                ) : (
                  "—"
                ),
            },
          ]}
        />
      ) : null}
    </div>
  );
}
