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
  ShieldCheck,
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
import { can, type WebUser } from "./auth";
import type { PermissionMeta } from "@dawood/contracts";
import { confirmKeys, FormModal, useConfirm } from "./dialogs";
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
  ListToolbar,
  LoadingState,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SelectField,
  shortId,
  StatusBadge,
  type ListPaging,
} from "./staff-ui";

type Role =
  | "SUPER_ADMIN"
  | "MANAGEMENT"
  | "INTERIOR_DESIGN_ENGINEER"
  | "QUALITY_PROCUREMENT_ENGINEER"
  | "EXECUTION_TEAM_WORKER"
  | "FINANCE_ACCOUNTANT"
  | "CLIENT";

type User = WebUser;

async function loadLookup(path: string) {
  const data = await api<any[] | { items?: any[] }>(path);
  return Array.isArray(data) ? data : (data.items ?? []);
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

type PagedRows = {
  items: any[];
  total: number;
  page: number;
  pageSize: number;
};

function useRows(path: string) {
  const { t } = useI18n();
  const [rows, setRows] = useState<any[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 20;
  const reload = () => {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
    });
    if (q.trim()) params.set("q", q.trim());
    return api<PagedRows | any[]>(`${path}?${params.toString()}`)
      .then((data) => {
        if (Array.isArray(data)) {
          setRows(data);
          setTotal(data.length);
          return;
        }
        setRows(data.items ?? []);
        setTotal(data.total ?? 0);
      })
      .catch((err) => setError(tError(err, "common.failedToLoad")));
  };
  useEffect(() => {
    void reload();
  }, [path, page, q]);
  const paging: ListPaging = { q, setQ, page, setPage, total, pageSize };
  return { rows, error, setError, reload, paging };
}

export function LeadsPage({ user }: { user: User }) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const { rows, error, setError, reload, paging } = useRows("/leads");
  const [createOpen, setCreateOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [siteAddress, setSiteAddress] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAddress, setEditAddress] = useState("");
  async function create(event: FormEvent) {
    event.preventDefault();
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveCreateTitle",
        "confirm.saveCreateBody",
        "buttons.saveLead",
      ))
    )
      return;
    try {
      await api("/leads", {
        method: "POST",
        body: JSON.stringify({ fullName, phone, siteAddress }),
      });
      setFullName("");
      setPhone("");
      setSiteAddress("");
      setCreateOpen(false);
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
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveEditTitle",
        "confirm.saveEditBody",
        "buttons.save",
      ))
    )
      return;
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
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.convertLeadTitle",
        "confirm.convertLeadBody",
        "buttons.convert",
      ))
    )
      return;
    try {
      await api(`/leads/${id}/convert`, { method: "POST" });
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  async function qualify(id: string) {
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.qualifyLeadTitle",
        "confirm.qualifyLeadBody",
        "buttons.qualify",
      ))
    )
      return;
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
  if (!can(user, "leads.read")) return <p>{t("common.forbidden")}</p>;
  return (
    <div className="space-y-5">
      <PageHeader
        icon={ClipboardList}
        title={t("pages.leads")}
        help={t("app.tagline")}
      />
      <ErrorBanner message={error} />
      {can(user, "leads.create") ? (
        <PrimaryButton
          icon={Plus}
          type="button"
          onClick={() => setCreateOpen(true)}
        >
          {t("pages.createLead")}
        </PrimaryButton>
      ) : null}
      <FormModal
        open={createOpen}
        title={t("pages.createLead")}
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={create} className="grid gap-3">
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
      </FormModal>
      <FormModal
        open={Boolean(editing)}
        title={t("buttons.edit")}
        onClose={() => setEditing(null)}
      >
        <form onSubmit={saveEdit} className="grid gap-3">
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
      </FormModal>
      <DataTable
        rows={rows}
        paging={paging}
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
                {can(user, "leads.update") ? (
                  <SecondaryButton
                    icon={Pencil}
                    type="button"
                    onClick={() => startEdit(lead)}
                  >
                    {t("buttons.edit")}
                  </SecondaryButton>
                ) : null}
                {can(user, "leads.change_status") && lead.status === "NEW" ? (
                  <SecondaryButton
                    icon={Check}
                    type="button"
                    onClick={() => qualify(lead.id)}
                  >
                    {t("buttons.qualify")}
                  </SecondaryButton>
                ) : null}
                {can(user, "leads.convert") &&
                [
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
  const confirm = useConfirm();
  const { rows, error, setError, reload, paging } = useRows("/properties");
  const [createOpen, setCreateOpen] = useState(false);
  const [customers, setCustomers] = useState<any[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [editName, setEditName] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editCity, setEditCity] = useState("");
  useEffect(() => {
    if (can(user, "customers.lookup", "customers.read"))
      loadLookup("/customers/lookup")
        .then(setCustomers)
        .catch(() => undefined);
  }, [user.permissions]);
  async function create(event: FormEvent) {
    event.preventDefault();
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveCreateTitle",
        "confirm.saveCreateBody",
        "buttons.saveProperty",
      ))
    )
      return;
    try {
      await api("/properties", {
        method: "POST",
        body: JSON.stringify({ customerId, name, address }),
      });
      setCreateOpen(false);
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
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveEditTitle",
        "confirm.saveEditBody",
        "buttons.save",
      ))
    )
      return;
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
      {can(user, "properties.create") ? (
        <PrimaryButton
          icon={Plus}
          type="button"
          onClick={() => setCreateOpen(true)}
        >
          {t("pages.createProperty")}
        </PrimaryButton>
      ) : null}
      <FormModal
        open={createOpen}
        title={t("pages.createProperty")}
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={create} className="grid gap-3">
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
      </FormModal>
      {can(user, "properties.update") ? (
        <FormModal
          open={Boolean(editing)}
          title={t("buttons.edit")}
          onClose={() => setEditing(null)}
        >
          <form onSubmit={saveEdit} className="grid gap-3">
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
        </FormModal>
      ) : null}
      <DataTable
        rows={rows}
        paging={paging}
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
              can(user, "properties.update") ? (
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
  const confirm = useConfirm();
  const { rows, error, setError, reload, paging } =
    useRows("/site-inspections");
  const [createOpen, setCreateOpen] = useState(false);
  const [properties, setProperties] = useState<any[]>([]);
  const [propertyId, setPropertyId] = useState("");
  const [measurements, setMeasurements] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [editMeasurements, setEditMeasurements] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [cancelling, setCancelling] = useState<any | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  useEffect(() => {
    loadLookup("/properties/lookup")
      .then(setProperties)
      .catch(() => undefined);
  }, []);
  const propertyName = (id: string) =>
    properties.find((p) => p.id === id)?.name ?? shortId(id);
  async function create(event: FormEvent) {
    event.preventDefault();
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveCreateTitle",
        "confirm.saveCreateBody",
        "buttons.createInspection",
      ))
    )
      return;
    try {
      await api("/site-inspections", {
        method: "POST",
        body: JSON.stringify({ propertyId, notes: measurements || undefined }),
      });
      setCreateOpen(false);
      await reload();
    } catch (err) {
      setError(tError(err, "common.createFailed"));
    }
  }
  async function complete(id: string) {
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.completeInspectionTitle",
        "confirm.completeInspectionBody",
        "buttons.complete",
      ))
    )
      return;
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
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveEditTitle",
        "confirm.saveEditBody",
        "buttons.save",
      ))
    )
      return;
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
  async function cancelInspection(event: FormEvent) {
    event.preventDefault();
    if (!cancelling) return;
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.cancelInspectionTitle",
        "confirm.cancelInspectionBody",
        "buttons.cancelInspection",
        true,
      ))
    )
      return;
    try {
      await api(`/site-inspections/${cancelling.id}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason: cancelReason }),
      });
      setCancelling(null);
      setCancelReason("");
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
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
      {can(user, "inspections.create") ? (
        <PrimaryButton
          icon={Plus}
          type="button"
          onClick={() => setCreateOpen(true)}
        >
          {t("pages.scheduleInspection")}
        </PrimaryButton>
      ) : null}
      <FormModal
        open={createOpen}
        title={t("pages.scheduleInspection")}
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={create} className="grid gap-3">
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
      </FormModal>
      {can(user, "inspections.update") ? (
        <FormModal
          open={Boolean(editing)}
          title={t("buttons.edit")}
          onClose={() => setEditing(null)}
        >
          <form onSubmit={saveEdit} className="grid gap-3">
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
        </FormModal>
      ) : null}
      {can(user, "inspections.cancel") ? (
        <FormModal
          open={Boolean(cancelling)}
          title={t("buttons.cancelInspection")}
          onClose={() => {
            setCancelling(null);
            setCancelReason("");
          }}
        >
          <form onSubmit={cancelInspection} className="grid gap-3">
            <Field
              label={t("common.reason")}
              value={cancelReason}
              onChange={setCancelReason}
            />
            <PrimaryButton icon={X} type="submit">
              {t("buttons.cancelInspection")}
            </PrimaryButton>
            <SecondaryButton
              icon={X}
              type="button"
              onClick={() => {
                setCancelling(null);
                setCancelReason("");
              }}
            >
              {t("buttons.close")}
            </SecondaryButton>
          </form>
        </FormModal>
      ) : null}
      <DataTable
        rows={rows}
        paging={paging}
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
              can(
                user,
                "inspections.update",
                "inspections.complete",
                "inspections.cancel",
              ) ? (
                <ActionRow>
                  {can(user, "inspections.update") &&
                  row.status !== "CANCELLED" &&
                  row.status !== "COMPLETED" ? (
                    <SecondaryButton
                      icon={Pencil}
                      type="button"
                      onClick={() => startEdit(row)}
                    >
                      {t("buttons.edit")}
                    </SecondaryButton>
                  ) : null}
                  {can(user, "inspections.complete") &&
                  row.status !== "COMPLETED" &&
                  row.status !== "CANCELLED" ? (
                    <SecondaryButton
                      icon={Check}
                      type="button"
                      onClick={() => complete(row.id)}
                    >
                      {t("buttons.complete")}
                    </SecondaryButton>
                  ) : null}
                  {can(user, "inspections.cancel") &&
                  row.status !== "COMPLETED" &&
                  row.status !== "CANCELLED" ? (
                    <SecondaryButton
                      icon={X}
                      type="button"
                      onClick={() => {
                        setCancelling(row);
                        setCancelReason("");
                      }}
                    >
                      {t("buttons.cancelInspection")}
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
  const confirm = useConfirm();
  const { rows, error, setError, reload, paging } = useRows("/designs");
  const [createOpen, setCreateOpen] = useState(false);
  const [properties, setProperties] = useState<any[]>([]);
  const [propertyId, setPropertyId] = useState("");
  const [title, setTitle] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSummary, setEditSummary] = useState("");
  useEffect(() => {
    loadLookup("/properties/lookup")
      .then(setProperties)
      .catch(() => undefined);
  }, []);
  const propertyName = (id: string) =>
    properties.find((p) => p.id === id)?.name ?? shortId(id);
  async function create(event: FormEvent) {
    event.preventDefault();
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveCreateTitle",
        "confirm.saveCreateBody",
        "buttons.saveDesign",
      ))
    )
      return;
    try {
      await api("/designs", {
        method: "POST",
        body: JSON.stringify({ propertyId, title }),
      });
      setCreateOpen(false);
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
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveEditTitle",
        "confirm.saveEditBody",
        "buttons.save",
      ))
    )
      return;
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
      {can(user, "designs.create") ? (
        <PrimaryButton
          icon={Plus}
          type="button"
          onClick={() => setCreateOpen(true)}
        >
          {t("pages.createDesign")}
        </PrimaryButton>
      ) : null}
      <FormModal
        open={createOpen}
        title={t("pages.createDesign")}
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={create} className="grid gap-3">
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
          <Field label={t("common.title")} value={title} onChange={setTitle} />
          <PrimaryButton icon={Save} type="submit">
            {t("buttons.saveDesign")}
          </PrimaryButton>
        </form>
      </FormModal>
      {can(user, "designs.update") ? (
        <FormModal
          open={Boolean(editing)}
          title={t("buttons.edit")}
          onClose={() => setEditing(null)}
        >
          <form onSubmit={saveEdit} className="grid gap-3">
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
        </FormModal>
      ) : null}
      <DataTable
        rows={rows}
        paging={paging}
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
                {can(user, "designs.update") &&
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
                {can(user, "designs.submit_review") &&
                (row.status === "DRAFT" ||
                  row.status === "REVISION_REQUESTED") ? (
                  <SecondaryButton
                    icon={Send}
                    type="button"
                    onClick={async () => {
                      if (
                        !(await confirmKeys(
                          confirm,
                          t,
                          "confirm.submitReviewTitle",
                          "confirm.submitReviewBody",
                          "buttons.submitReview",
                        ))
                      )
                        return;
                      await act(`/designs/${row.id}/submit-review`);
                    }}
                  >
                    {t("buttons.submitReview")}
                  </SecondaryButton>
                ) : null}
                {can(user, "designs.submit_client") &&
                row.status === "SUBMITTED_FOR_REVIEW" ? (
                  <SecondaryButton
                    icon={Send}
                    type="button"
                    onClick={async () => {
                      if (
                        !(await confirmKeys(
                          confirm,
                          t,
                          "confirm.sendDesignTitle",
                          "confirm.sendDesignBody",
                          "buttons.sendToClient",
                        ))
                      )
                        return;
                      await act(`/designs/${row.id}/submit-client`);
                    }}
                  >
                    {t("buttons.sendToClient")}
                  </SecondaryButton>
                ) : null}
                {can(user, "designs.client_decide") &&
                row.status === "PENDING_CLIENT_APPROVAL" ? (
                  <>
                    <SecondaryButton
                      icon={Check}
                      type="button"
                      onClick={async () => {
                        if (
                          !(await confirmKeys(
                            confirm,
                            t,
                            "confirm.approveDesignTitle",
                            "confirm.approveDesignBody",
                            "buttons.approve",
                          ))
                        )
                          return;
                        await act(`/designs/${row.id}/client-decision`, {
                          decision: "APPROVED",
                        });
                      }}
                    >
                      {t("buttons.approve")}
                    </SecondaryButton>
                    <DangerButton
                      icon={X}
                      type="button"
                      onClick={async () => {
                        if (
                          !(await confirmKeys(
                            confirm,
                            t,
                            "confirm.rejectDesignTitle",
                            "confirm.rejectDesignBody",
                            "buttons.reject",
                            true,
                          ))
                        )
                          return;
                        await act(`/designs/${row.id}/client-decision`, {
                          decision: "REJECTED",
                        });
                      }}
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
  const confirm = useConfirm();
  const { rows, error, setError, reload, paging } = useRows("/quotations");
  const [createOpen, setCreateOpen] = useState(false);
  const [lineOpen, setLineOpen] = useState(false);
  const [designs, setDesigns] = useState<any[]>([]);
  const [designId, setDesignId] = useState("");
  const [selected, setSelected] = useState<any | null>(null);
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("m2");
  const [unitSell, setUnitSell] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [termDrafts, setTermDrafts] = useState<any[]>([]);
  useEffect(() => {
    if (can(user, "designs.read"))
      loadLookup("/designs")
        .then(setDesigns)
        .catch(() => undefined);
  }, [user.permissions]);
  async function open(id: string) {
    try {
      const row = await api<any>(`/quotations/${id}`);
      setSelected(row);
      setTermDrafts(row.paymentTerms ?? []);
      setEditingId(null);
    } catch (err) {
      setError(tError(err, "common.failedToLoad"));
    }
  }
  async function saveTerms() {
    if (!selected) return;
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveEditTitle",
        "confirm.saveEditBody",
        "buttons.save",
      ))
    )
      return;
    try {
      const updated = await api<any>(
        `/quotations/${selected.id}/payment-terms`,
        {
          method: "POST",
          body: JSON.stringify({
            terms: termDrafts.map((term) => ({
              label: term.label,
              percent: String(term.percent),
              dueRule: term.dueRule,
              dueDays: term.dueDays ?? undefined,
            })),
          }),
        },
      );
      setSelected(updated);
      setTermDrafts(updated.paymentTerms ?? []);
      await reload();
    } catch (err) {
      setError(tError(err, "common.saveFailed"));
    }
  }
  async function create(event: FormEvent) {
    event.preventDefault();
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveCreateTitle",
        "confirm.saveCreateBody",
        "buttons.create",
      ))
    )
      return;
    try {
      const created = await api<any>("/quotations", {
        method: "POST",
        body: JSON.stringify({ designId }),
      });
      setCreateOpen(false);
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
    setLineOpen(true);
  }
  function clearLine() {
    setEditingId(null);
    setDescription("");
    setQuantity("1");
    setUnit("m2");
    setUnitSell("");
    setUnitCost("");
    setLineOpen(false);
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
    const confirmed = editingId
      ? await confirmKeys(
          confirm,
          t,
          "confirm.saveEditTitle",
          "confirm.saveEditBody",
          "buttons.saveLine",
        )
      : await confirmKeys(
          confirm,
          t,
          "confirm.saveCreateTitle",
          "confirm.saveCreateBody",
          "buttons.addLine",
        );
    if (!confirmed) return;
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
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.deleteTitle",
        "confirm.deleteBody",
        "buttons.delete",
        true,
      ))
    )
      return;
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
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.sendQuotationTitle",
        "confirm.sendQuotationBody",
        "buttons.send",
      ))
    )
      return;
    try {
      await api(`/quotations/${id}/send`, { method: "POST" });
      await reload();
      await open(id);
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  async function respond(id: string, decision: "ACCEPTED" | "REJECTED") {
    const confirmed =
      decision === "ACCEPTED"
        ? await confirmKeys(
            confirm,
            t,
            "confirm.acceptQuotationTitle",
            "confirm.acceptQuotationBody",
            "buttons.accept",
          )
        : await confirmKeys(
            confirm,
            t,
            "confirm.rejectQuotationTitle",
            "confirm.rejectQuotationBody",
            "buttons.reject",
            true,
          );
    if (!confirmed) return;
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
      {can(user, "quotations.create") ? (
        <PrimaryButton
          icon={Plus}
          type="button"
          onClick={() => setCreateOpen(true)}
        >
          {t("pages.createDraftQuotation")}
        </PrimaryButton>
      ) : null}
      <FormModal
        open={createOpen}
        title={t("pages.createDraftQuotation")}
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={create} className="grid gap-3">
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
          <PrimaryButton icon={Plus} type="submit">
            {t("buttons.create")}
          </PrimaryButton>
        </form>
      </FormModal>
      <DataTable
        rows={rows}
        paging={paging}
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
                {can(user, "quotations.update") && row.status === "DRAFT" ? (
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
                {can(user, "quotations.client_respond") &&
                row.status === "SENT" ? (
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
              {t("common.subtotal")}:{" "}
              {formatMoney(selected.subtotal ?? selected.sellTotal)}
            </p>
            <p className="text-sm">
              {t("common.tax")}: {formatMoney(selected.taxAmount)} (
              {selected.taxRate ?? "0"})
            </p>
            <p className="text-sm">
              {t("common.amount")}: {formatMoney(selected.sellTotal)}
            </p>
            {can(user, "quotations.internal_cost.read") &&
            selected.internalCost ? (
              <p className="text-sm">
                {t("common.internalCost")}: {formatMoney(selected.internalCost)}
              </p>
            ) : null}
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">{t("common.paymentTerms")}</p>
            {(can(user, "quotations.update") && selected.status === "DRAFT"
              ? termDrafts
              : (selected.paymentTerms ?? [])
            ).map((term: any, index: number) =>
              can(user, "quotations.update") && selected.status === "DRAFT" ? (
                <div
                  key={term.id ?? index}
                  className="grid gap-2 md:grid-cols-3"
                >
                  <Field
                    label={t("common.title")}
                    value={term.label}
                    onChange={(value) =>
                      setTermDrafts((rows) =>
                        rows.map((row, i) =>
                          i === index ? { ...row, label: value } : row,
                        ),
                      )
                    }
                  />
                  <Field
                    label={t("common.percent")}
                    value={String(term.percent)}
                    onChange={(value) =>
                      setTermDrafts((rows) =>
                        rows.map((row, i) =>
                          i === index ? { ...row, percent: value } : row,
                        ),
                      )
                    }
                  />
                  <p className="self-end text-sm text-[#6b6560]">
                    {term.dueRule}
                  </p>
                </div>
              ) : (
                <p key={term.id} className="text-sm text-[#6b6560]">
                  {term.sequence}. {term.label} · {term.percent}% ·{" "}
                  {term.dueRule}
                </p>
              ),
            )}
            {can(user, "quotations.update") && selected.status === "DRAFT" ? (
              <SecondaryButton
                icon={Save}
                type="button"
                onClick={() => saveTerms()}
              >
                {t("buttons.save")}
              </SecondaryButton>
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
                {can(user, "quotations.update") &&
                selected.status === "DRAFT" ? (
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
          {can(user, "quotations.update") && selected.status === "DRAFT" ? (
            <PrimaryButton
              icon={Plus}
              type="button"
              onClick={() => {
                clearLine();
                setLineOpen(true);
              }}
            >
              {t("buttons.addLine")}
            </PrimaryButton>
          ) : null}
          <FormModal
            open={lineOpen}
            title={editingId ? t("buttons.saveLine") : t("buttons.addLine")}
            onClose={clearLine}
          >
            <form onSubmit={saveLine} className="grid gap-3">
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
          </FormModal>
        </Card>
      ) : null}
    </div>
  );
}

export function ContractsPage({ user }: { user: User }) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const { rows, error, setError, reload, paging } = useRows("/contracts");
  const [createOpen, setCreateOpen] = useState(false);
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
    if (can(user, "quotations.read"))
      loadLookup("/quotations")
        .then(setQuotations)
        .catch(() => undefined);
  }, [user.permissions]);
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
  async function createContract(event: FormEvent) {
    event.preventDefault();
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveCreateTitle",
        "confirm.saveCreateBody",
        "buttons.create",
      ))
    )
      return;
    await act("/contracts", { quotationId });
    setCreateOpen(false);
  }
  function startEdit(row: any) {
    setEditingId(row.id);
    setScopeSummary(row.scopeSummary || t("defaults.finishingWorks"));
    setPaymentSchedule(row.paymentSchedule || t("defaults.paymentSchedule"));
  }
  async function saveEdit(id: string) {
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveEditTitle",
        "confirm.saveEditBody",
        "buttons.save",
      ))
    )
      return;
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
      {can(user, "contracts.create") ? (
        <PrimaryButton
          icon={Plus}
          type="button"
          onClick={() => setCreateOpen(true)}
        >
          {t("pages.createContract")}
        </PrimaryButton>
      ) : null}
      <FormModal
        open={createOpen}
        title={t("pages.createContract")}
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={createContract} className="grid gap-3">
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
          <PrimaryButton icon={Plus} type="submit">
            {t("buttons.create")}
          </PrimaryButton>
        </form>
      </FormModal>
      <ListToolbar paging={paging} />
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
                  {t("common.originalAmount")}: {formatMoney(row.totalAmount)}
                </div>
                <div className="text-sm text-[#6b6560]">
                  {t("common.currentAmount")}:{" "}
                  {formatMoney(row.currentAmount ?? row.totalAmount)}
                </div>
                <div className="text-sm text-[#6b6560]">
                  {t("common.outstanding")}: {formatMoney(row.outstanding)}
                </div>
                {(row.installments ?? []).map((item: any) => (
                  <div key={item.id} className="text-sm text-[#6b6560]">
                    {item.sequence}. {item.label}:{" "}
                    {formatMoney(item.paidAmount)} / {formatMoney(item.amount)}{" "}
                    · {item.status}
                  </div>
                ))}
                {(row.payments ?? [])
                  .filter(
                    (payment: any) => payment.status === "PENDING_APPROVAL",
                  )
                  .map((payment: any) => (
                    <div key={payment.id} className="text-sm text-[#6b6560]">
                      {t("common.pendingPayment")}:{" "}
                      {formatMoney(payment.amount)}
                    </div>
                  ))}
              </div>
              <StatusBadge status={row.status} />
            </div>
            {can(
              user,
              "contracts.update",
              "contracts.prepare",
              "contracts.submit",
            ) && row.status === "DRAFT" ? (
              <div className="grid gap-3 md:grid-cols-2">
                {can(user, "contracts.update") ? (
                  <SecondaryButton
                    icon={Pencil}
                    type="button"
                    onClick={() => startEdit(row)}
                  >
                    {t("buttons.edit")}
                  </SecondaryButton>
                ) : null}
                {can(user, "contracts.prepare") ? (
                  <SecondaryButton
                    icon={Pencil}
                    type="button"
                    onClick={async () => {
                      if (
                        !(await confirmKeys(
                          confirm,
                          t,
                          "confirm.prepareContractTitle",
                          "confirm.prepareContractBody",
                          "buttons.prepare",
                        ))
                      )
                        return;
                      await act(`/contracts/${row.id}/prepare`, {
                        scopeSummary,
                        paymentSchedule,
                      });
                    }}
                  >
                    {t("buttons.prepare")}
                  </SecondaryButton>
                ) : null}
                {can(user, "contracts.submit") ? (
                  <SecondaryButton
                    icon={Send}
                    type="button"
                    onClick={async () => {
                      if (
                        !(await confirmKeys(
                          confirm,
                          t,
                          "confirm.submitContractTitle",
                          "confirm.submitContractBody",
                          "buttons.submit",
                        ))
                      )
                        return;
                      await act(`/contracts/${row.id}/submit`);
                    }}
                  >
                    {t("buttons.submit")}
                  </SecondaryButton>
                ) : null}
              </div>
            ) : null}
            {can(user, "contracts.approve") &&
            row.status === "PENDING_APPROVAL" ? (
              <SecondaryButton
                icon={Check}
                type="button"
                onClick={async () => {
                  if (
                    !(await confirmKeys(
                      confirm,
                      t,
                      "confirm.approveContractTitle",
                      "confirm.approveContractBody",
                      "buttons.approve",
                    ))
                  )
                    return;
                  await act(`/contracts/${row.id}/approve`);
                }}
              >
                {t("buttons.approve")}
              </SecondaryButton>
            ) : null}
            {can(user, "contracts.sign") && row.status === "APPROVED" ? (
              <SecondaryButton
                icon={Check}
                type="button"
                onClick={async () => {
                  if (
                    !(await confirmKeys(
                      confirm,
                      t,
                      "confirm.signContractTitle",
                      "confirm.signContractBody",
                      "buttons.recordSign",
                    ))
                  )
                    return;
                  await act(`/contracts/${row.id}/sign`);
                }}
              >
                {t("buttons.recordSign")}
              </SecondaryButton>
            ) : null}
            {can(user, "contracts.record_payment") &&
            [
              "CONTRACT_SIGNED",
              "AWAITING_INITIAL_PAYMENT",
              "READY_FOR_EXECUTION",
              "IN_PROGRESS",
              "COMPLETED",
            ].includes(row.status) ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <Field
                  label={t("common.amount")}
                  value={amount}
                  onChange={setAmount}
                />
                <SecondaryButton
                  icon={Wallet}
                  type="button"
                  onClick={async () => {
                    if (
                      !(await confirmKeys(
                        confirm,
                        t,
                        "confirm.recordPaymentTitle",
                        "confirm.recordPaymentBody",
                        "buttons.recordPayment",
                      ))
                    )
                      return;
                    await act(`/contracts/${row.id}/payments`, { amount });
                  }}
                >
                  {t("buttons.recordPayment")}
                </SecondaryButton>
              </div>
            ) : null}
            {can(user, "contracts.approve_payment")
              ? (row.payments ?? [])
                  .filter(
                    (payment: any) => payment.status === "PENDING_APPROVAL",
                  )
                  .map((payment: any) => (
                    <SecondaryButton
                      key={payment.id}
                      icon={Check}
                      type="button"
                      onClick={async () => {
                        if (
                          !(await confirmKeys(
                            confirm,
                            t,
                            "confirm.approvePaymentTitle",
                            "confirm.approvePaymentBody",
                            "buttons.approve",
                          ))
                        )
                          return;
                        await act(
                          `/contracts/${row.id}/payments/${payment.id}/approve`,
                        );
                      }}
                    >
                      {t("buttons.approvePayment")}
                    </SecondaryButton>
                  ))
              : null}
            <FormModal
              open={editingId === row.id}
              title={t("buttons.edit")}
              onClose={() => setEditingId(null)}
            >
              <div className="grid gap-3">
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
              </div>
            </FormModal>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function ProjectsPage({ user }: { user: User }) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const { rows, error, setError, reload, paging } = useRows("/projects");
  const [createOpen, setCreateOpen] = useState(false);
  const [contracts, setContracts] = useState<any[]>([]);
  const [contractId, setContractId] = useState("");
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [editName, setEditName] = useState("");
  useEffect(() => {
    if (can(user, "contracts.read"))
      loadLookup("/contracts")
        .then(setContracts)
        .catch(() => undefined);
  }, [user.permissions]);
  async function create(event: FormEvent) {
    event.preventDefault();
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveCreateTitle",
        "confirm.saveCreateBody",
        "buttons.openProject",
      ))
    )
      return;
    try {
      await api("/projects", {
        method: "POST",
        body: JSON.stringify({ contractId, name }),
      });
      setCreateOpen(false);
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
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveEditTitle",
        "confirm.saveEditBody",
        "buttons.save",
      ))
    )
      return;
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
      {can(user, "projects.create") ? (
        <PrimaryButton
          icon={Plus}
          type="button"
          onClick={() => setCreateOpen(true)}
        >
          {t("pages.openProject")}
        </PrimaryButton>
      ) : null}
      <FormModal
        open={createOpen}
        title={t("pages.openProject")}
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={create} className="grid gap-3">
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
      </FormModal>
      {can(user, "projects.update") ? (
        <FormModal
          open={Boolean(editing)}
          title={t("buttons.edit")}
          onClose={() => setEditing(null)}
        >
          <form onSubmit={saveEdit} className="grid gap-3">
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
        </FormModal>
      ) : null}
      <DataTable
        rows={rows}
        paging={paging}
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
              can(user, "projects.update") ? (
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
  const confirm = useConfirm();
  const { rows, error, setError, reload, paging } = useRows("/work-items");
  const [createOpen, setCreateOpen] = useState(false);
  const [projects, setProjects] = useState<any[]>([]);
  const [projectId, setProjectId] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("GENERAL");
  const [workerId, setWorkerId] = useState("");
  const {
    rows: tasks,
    reload: reloadTasks,
    paging: tasksPaging,
  } = useRows("/corrective-tasks");
  const [editing, setEditing] = useState<any | null>(null);
  const [editTitle, setEditTitle] = useState("");
  useEffect(() => {
    loadLookup("/projects/lookup")
      .then(setProjects)
      .catch(() => undefined);
  }, []);
  const projectName = (id: string) =>
    projects.find((p) => p.id === id)?.name ?? shortId(id);
  async function create(event: FormEvent) {
    event.preventDefault();
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveCreateTitle",
        "confirm.saveCreateBody",
        "buttons.createWorkItem",
      ))
    )
      return;
    try {
      await api("/work-items", {
        method: "POST",
        body: JSON.stringify({ projectId, title, category }),
      });
      setCreateOpen(false);
      await reload();
    } catch (err) {
      setError(tError(err, "common.createFailed"));
    }
  }
  async function assign(id: string) {
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.assignWorkTitle",
        "confirm.assignWorkBody",
        "buttons.assign",
      ))
    )
      return;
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
    const confirmed =
      next === "IN_PROGRESS"
        ? await confirmKeys(
            confirm,
            t,
            "confirm.startWorkTitle",
            "confirm.startWorkBody",
            "buttons.start",
          )
        : next === "PENDING_INSPECTION"
          ? await confirmKeys(
              confirm,
              t,
              "confirm.submitWorkTitle",
              "confirm.submitWorkBody",
              "buttons.submitInspection",
            )
          : await confirmKeys(
              confirm,
              t,
              "confirm.completeWorkTitle",
              "confirm.completeWorkBody",
              "buttons.complete",
            );
    if (!confirmed) return;
    try {
      await api(`/work-items/${id}/status`, {
        method: "POST",
        body: JSON.stringify({ status: next }),
      });
      await reload();
      await reloadTasks();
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
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveEditTitle",
        "confirm.saveEditBody",
        "buttons.save",
      ))
    )
      return;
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
      {can(user, "work_items.create") ? (
        <PrimaryButton
          icon={Plus}
          type="button"
          onClick={() => setCreateOpen(true)}
        >
          {t("pages.createAndAssign")}
        </PrimaryButton>
      ) : null}
      <FormModal
        open={createOpen}
        title={t("pages.createAndAssign")}
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={create} className="grid gap-3">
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
          <Field label={t("common.title")} value={title} onChange={setTitle} />
          <SelectField
            label={t("common.category")}
            value={category}
            onChange={setCategory}
          >
            <option value="GENERAL">{t("workCategories.GENERAL")}</option>
            <option value="ELECTRICAL">{t("workCategories.ELECTRICAL")}</option>
            <option value="PLUMBING">{t("workCategories.PLUMBING")}</option>
            <option value="CONCEALMENT">
              {t("workCategories.CONCEALMENT")}
            </option>
            <option value="FINISHING">{t("workCategories.FINISHING")}</option>
          </SelectField>
          <Field
            label={t("common.workerUserId")}
            value={workerId}
            onChange={setWorkerId}
          />
          <PrimaryButton icon={Plus} type="submit">
            {t("buttons.createWorkItem")}
          </PrimaryButton>
        </form>
      </FormModal>
      {can(user, "work_items.update") ? (
        <FormModal
          open={Boolean(editing)}
          title={t("buttons.edit")}
          onClose={() => setEditing(null)}
        >
          <form onSubmit={saveEdit} className="grid gap-3">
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
        </FormModal>
      ) : null}
      <DataTable
        rows={rows}
        paging={paging}
        empty={t("empty.noWorkItems")}
        emptyIcon={Hammer}
        columns={[
          {
            header: t("common.title"),
            render: (row) => <span className="font-medium">{row.title}</span>,
          },
          {
            header: t("common.category"),
            render: (row) => t(`workCategories.${row.category ?? "GENERAL"}`),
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
                {can(user, "work_items.update") ? (
                  <SecondaryButton
                    icon={Pencil}
                    type="button"
                    onClick={() => startEdit(row)}
                  >
                    {t("buttons.edit")}
                  </SecondaryButton>
                ) : null}
                {can(user, "work_items.assign") ? (
                  <SecondaryButton
                    icon={UserPlus}
                    type="button"
                    onClick={() => assign(row.id)}
                  >
                    {t("buttons.assign")}
                  </SecondaryButton>
                ) : null}
                {can(user, "work_items.update") && row.status === "APPROVED" ? (
                  <SecondaryButton
                    icon={Check}
                    type="button"
                    onClick={() => status(row.id, "COMPLETED")}
                  >
                    {t("buttons.complete")}
                  </SecondaryButton>
                ) : null}
                {can(user, "work_items.change_status") &&
                (row.status === "READY" ||
                  row.status === "REJECTED" ||
                  row.status === "REWORK_REQUIRED") ? (
                  <SecondaryButton
                    icon={Hammer}
                    type="button"
                    onClick={() => status(row.id, "IN_PROGRESS")}
                  >
                    {t("buttons.start")}
                  </SecondaryButton>
                ) : null}
                {can(user, "work_items.change_status") &&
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
      <DataTable
        rows={tasks}
        paging={tasksPaging}
        empty={t("empty.noCorrectiveTasks")}
        emptyIcon={ClipboardCheck}
        columns={[
          {
            header: t("pages.correctiveTasks"),
            render: (row) => <span className="font-medium">{row.title}</span>,
          },
          {
            header: t("common.status"),
            render: (row) => <StatusBadge status={row.status} />,
          },
          {
            header: t("common.actions"),
            render: (row) =>
              row.status === "OPEN" &&
              can(user, "corrective_tasks.complete") ? (
                <SecondaryButton
                  icon={Check}
                  type="button"
                  onClick={async () => {
                    if (
                      !(await confirmKeys(
                        confirm,
                        t,
                        "confirm.completeCorrectiveTitle",
                        "confirm.completeCorrectiveBody",
                        "buttons.complete",
                      ))
                    )
                      return;
                    try {
                      await api(`/corrective-tasks/${row.id}/complete`, {
                        method: "POST",
                      });
                      await reloadTasks();
                    } catch (err) {
                      setError(tError(err, "common.actionFailed"));
                    }
                  }}
                >
                  {t("buttons.complete")}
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

export function DailyReportsPage({ user }: { user: User }) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const { rows, error, setError, reload, paging } = useRows("/daily-reports");
  const [createOpen, setCreateOpen] = useState(false);
  const [projects, setProjects] = useState<any[]>([]);
  const [projectId, setProjectId] = useState("");
  const [summary, setSummary] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [editSummary, setEditSummary] = useState("");
  useEffect(() => {
    loadLookup("/projects/lookup")
      .then(setProjects)
      .catch(() => undefined);
  }, []);
  const projectName = (id: string) =>
    projects.find((p) => p.id === id)?.name ?? shortId(id);
  async function create(event: FormEvent) {
    event.preventDefault();
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveCreateTitle",
        "confirm.saveCreateBody",
        "buttons.saveReport",
      ))
    )
      return;
    try {
      await api("/daily-reports", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          reportDate: new Date().toISOString().slice(0, 10),
          summary,
        }),
      });
      setCreateOpen(false);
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
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveEditTitle",
        "confirm.saveEditBody",
        "buttons.save",
      ))
    )
      return;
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
      {can(user, "daily_reports.create") ? (
        <PrimaryButton
          icon={Plus}
          type="button"
          onClick={() => setCreateOpen(true)}
        >
          {t("pages.writeDailyReport")}
        </PrimaryButton>
      ) : null}
      <FormModal
        open={createOpen}
        title={t("pages.writeDailyReport")}
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={create} className="grid gap-3">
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
      </FormModal>
      {can(user, "daily_reports.update") ? (
        <FormModal
          open={Boolean(editing)}
          title={t("buttons.edit")}
          onClose={() => setEditing(null)}
        >
          <form onSubmit={saveEdit} className="grid gap-3">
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
        </FormModal>
      ) : null}
      <DataTable
        rows={rows}
        paging={paging}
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
              can(user, "daily_reports.update") ? (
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
  const confirm = useConfirm();
  const purchases = useRows("/procurement");
  const expenses = useRows("/expenses");
  const stock = useRows("/stock");
  const receipts = useRows("/receipts");
  const usage = useRows("/material-usage");
  const substitutions = useRows("/substitutions");
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [stockOpen, setStockOpen] = useState(false);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [receiveFor, setReceiveFor] = useState<any | null>(null);
  const [inspectFor, setInspectFor] = useState<any | null>(null);
  const [amendFor, setAmendFor] = useState<any | null>(null);
  const [usageOpen, setUsageOpen] = useState(false);
  const [subOpen, setSubOpen] = useState(false);
  const [amount, setAmount] = useState("100.00");
  const [description, setDescription] = useState(() =>
    t("defaults.siteExpense"),
  );
  const [sku, setSku] = useState("PAINT-01");
  const [stockName, setStockName] = useState(() => t("defaults.paint"));
  const [qty, setQty] = useState("10");
  const [unit, setUnit] = useState("pcs");
  const [unitPrice, setUnitPrice] = useState("10.00");
  const [receiveQty, setReceiveQty] = useState("1");
  const [amendQty, setAmendQty] = useState("1");
  const [amendReason, setAmendReason] = useState("");
  const [projects, setProjects] = useState<any[]>([]);
  const [projectId, setProjectId] = useState("");
  const [usageStockId, setUsageStockId] = useState("");
  const [fromStockId, setFromStockId] = useState("");
  const [toStockId, setToStockId] = useState("");
  const [subReason, setSubReason] = useState("");
  const [editingPurchase, setEditingPurchase] = useState<any | null>(null);
  const [editPurchaseAmount, setEditPurchaseAmount] = useState("");
  const [editingExpense, setEditingExpense] = useState<any | null>(null);
  const [editExpenseAmount, setEditExpenseAmount] = useState("");
  const [editExpenseDescription, setEditExpenseDescription] = useState("");
  const [editingStock, setEditingStock] = useState<any | null>(null);
  const [editStockName, setEditStockName] = useState("");
  const [editStockUnit, setEditStockUnit] = useState("");
  useEffect(() => {
    loadLookup("/projects/lookup")
      .then(setProjects)
      .catch(() => undefined);
  }, []);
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
        receipts.reload(),
        usage.reload(),
        substitutions.reload(),
      ]);
    } catch (err) {
      purchases.setError(tError(err, "common.actionFailed"));
    }
  }
  async function savePurchase(event: FormEvent) {
    event.preventDefault();
    if (!editingPurchase) return;
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveEditTitle",
        "confirm.saveEditBody",
        "buttons.save",
      ))
    )
      return;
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
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveEditTitle",
        "confirm.saveEditBody",
        "buttons.save",
      ))
    )
      return;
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
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveEditTitle",
        "confirm.saveEditBody",
        "buttons.save",
      ))
    )
      return;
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
      <div className="flex flex-wrap gap-2">
        {can(user, "procurement.create") || can(user, "stock.create") ? (
          <>
            {can(user, "procurement.create") ? (
              <PrimaryButton
                icon={Plus}
                type="button"
                onClick={() => setPurchaseOpen(true)}
              >
                {t("pages.createPurchase")}
              </PrimaryButton>
            ) : null}
            {can(user, "stock.create") ? (
              <PrimaryButton
                icon={Boxes}
                type="button"
                onClick={() => setStockOpen(true)}
              >
                {t("pages.createStockItem")}
              </PrimaryButton>
            ) : null}
          </>
        ) : null}
        {can(user, "expenses.create") ? (
          <PrimaryButton
            icon={Wallet}
            type="button"
            onClick={() => setExpenseOpen(true)}
          >
            {t("pages.createExpense")}
          </PrimaryButton>
        ) : null}
      </div>
      <FormModal
        open={purchaseOpen}
        title={t("pages.createPurchase")}
        onClose={() => setPurchaseOpen(false)}
      >
        <div className="grid gap-3">
          <Field label={t("common.sku")} value={sku} onChange={setSku} />
          <Field
            label={t("common.name")}
            value={stockName}
            onChange={setStockName}
          />
          <Field label={t("common.quantity")} value={qty} onChange={setQty} />
          <Field label={t("common.unit")} value={unit} onChange={setUnit} />
          <Field
            label={t("common.unitPrice")}
            value={unitPrice}
            onChange={setUnitPrice}
          />
          <PrimaryButton
            icon={Plus}
            type="button"
            onClick={async () => {
              if (
                !(await confirmKeys(
                  confirm,
                  t,
                  "confirm.saveCreateTitle",
                  "confirm.saveCreateBody",
                  "buttons.createDraftPurchase",
                ))
              )
                return;
              await run("/procurement", {
                lines: [
                  { sku, name: stockName, unit, quantity: qty, unitPrice },
                ],
              });
              setPurchaseOpen(false);
            }}
          >
            {t("buttons.createDraftPurchase")}
          </PrimaryButton>
        </div>
      </FormModal>
      <FormModal
        open={stockOpen}
        title={t("pages.createStockItem")}
        onClose={() => setStockOpen(false)}
      >
        <div className="grid gap-3">
          <Field label={t("common.sku")} value={sku} onChange={setSku} />
          <Field
            label={t("common.name")}
            value={stockName}
            onChange={setStockName}
          />
          <Field label={t("common.quantity")} value={qty} onChange={setQty} />
          <PrimaryButton
            icon={Save}
            type="button"
            onClick={async () => {
              if (
                !(await confirmKeys(
                  confirm,
                  t,
                  "confirm.saveCreateTitle",
                  "confirm.saveCreateBody",
                  "buttons.saveStock",
                ))
              )
                return;
              await run("/stock", {
                sku,
                name: stockName,
                quantity: qty,
                unit: "pcs",
              });
              setStockOpen(false);
            }}
          >
            {t("buttons.saveStock")}
          </PrimaryButton>
        </div>
      </FormModal>
      <FormModal
        open={expenseOpen}
        title={t("pages.createExpense")}
        onClose={() => setExpenseOpen(false)}
      >
        <div className="grid gap-3">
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
            onClick={async () => {
              if (
                !(await confirmKeys(
                  confirm,
                  t,
                  "confirm.saveCreateTitle",
                  "confirm.saveCreateBody",
                  "buttons.saveExpense",
                ))
              )
                return;
              await run("/expenses", { amount, description });
              setExpenseOpen(false);
            }}
          >
            {t("buttons.saveExpense")}
          </PrimaryButton>
        </div>
      </FormModal>
      {can(user, "procurement.update") ? (
        <FormModal
          open={Boolean(editingPurchase)}
          title={t("buttons.edit")}
          onClose={() => setEditingPurchase(null)}
        >
          <form onSubmit={savePurchase} className="grid gap-3">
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
        </FormModal>
      ) : null}
      <h2 className="text-base font-semibold">{t("pages.purchases")}</h2>
      <DataTable
        rows={purchases.rows}
        paging={purchases.paging}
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
            header: t("pages.purchaseLines"),
            render: (row) =>
              (row.lines ?? [])
                .map(
                  (line: any) =>
                    `${line.sku} ${line.receivedQty}/${line.quantity} ${line.unit}`,
                )
                .join(", ") || "—",
          },
          {
            header: t("common.actions"),
            render: (row) => (
              <ActionRow>
                {can(user, "procurement.update") && row.status === "DRAFT" ? (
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
                {can(user, "procurement.submit") && row.status === "DRAFT" ? (
                  <SecondaryButton
                    icon={Send}
                    type="button"
                    onClick={async () => {
                      if (
                        !(await confirmKeys(
                          confirm,
                          t,
                          "confirm.submitPurchaseTitle",
                          "confirm.submitPurchaseBody",
                          "buttons.submit",
                        ))
                      )
                        return;
                      await run(`/procurement/${row.id}/submit`);
                    }}
                  >
                    {t("buttons.submit")}
                  </SecondaryButton>
                ) : null}
                {can(user, "procurement.approve") &&
                row.status === "PENDING_APPROVAL" ? (
                  <SecondaryButton
                    icon={Check}
                    type="button"
                    onClick={async () => {
                      if (
                        !(await confirmKeys(
                          confirm,
                          t,
                          "confirm.approvePurchaseTitle",
                          "confirm.approvePurchaseBody",
                          "buttons.approve",
                        ))
                      )
                        return;
                      await run(`/procurement/${row.id}/approve`);
                    }}
                  >
                    {t("buttons.approve")}
                  </SecondaryButton>
                ) : null}
                {can(user, "procurement.pay") && row.status === "APPROVED" ? (
                  <SecondaryButton
                    icon={Wallet}
                    type="button"
                    onClick={async () => {
                      if (
                        !(await confirmKeys(
                          confirm,
                          t,
                          "confirm.payPurchaseTitle",
                          "confirm.payPurchaseBody",
                          "buttons.pay",
                        ))
                      )
                        return;
                      await run(`/procurement/${row.id}/pay`);
                    }}
                  >
                    {t("buttons.pay")}
                  </SecondaryButton>
                ) : null}
                {can(user, "procurement.receive") &&
                (row.status === "ORDERED" ||
                  row.status === "PARTIALLY_RECEIVED") &&
                (row.lines ?? []).some(
                  (line: any) => Number(line.remainingQty ?? 0) > 0,
                ) ? (
                  <SecondaryButton
                    icon={Package}
                    type="button"
                    onClick={() => {
                      const line = (row.lines ?? [])[0];
                      setReceiveQty(String(line?.remainingQty ?? "1"));
                      setReceiveFor(row);
                    }}
                  >
                    {t("buttons.receive")}
                  </SecondaryButton>
                ) : null}
                {can(user, "procurement.amend") &&
                [
                  "APPROVED",
                  "ORDERED",
                  "PARTIALLY_RECEIVED",
                  "RECEIVED",
                ].includes(row.status) ? (
                  <SecondaryButton
                    icon={Plus}
                    type="button"
                    onClick={() => {
                      setAmendQty("1");
                      setAmendReason("");
                      setAmendFor(row);
                    }}
                  >
                    {t("pages.amendment")}
                  </SecondaryButton>
                ) : null}
                {can(user, "procurement.approve_amendment")
                  ? (row.amendments ?? [])
                      .filter((item: any) => item.status === "PENDING_APPROVAL")
                      .map((item: any) => (
                        <SecondaryButton
                          key={item.id}
                          icon={Check}
                          type="button"
                          onClick={async () => {
                            if (
                              !(await confirmKeys(
                                confirm,
                                t,
                                "confirm.approveAmendmentTitle",
                                "confirm.approveAmendmentBody",
                                "buttons.approve",
                              ))
                            )
                              return;
                            await run(`/amendments/${item.id}/approve`);
                          }}
                        >
                          {t("buttons.approve")}
                        </SecondaryButton>
                      ))
                  : null}
              </ActionRow>
            ),
          },
        ]}
      />
      {can(user, "expenses.update") ? (
        <FormModal
          open={Boolean(editingExpense)}
          title={t("buttons.edit")}
          onClose={() => setEditingExpense(null)}
        >
          <form onSubmit={saveExpense} className="grid gap-3">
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
        </FormModal>
      ) : null}
      <h2 className="text-base font-semibold">{t("pages.expenses")}</h2>
      <DataTable
        rows={expenses.rows}
        paging={expenses.paging}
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
                {can(user, "expenses.update") && row.status === "DRAFT" ? (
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
                {can(user, "expenses.submit") && row.status === "DRAFT" ? (
                  <SecondaryButton
                    icon={Send}
                    type="button"
                    onClick={async () => {
                      if (
                        !(await confirmKeys(
                          confirm,
                          t,
                          "confirm.submitExpenseTitle",
                          "confirm.submitExpenseBody",
                          "buttons.submit",
                        ))
                      )
                        return;
                      await run(`/expenses/${row.id}/submit`);
                    }}
                  >
                    {t("buttons.submit")}
                  </SecondaryButton>
                ) : null}
                {can(user, "expenses.approve") &&
                row.status === "PENDING_APPROVAL" ? (
                  <SecondaryButton
                    icon={Check}
                    type="button"
                    onClick={async () => {
                      if (
                        !(await confirmKeys(
                          confirm,
                          t,
                          "confirm.approveExpenseTitle",
                          "confirm.approveExpenseBody",
                          "buttons.approve",
                        ))
                      )
                        return;
                      await run(`/expenses/${row.id}/approve`);
                    }}
                  >
                    {t("buttons.approve")}
                  </SecondaryButton>
                ) : null}
                {can(user, "expenses.pay") && row.status === "APPROVED" ? (
                  <SecondaryButton
                    icon={Wallet}
                    type="button"
                    onClick={async () => {
                      if (
                        !(await confirmKeys(
                          confirm,
                          t,
                          "confirm.payExpenseTitle",
                          "confirm.payExpenseBody",
                          "buttons.pay",
                        ))
                      )
                        return;
                      await run(`/expenses/${row.id}/pay`);
                    }}
                  >
                    {t("buttons.pay")}
                  </SecondaryButton>
                ) : null}
              </ActionRow>
            ),
          },
        ]}
      />
      {can(user, "stock.update") ? (
        <FormModal
          open={Boolean(editingStock)}
          title={t("buttons.edit")}
          onClose={() => setEditingStock(null)}
        >
          <form onSubmit={saveStock} className="grid gap-3">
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
        </FormModal>
      ) : null}
      <h2 className="text-base font-semibold">{t("pages.stock")}</h2>
      <DataTable
        rows={stock.rows}
        paging={stock.paging}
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
              can(user, "stock.update", "stock.move") ? (
                <ActionRow>
                  {can(user, "stock.update") ? (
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
                  ) : null}
                  {can(user, "stock.move") ? (
                    <>
                      <SecondaryButton
                        icon={Plus}
                        type="button"
                        onClick={async () => {
                          if (
                            !(await confirmKeys(
                              confirm,
                              t,
                              "confirm.receiveStockTitle",
                              "confirm.receiveStockBody",
                              "buttons.receiveOne",
                            ))
                          )
                            return;
                          await run(`/stock/${row.id}/move`, {
                            direction: "IN",
                            quantity: "1",
                          });
                        }}
                      >
                        {t("buttons.receiveOne")}
                      </SecondaryButton>
                      <SecondaryButton
                        icon={Package}
                        type="button"
                        onClick={async () => {
                          if (
                            !(await confirmKeys(
                              confirm,
                              t,
                              "confirm.issueStockTitle",
                              "confirm.issueStockBody",
                              "buttons.issueOne",
                            ))
                          )
                            return;
                          await run(`/stock/${row.id}/move`, {
                            direction: "OUT",
                            quantity: "1",
                          });
                        }}
                      >
                        {t("buttons.issueOne")}
                      </SecondaryButton>
                    </>
                  ) : null}
                </ActionRow>
              ) : (
                "—"
              ),
          },
        ]}
      />
      {can(user, "material_usage.create") ||
      can(user, "substitutions.create") ? (
        <div className="flex flex-wrap gap-2">
          {can(user, "material_usage.create") ? (
            <PrimaryButton
              icon={Plus}
              type="button"
              onClick={() => setUsageOpen(true)}
            >
              {t("pages.recordUsage")}
            </PrimaryButton>
          ) : null}
          {can(user, "substitutions.create") ? (
            <PrimaryButton
              icon={Plus}
              type="button"
              onClick={() => setSubOpen(true)}
            >
              {t("pages.requestSubstitution")}
            </PrimaryButton>
          ) : null}
        </div>
      ) : null}
      <FormModal
        open={Boolean(receiveFor)}
        title={t("buttons.receive")}
        onClose={() => setReceiveFor(null)}
      >
        <div className="grid gap-3">
          <Field
            label={t("common.quantity")}
            value={receiveQty}
            onChange={setReceiveQty}
          />
          <PrimaryButton
            icon={Package}
            type="button"
            onClick={async () => {
              const line = (receiveFor?.lines ?? [])[0];
              if (!line) return;
              if (
                !(await confirmKeys(
                  confirm,
                  t,
                  "confirm.receivePurchaseTitle",
                  "confirm.receivePurchaseBody",
                  "buttons.receive",
                ))
              )
                return;
              await run(`/procurement/${receiveFor.id}/receive`, {
                lines: [{ purchaseLineId: line.id, quantity: receiveQty }],
              });
              setReceiveFor(null);
            }}
          >
            {t("buttons.receive")}
          </PrimaryButton>
        </div>
      </FormModal>
      <FormModal
        open={Boolean(inspectFor)}
        title={t("pages.inspectReceipt")}
        onClose={() => setInspectFor(null)}
      >
        <div className="grid gap-3">
          <p className="text-sm text-[#5c564e]">
            {t("pages.inspectReceiptHelp")}
          </p>
          <PrimaryButton
            icon={Check}
            type="button"
            onClick={async () => {
              if (!inspectFor) return;
              if (
                !(await confirmKeys(
                  confirm,
                  t,
                  "confirm.inspectReceiptTitle",
                  "confirm.inspectReceiptBody",
                  "buttons.inspect",
                ))
              )
                return;
              await run(`/receipts/${inspectFor.id}/inspect`, {
                lines: (inspectFor.lines ?? []).map((line: any) => ({
                  receiptLineId: line.id,
                  acceptedQty: String(line.quantity),
                  rejectedQty: "0",
                })),
              });
              setInspectFor(null);
            }}
          >
            {t("buttons.inspect")}
          </PrimaryButton>
        </div>
      </FormModal>
      <FormModal
        open={Boolean(amendFor)}
        title={t("pages.amendment")}
        onClose={() => setAmendFor(null)}
      >
        <div className="grid gap-3">
          <Field
            label={t("common.quantity")}
            value={amendQty}
            onChange={setAmendQty}
          />
          <Field
            label={t("common.reason")}
            value={amendReason}
            onChange={setAmendReason}
          />
          <PrimaryButton
            icon={Plus}
            type="button"
            onClick={async () => {
              const line = (amendFor?.lines ?? [])[0];
              if (!line || !amendReason.trim()) return;
              if (
                !(await confirmKeys(
                  confirm,
                  t,
                  "confirm.saveCreateTitle",
                  "confirm.saveCreateBody",
                  "buttons.save",
                ))
              )
                return;
              await run(`/procurement/${amendFor.id}/amendments`, {
                reason: amendReason,
                lines: [{ purchaseLineId: line.id, extraQuantity: amendQty }],
              });
              setAmendFor(null);
            }}
          >
            {t("buttons.save")}
          </PrimaryButton>
        </div>
      </FormModal>
      <FormModal
        open={usageOpen}
        title={t("pages.recordUsage")}
        onClose={() => setUsageOpen(false)}
      >
        <div className="grid gap-3">
          <SelectField
            label={t("common.project")}
            value={projectId}
            onChange={setProjectId}
          >
            <option value="">{t("common.project")}</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </SelectField>
          <SelectField
            label={t("pages.stock")}
            value={usageStockId}
            onChange={setUsageStockId}
          >
            <option value="">{t("pages.stock")}</option>
            {(stock.rows ?? []).map((item) => (
              <option key={item.id} value={item.id}>
                {item.sku} · {item.name}
              </option>
            ))}
          </SelectField>
          <Field label={t("common.quantity")} value={qty} onChange={setQty} />
          <PrimaryButton
            icon={Save}
            type="button"
            onClick={async () => {
              if (!projectId || !usageStockId) return;
              if (
                !(await confirmKeys(
                  confirm,
                  t,
                  "confirm.recordUsageTitle",
                  "confirm.recordUsageBody",
                  "buttons.save",
                ))
              )
                return;
              await run("/material-usage", {
                projectId,
                stockItemId: usageStockId,
                quantity: qty,
              });
              setUsageOpen(false);
            }}
          >
            {t("buttons.save")}
          </PrimaryButton>
        </div>
      </FormModal>
      <FormModal
        open={subOpen}
        title={t("pages.requestSubstitution")}
        onClose={() => setSubOpen(false)}
      >
        <div className="grid gap-3">
          <SelectField
            label={t("common.project")}
            value={projectId}
            onChange={setProjectId}
          >
            <option value="">{t("common.project")}</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </SelectField>
          <SelectField
            label={t("pages.fromMaterial")}
            value={fromStockId}
            onChange={setFromStockId}
          >
            <option value="">{t("pages.fromMaterial")}</option>
            {(stock.rows ?? []).map((item) => (
              <option key={item.id} value={item.id}>
                {item.sku} · {item.name}
              </option>
            ))}
          </SelectField>
          <SelectField
            label={t("pages.toMaterial")}
            value={toStockId}
            onChange={setToStockId}
          >
            <option value="">{t("pages.toMaterial")}</option>
            {(stock.rows ?? []).map((item) => (
              <option key={item.id} value={item.id}>
                {item.sku} · {item.name}
              </option>
            ))}
          </SelectField>
          <Field label={t("common.quantity")} value={qty} onChange={setQty} />
          <Field
            label={t("common.reason")}
            value={subReason}
            onChange={setSubReason}
          />
          <PrimaryButton
            icon={Save}
            type="button"
            onClick={async () => {
              if (!projectId || !fromStockId || !toStockId || !subReason.trim())
                return;
              if (
                !(await confirmKeys(
                  confirm,
                  t,
                  "confirm.saveCreateTitle",
                  "confirm.saveCreateBody",
                  "buttons.save",
                ))
              )
                return;
              await run("/substitutions", {
                projectId,
                fromStockItemId: fromStockId,
                toStockItemId: toStockId,
                quantity: qty,
                reason: subReason,
              });
              setSubOpen(false);
            }}
          >
            {t("buttons.save")}
          </PrimaryButton>
        </div>
      </FormModal>
      <h2 className="text-base font-semibold">{t("pages.receipts")}</h2>
      <DataTable
        rows={receipts.rows}
        paging={receipts.paging}
        empty={t("empty.noReceipts")}
        emptyIcon={Package}
        columns={[
          {
            header: t("common.status"),
            render: (row) => <StatusBadge status={row.status} />,
          },
          {
            header: t("common.quantity"),
            render: (row) =>
              (row.lines ?? [])
                .map((line: any) => String(line.quantity))
                .join(", "),
          },
          {
            header: t("common.actions"),
            render: (row) =>
              can(user, "receipts.inspect") &&
              row.status === "PENDING_INSPECTION" ? (
                <SecondaryButton
                  icon={Check}
                  type="button"
                  onClick={() => setInspectFor(row)}
                >
                  {t("buttons.inspect")}
                </SecondaryButton>
              ) : (
                "—"
              ),
          },
        ]}
      />
      <h2 className="text-base font-semibold">{t("pages.materialUsage")}</h2>
      <DataTable
        rows={usage.rows}
        paging={usage.paging}
        empty={t("empty.noUsage")}
        emptyIcon={Boxes}
        columns={[
          {
            header: t("common.project"),
            render: (row) => row.project?.name ?? shortId(row.projectId),
          },
          {
            header: t("pages.stock"),
            render: (row) => row.stockItem?.sku ?? shortId(row.stockItemId),
          },
          {
            header: t("common.quantity"),
            render: (row) => String(row.quantity),
          },
        ]}
      />
      <h2 className="text-base font-semibold">{t("pages.substitutions")}</h2>
      <DataTable
        rows={substitutions.rows}
        paging={substitutions.paging}
        empty={t("empty.noSubstitutions")}
        emptyIcon={Boxes}
        columns={[
          {
            header: t("common.status"),
            render: (row) => <StatusBadge status={row.status} />,
          },
          {
            header: t("common.reason"),
            render: (row) => row.reason,
          },
          {
            header: t("common.actions"),
            render: (row) =>
              can(user, "substitutions.decide") &&
              row.status === "PENDING_APPROVAL" ? (
                <ActionRow>
                  <SecondaryButton
                    icon={Check}
                    type="button"
                    onClick={async () => {
                      if (
                        !(await confirmKeys(
                          confirm,
                          t,
                          "confirm.approveSubstitutionTitle",
                          "confirm.approveSubstitutionBody",
                          "buttons.approve",
                        ))
                      )
                        return;
                      await run(`/substitutions/${row.id}/decision`, {
                        decision: "APPROVED",
                      });
                    }}
                  >
                    {t("buttons.approve")}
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
  const confirm = useConfirm();
  const { rows, error, setError, reload, paging } = useRows("/quality-checks");
  const { rows: defects, paging: defectsPaging } = useRows("/defects");
  const [createOpen, setCreateOpen] = useState(false);
  const [workItems, setWorkItems] = useState<any[]>([]);
  const [workItemId, setWorkItemId] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [editNotes, setEditNotes] = useState("");
  const [checklistFor, setChecklistFor] = useState<any | null>(null);
  useEffect(() => {
    if (can(user, "work_items.lookup", "work_items.read"))
      loadLookup("/work-items/lookup")
        .then(setWorkItems)
        .catch(() => undefined);
  }, [user.permissions]);
  const workTitle = (id: string) =>
    workItems.find((w) => w.id === id)?.title ?? shortId(id);
  async function create(event: FormEvent) {
    event.preventDefault();
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveCreateTitle",
        "confirm.saveCreateBody",
        "buttons.create",
      ))
    )
      return;
    try {
      await api("/quality-checks", {
        method: "POST",
        body: JSON.stringify({ workItemId }),
      });
      setCreateOpen(false);
      await reload();
    } catch (err) {
      setError(tError(err, "common.createFailed"));
    }
  }
  async function saveChecklist() {
    if (!checklistFor) return;
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveEditTitle",
        "confirm.saveEditBody",
        "buttons.save",
      ))
    )
      return;
    try {
      await api(`/quality-checks/${checklistFor.id}/checklist`, {
        method: "POST",
        body: JSON.stringify({
          items: (checklistFor.checklistItems ?? []).map((item: any) => ({
            id: item.id,
            passed: Boolean(item.passed),
          })),
        }),
      });
      setChecklistFor(null);
      await reload();
    } catch (err) {
      setError(tError(err, "common.saveFailed"));
    }
  }
  async function decide(id: string, status: string) {
    const confirmed =
      status === "PASSED"
        ? await confirmKeys(
            confirm,
            t,
            "confirm.passQualityTitle",
            "confirm.passQualityBody",
            "buttons.pass",
          )
        : await confirmKeys(
            confirm,
            t,
            "confirm.failQualityTitle",
            "confirm.failQualityBody",
            "buttons.fail",
            true,
          );
    if (!confirmed) return;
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
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveEditTitle",
        "confirm.saveEditBody",
        "buttons.save",
      ))
    )
      return;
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
      {can(user, "quality.create") ? (
        <PrimaryButton
          icon={Plus}
          type="button"
          onClick={() => setCreateOpen(true)}
        >
          {t("pages.createCheck")}
        </PrimaryButton>
      ) : null}
      <FormModal
        open={createOpen}
        title={t("pages.createCheck")}
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={create} className="grid gap-3">
          <SelectField
            label={t("pages.workItems")}
            value={workItemId}
            onChange={setWorkItemId}
          >
            <option value="">{t("pages.workItems")}</option>
            {workItems
              .filter((w) => w.status === "PENDING_INSPECTION")
              .map((w) => (
                <option key={w.id} value={w.id}>
                  {w.title} · {tStatus(w.status)}
                </option>
              ))}
          </SelectField>
          <PrimaryButton icon={Plus} type="submit">
            {t("buttons.create")}
          </PrimaryButton>
        </form>
      </FormModal>
      {can(user, "quality.checklist_update") ? (
        <FormModal
          open={Boolean(checklistFor)}
          title={t("pages.checklist")}
          onClose={() => setChecklistFor(null)}
        >
          <div className="grid gap-3">
            {(checklistFor?.checklistItems ?? []).map(
              (item: any, index: number) => (
                <label
                  key={item.id}
                  className="flex items-center gap-2 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(item.passed)}
                    onChange={(event) =>
                      setChecklistFor((current: any) => ({
                        ...current,
                        checklistItems: current.checklistItems.map(
                          (row: any, i: number) =>
                            i === index
                              ? { ...row, passed: event.target.checked }
                              : row,
                        ),
                      }))
                    }
                  />
                  {item.label}
                </label>
              ),
            )}
            <PrimaryButton
              icon={Save}
              type="button"
              onClick={() => saveChecklist()}
            >
              {t("buttons.save")}
            </PrimaryButton>
          </div>
        </FormModal>
      ) : null}
      {can(user, "quality.update") ? (
        <FormModal
          open={Boolean(editing)}
          title={t("buttons.edit")}
          onClose={() => setEditing(null)}
        >
          <form onSubmit={saveEdit} className="grid gap-3">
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
        </FormModal>
      ) : null}
      <DataTable
        rows={rows}
        paging={paging}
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
              can(
                user,
                "quality.update",
                "quality.approve",
                "quality.rework",
              ) && row.status === "PENDING" ? (
                <ActionRow>
                  {can(user, "quality.update") ? (
                    <SecondaryButton
                      icon={Pencil}
                      type="button"
                      onClick={() => startEdit(row)}
                    >
                      {t("buttons.edit")}
                    </SecondaryButton>
                  ) : null}
                  {can(user, "quality.checklist_update") ? (
                    <SecondaryButton
                      icon={ClipboardCheck}
                      type="button"
                      onClick={() => setChecklistFor(row)}
                    >
                      {t("pages.checklist")}
                    </SecondaryButton>
                  ) : null}
                  {can(user, "quality.approve") ? (
                    <SecondaryButton
                      icon={Check}
                      type="button"
                      onClick={() => decide(row.id, "PASSED")}
                    >
                      {t("buttons.pass")}
                    </SecondaryButton>
                  ) : null}
                  {can(user, "quality.rework") ? (
                    <DangerButton
                      icon={X}
                      type="button"
                      onClick={() => decide(row.id, "FAILED")}
                    >
                      {t("buttons.fail")}
                    </DangerButton>
                  ) : null}
                </ActionRow>
              ) : (
                "—"
              ),
          },
        ]}
      />
      <DataTable
        rows={defects}
        paging={defectsPaging}
        empty={t("empty.noRecords")}
        emptyIcon={ClipboardCheck}
        columns={[
          {
            header: t("pages.defects"),
            render: (row) => (
              <span className="font-medium">{row.description}</span>
            ),
          },
          {
            header: t("pages.workItems"),
            render: (row) => workTitle(row.workItemId),
          },
          {
            header: t("common.status"),
            render: (row) => <StatusBadge status={row.status} />,
          },
        ]}
      />
    </div>
  );
}

export function FinancePage({ user }: { user: User }) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const { rows, error, setError, reload, paging } = useRows(
    "/finance/transactions",
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [amount, setAmount] = useState("100.00");
  const [kind, setKind] = useState("EXPENSE");
  async function post(event: FormEvent) {
    event.preventDefault();
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.postFinanceTitle",
        "confirm.postFinanceBody",
        "buttons.post",
      ))
    )
      return;
    try {
      await api("/finance/transactions", {
        method: "POST",
        body: JSON.stringify({ kind, amount }),
      });
      setCreateOpen(false);
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  async function submitTxn(id: string) {
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.submitFinanceTitle",
        "confirm.submitFinanceBody",
        "buttons.submit",
      ))
    )
      return;
    try {
      await api(`/finance/transactions/${id}/submit`, { method: "POST" });
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  async function approveTxn(id: string) {
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.approveFinanceTitle",
        "confirm.approveFinanceBody",
        "buttons.approve",
      ))
    )
      return;
    try {
      await api(`/finance/transactions/${id}/approve`, { method: "POST" });
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  async function reverse(id: string) {
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.reverseFinanceTitle",
        "confirm.reverseFinanceBody",
        "buttons.reverse",
        true,
      ))
    )
      return;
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
      {can(user, "finance.create") ? (
        <p className="text-sm text-[#6b6560]">{t("pages.postedCannotEdit")}</p>
      ) : null}
      {can(user, "finance.create") ? (
        <PrimaryButton
          icon={Plus}
          type="button"
          onClick={() => setCreateOpen(true)}
        >
          {t("pages.postTransaction")}
        </PrimaryButton>
      ) : null}
      <FormModal
        open={createOpen}
        title={t("pages.postTransaction")}
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={post} className="grid gap-3">
          <SelectField label={t("common.kind")} value={kind} onChange={setKind}>
            <option value="EXPENSE">{t("financeKinds.EXPENSE")}</option>
            <option value="SUPPLIER_PAYMENT">
              {t("financeKinds.SUPPLIER_PAYMENT")}
            </option>
            <option value="WORKER_PAYMENT">
              {t("financeKinds.WORKER_PAYMENT")}
            </option>
          </SelectField>
          <Field
            label={t("common.amount")}
            value={amount}
            onChange={setAmount}
          />
          <PrimaryButton icon={Save} type="submit">
            {t("buttons.post")}
          </PrimaryButton>
        </form>
      </FormModal>
      <DataTable
        rows={rows}
        paging={paging}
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
            render: (row) => (
              <ActionRow>
                {can(user, "finance.submit") && row.status === "DRAFT" ? (
                  <SecondaryButton
                    icon={Send}
                    type="button"
                    onClick={() => submitTxn(row.id)}
                  >
                    {t("buttons.submit")}
                  </SecondaryButton>
                ) : null}
                {can(user, "finance.approve") &&
                row.status === "PENDING_APPROVAL" ? (
                  <SecondaryButton
                    icon={Check}
                    type="button"
                    onClick={() => approveTxn(row.id)}
                  >
                    {t("buttons.approve")}
                  </SecondaryButton>
                ) : null}
                {can(user, "finance.reverse") &&
                row.status === "POSTED" &&
                row.kind !== "REVERSAL" ? (
                  <SecondaryButton
                    icon={X}
                    type="button"
                    onClick={() => reverse(row.id)}
                  >
                    {t("buttons.reverse")}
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

export function ChangeOrdersPage({ user }: { user: User }) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const { rows, error, setError, reload, paging } = useRows("/change-orders");
  const [createOpen, setCreateOpen] = useState(false);
  const [contracts, setContracts] = useState<any[]>([]);
  const [contractId, setContractId] = useState("");
  const [title, setTitle] = useState("");
  const [amountDelta, setAmountDelta] = useState("0");
  const [editing, setEditing] = useState<any | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editAmount, setEditAmount] = useState("");
  useEffect(() => {
    if (can(user, "contracts.read"))
      loadLookup("/contracts")
        .then(setContracts)
        .catch(() => undefined);
  }, [user.permissions]);
  async function create(event: FormEvent) {
    event.preventDefault();
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveCreateTitle",
        "confirm.saveCreateBody",
        "buttons.save",
      ))
    )
      return;
    try {
      await api("/change-orders", {
        method: "POST",
        body: JSON.stringify({ contractId, title, amountDelta }),
      });
      setCreateOpen(false);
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
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveEditTitle",
        "confirm.saveEditBody",
        "buttons.save",
      ))
    )
      return;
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
      {can(user, "change_orders.create") ? (
        <PrimaryButton
          icon={Plus}
          type="button"
          onClick={() => setCreateOpen(true)}
        >
          {t("pages.createChangeOrder")}
        </PrimaryButton>
      ) : null}
      <FormModal
        open={createOpen}
        title={t("pages.createChangeOrder")}
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={create} className="grid gap-3">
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
          <Field label={t("common.title")} value={title} onChange={setTitle} />
          <Field
            label={t("common.amount")}
            value={amountDelta}
            onChange={setAmountDelta}
          />
          <PrimaryButton icon={Save} type="submit">
            {t("buttons.save")}
          </PrimaryButton>
        </form>
      </FormModal>
      {can(user, "change_orders.update") ? (
        <FormModal
          open={Boolean(editing)}
          title={t("buttons.edit")}
          onClose={() => setEditing(null)}
        >
          <form onSubmit={saveEdit} className="grid gap-3">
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
        </FormModal>
      ) : null}
      <DataTable
        rows={rows}
        paging={paging}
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
                {can(user, "change_orders.update") && row.status === "DRAFT" ? (
                  <SecondaryButton
                    icon={Pencil}
                    type="button"
                    onClick={() => startEdit(row)}
                  >
                    {t("buttons.edit")}
                  </SecondaryButton>
                ) : null}
                {can(user, "change_orders.send") && row.status === "DRAFT" ? (
                  <SecondaryButton
                    icon={Send}
                    type="button"
                    onClick={async () => {
                      if (
                        !(await confirmKeys(
                          confirm,
                          t,
                          "confirm.sendChangeTitle",
                          "confirm.sendChangeBody",
                          "buttons.send",
                        ))
                      )
                        return;
                      await act(`/change-orders/${row.id}/send`);
                    }}
                  >
                    {t("buttons.send")}
                  </SecondaryButton>
                ) : null}
                {can(user, "change_orders.approve") &&
                row.status === "PENDING_APPROVAL" &&
                !row.clientFacing ? (
                  <SecondaryButton
                    icon={Check}
                    type="button"
                    onClick={async () => {
                      if (
                        !(await confirmKeys(
                          confirm,
                          t,
                          "confirm.approveChangeTitle",
                          "confirm.approveChangeBody",
                          "buttons.approve",
                        ))
                      )
                        return;
                      await act(`/change-orders/${row.id}/approve`);
                    }}
                  >
                    {t("buttons.approve")}
                  </SecondaryButton>
                ) : null}
                {can(user, "change_orders.client_respond") &&
                row.status === "PENDING_CLIENT" ? (
                  <>
                    <SecondaryButton
                      icon={Check}
                      type="button"
                      onClick={async () => {
                        if (
                          !(await confirmKeys(
                            confirm,
                            t,
                            "confirm.approveChangeTitle",
                            "confirm.approveChangeBody",
                            "buttons.approve",
                          ))
                        )
                          return;
                        await act(`/change-orders/${row.id}/client-response`, {
                          decision: "APPROVED",
                        });
                      }}
                    >
                      {t("buttons.approve")}
                    </SecondaryButton>
                    <DangerButton
                      icon={X}
                      type="button"
                      onClick={async () => {
                        if (
                          !(await confirmKeys(
                            confirm,
                            t,
                            "confirm.rejectChangeTitle",
                            "confirm.rejectChangeBody",
                            "buttons.reject",
                            true,
                          ))
                        )
                          return;
                        await act(`/change-orders/${row.id}/client-response`, {
                          decision: "REJECTED",
                        });
                      }}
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
  const confirm = useConfirm();
  const { rows, error, setError, reload, paging } = useRows("/handover");
  const {
    rows: warranties,
    reload: reloadWarranties,
    paging: warrantiesPaging,
  } = useRows("/warranties");
  const [maintenanceTitle, setMaintenanceTitle] = useState("");
  const [maintenanceFor, setMaintenanceFor] = useState<any | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [projects, setProjects] = useState<any[]>([]);
  const [projectId, setProjectId] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [editNotes, setEditNotes] = useState("");
  useEffect(() => {
    if (can(user, "projects.lookup", "projects.read"))
      loadLookup("/projects/lookup")
        .then(setProjects)
        .catch(() => undefined);
  }, [user.permissions]);
  const projectName = (id: string) =>
    projects.find((p) => p.id === id)?.name ?? shortId(id);
  const canEditHandover = can(user, "handover.update");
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
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveEditTitle",
        "confirm.saveEditBody",
        "buttons.save",
      ))
    )
      return;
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
      {can(user, "handover.create") ? (
        <PrimaryButton
          icon={Plus}
          type="button"
          onClick={() => setCreateOpen(true)}
        >
          {t("pages.startHandover")}
        </PrimaryButton>
      ) : null}
      <FormModal
        open={createOpen}
        title={t("pages.startHandover")}
        onClose={() => setCreateOpen(false)}
      >
        <div className="grid gap-3">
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
          <PrimaryButton
            icon={Plus}
            type="button"
            onClick={async () => {
              if (
                !(await confirmKeys(
                  confirm,
                  t,
                  "confirm.startHandoverTitle",
                  "confirm.startHandoverBody",
                  "buttons.startHandover",
                ))
              )
                return;
              await act("/handover", { projectId });
              setCreateOpen(false);
            }}
          >
            {t("buttons.startHandover")}
          </PrimaryButton>
        </div>
      </FormModal>
      {canEditHandover ? (
        <FormModal
          open={Boolean(editing)}
          title={t("buttons.edit")}
          onClose={() => setEditing(null)}
        >
          <form onSubmit={saveEdit} className="grid gap-3">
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
        </FormModal>
      ) : null}
      <DataTable
        rows={rows}
        paging={paging}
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
                {can(user, "handover.internal_pass") &&
                row.status === "PENDING_INTERNAL_REVIEW" ? (
                  <SecondaryButton
                    icon={Check}
                    type="button"
                    onClick={async () => {
                      if (
                        !(await confirmKeys(
                          confirm,
                          t,
                          "confirm.internalPassTitle",
                          "confirm.internalPassBody",
                          "buttons.internalPass",
                        ))
                      )
                        return;
                      await act(`/handover/${row.id}/internal-pass`);
                    }}
                  >
                    {t("buttons.internalPass")}
                  </SecondaryButton>
                ) : null}
                {can(user, "handover.client_decide") &&
                row.status === "PENDING_CLIENT_ACCEPTANCE" ? (
                  <SecondaryButton
                    icon={Check}
                    type="button"
                    onClick={async () => {
                      if (
                        !(await confirmKeys(
                          confirm,
                          t,
                          "confirm.acceptHandoverTitle",
                          "confirm.acceptHandoverBody",
                          "buttons.accept",
                        ))
                      )
                        return;
                      await act(`/handover/${row.id}/client-decision`, {
                        decision: "ACCEPTED",
                      });
                    }}
                  >
                    {t("buttons.accept")}
                  </SecondaryButton>
                ) : null}
                {can(user, "handover.complete") && row.status === "ACCEPTED" ? (
                  <SecondaryButton
                    icon={Package}
                    type="button"
                    onClick={async () => {
                      if (
                        !(await confirmKeys(
                          confirm,
                          t,
                          "confirm.completeHandoverTitle",
                          "confirm.completeHandoverBody",
                          "buttons.markHandedOver",
                        ))
                      )
                        return;
                      await act(`/handover/${row.id}/complete`);
                      await reloadWarranties();
                    }}
                  >
                    {t("buttons.markHandedOver")}
                  </SecondaryButton>
                ) : null}
              </ActionRow>
            ),
          },
        ]}
      />
      {can(user, "maintenance.create") ? (
        <FormModal
          open={Boolean(maintenanceFor)}
          title={t("pages.maintenance")}
          onClose={() => setMaintenanceFor(null)}
        >
          <form
            className="grid gap-3"
            onSubmit={async (event) => {
              event.preventDefault();
              if (!maintenanceFor || !maintenanceTitle.trim()) return;
              if (
                !(await confirmKeys(
                  confirm,
                  t,
                  "confirm.saveCreateTitle",
                  "confirm.saveCreateBody",
                  "buttons.save",
                ))
              )
                return;
              try {
                await api(`/warranties/${maintenanceFor.id}/maintenance`, {
                  method: "POST",
                  body: JSON.stringify({ title: maintenanceTitle }),
                });
                setMaintenanceTitle("");
                setMaintenanceFor(null);
                await reloadWarranties();
              } catch (err) {
                setError(tError(err, "common.actionFailed"));
              }
            }}
          >
            <Field
              label={t("pages.maintenance")}
              value={maintenanceTitle}
              onChange={setMaintenanceTitle}
            />
            <PrimaryButton icon={Save} type="submit">
              {t("buttons.save")}
            </PrimaryButton>
          </form>
        </FormModal>
      ) : null}
      <DataTable
        rows={warranties}
        paging={warrantiesPaging}
        empty={t("empty.noWarranties")}
        emptyIcon={Package}
        columns={[
          {
            header: t("pages.warranty"),
            render: (row) => projectName(row.projectId),
          },
          {
            header: t("common.status"),
            render: (row) => <StatusBadge status={row.status} />,
          },
          {
            header: t("common.date"),
            render: (row) =>
              `${String(row.startsAt).slice(0, 10)} → ${String(row.endsAt).slice(0, 10)}`,
          },
          {
            header: t("pages.maintenance"),
            render: (row) =>
              (row.maintenanceRecords ?? []).length === 0
                ? "—"
                : (row.maintenanceRecords ?? [])
                    .map(
                      (item: any) => `${item.title} · ${tStatus(item.status)}`,
                    )
                    .join(", "),
          },
          {
            header: t("common.actions"),
            render: (row) =>
              can(user, "maintenance.create", "maintenance.complete") ? (
                <ActionRow>
                  {can(user, "maintenance.create") ? (
                    <SecondaryButton
                      icon={Plus}
                      type="button"
                      onClick={() => {
                        setMaintenanceTitle("");
                        setMaintenanceFor(row);
                      }}
                    >
                      {t("pages.maintenance")}
                    </SecondaryButton>
                  ) : null}
                  {can(user, "maintenance.complete")
                    ? (row.maintenanceRecords ?? [])
                        .filter((item: any) => item.status === "OPEN")
                        .map((item: any) => (
                          <SecondaryButton
                            key={item.id}
                            icon={Check}
                            type="button"
                            onClick={async () => {
                              if (
                                !(await confirmKeys(
                                  confirm,
                                  t,
                                  "confirm.completeMaintenanceTitle",
                                  "confirm.completeMaintenanceBody",
                                  "buttons.complete",
                                ))
                              )
                                return;
                              try {
                                await api(`/maintenance/${item.id}/complete`, {
                                  method: "POST",
                                });
                                await reloadWarranties();
                              } catch (err) {
                                setError(tError(err, "common.actionFailed"));
                              }
                            }}
                          >
                            {t("buttons.complete")}
                          </SecondaryButton>
                        ))
                    : null}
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

export function DocumentsPage({ user }: { user: User }) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const { rows, error, setError, reload, paging } = useRows("/documents");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [properties, setProperties] = useState<any[]>([]);
  const [ownerId, setOwnerId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [shareWithClient, setShareWithClient] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [editName, setEditName] = useState("");
  const [editVisibility, setEditVisibility] = useState("INTERNAL");
  useEffect(() => {
    loadLookup("/properties/lookup")
      .then(setProperties)
      .catch(() => undefined);
  }, []);
  async function upload(event: FormEvent) {
    event.preventDefault();
    if (!file || !ownerId) return;
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.uploadTitle",
        "confirm.uploadBody",
        "buttons.upload",
      ))
    )
      return;
    const form = new FormData();
    form.append("file", file);
    form.append("ownerType", "property");
    form.append("ownerId", ownerId);
    form.append("visibility", shareWithClient ? "CLIENT" : "INTERNAL");
    try {
      await apiUpload("/documents", form);
      setFile(null);
      setShareWithClient(false);
      setUploadOpen(false);
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  function startEdit(row: any) {
    setEditing(row);
    setEditName(row.fileName ?? "");
    setEditVisibility(row.visibility ?? "INTERNAL");
  }
  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveEditTitle",
        "confirm.saveEditBody",
        "buttons.save",
      ))
    )
      return;
    try {
      await api(`/documents/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          fileName: editName,
          visibility: editVisibility,
        }),
      });
      setEditing(null);
      await reload();
    } catch (err) {
      setError(tError(err, "common.saveFailed"));
    }
  }
  const canEditDocs = can(user, "documents.update");
  return (
    <div className="space-y-5">
      <PageHeader
        icon={FileText}
        title={t("pages.documents")}
        help={t("app.tagline")}
      />
      <ErrorBanner message={error} />
      {can(user, "documents.create") ? (
        <PrimaryButton
          icon={Upload}
          type="button"
          onClick={() => setUploadOpen(true)}
        >
          {t("pages.uploadFile")}
        </PrimaryButton>
      ) : null}
      <FormModal
        open={uploadOpen}
        title={t("pages.uploadFile")}
        onClose={() => setUploadOpen(false)}
      >
        <form onSubmit={upload} className="grid gap-3">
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
          {can(user, "documents.update") ? (
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={shareWithClient}
                onChange={(event) => setShareWithClient(event.target.checked)}
              />
              {t("pages.shareWithClient")}
            </label>
          ) : null}
          <PrimaryButton icon={Upload} type="submit">
            {t("buttons.upload")}
          </PrimaryButton>
        </form>
      </FormModal>
      {canEditDocs ? (
        <FormModal
          open={Boolean(editing)}
          title={t("buttons.edit")}
          onClose={() => setEditing(null)}
        >
          <form onSubmit={saveEdit} className="grid gap-3">
            <Field
              label={t("common.name")}
              value={editName}
              onChange={setEditName}
            />
            <SelectField
              label={t("common.visibility")}
              value={editVisibility}
              onChange={setEditVisibility}
            >
              <option value="INTERNAL">{t("visibility.INTERNAL")}</option>
              <option value="CLIENT">{t("visibility.CLIENT")}</option>
            </SelectField>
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
        </FormModal>
      ) : null}
      <DataTable
        rows={rows}
        paging={paging}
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
            header: t("common.visibility"),
            render: (row) => t(`visibility.${row.visibility ?? "INTERNAL"}`),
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

export function NotificationsPage() {
  const { t } = useI18n();
  const confirm = useConfirm();
  const { rows, error, setError, reload, paging } = useRows("/notifications");
  async function markRead(row: any) {
    if (row.readAt) return;
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.markReadTitle",
        "confirm.markReadBody",
        "buttons.markRead",
      ))
    )
      return;
    try {
      await api(`/notifications/${row.id}/read`, { method: "POST" });
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader
        icon={FileText}
        title={t("pages.notifications")}
        help={t("pages.notificationsHelp")}
      />
      <ErrorBanner message={error} />
      <DataTable
        rows={rows}
        paging={paging}
        empty={t("empty.noNotifications")}
        emptyIcon={FileText}
        columns={[
          {
            header: t("common.title"),
            render: (row) => (
              <span className={row.readAt ? "" : "font-semibold"}>
                {row.title}
              </span>
            ),
          },
          {
            header: t("common.summary"),
            render: (row) => row.body,
          },
          {
            header: t("common.date"),
            render: (row) => formatDate(row.createdAt),
          },
          {
            header: t("common.status"),
            render: (row) => (row.readAt ? t("pages.read") : t("pages.unread")),
          },
          {
            header: t("common.actions"),
            render: (row) =>
              row.readAt ? null : (
                <SecondaryButton
                  icon={Check}
                  type="button"
                  onClick={() => void markRead(row)}
                >
                  {t("buttons.markRead")}
                </SecondaryButton>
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
  const confirm = useConfirm();
  const path =
    kind === "customers"
      ? "/customers"
      : kind === "workforce"
        ? "/workforce"
        : "/users";
  const { rows, error, setError, reload, paging } = useRows(path);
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
  const canEditCustomers =
    kind === "customers" && can(user, "customers.update");
  const canEditWorkforce =
    kind === "workforce" && can(user, "workforce.update");
  const canEditUsers = kind === "users" && can(user, "users.update");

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
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveEditTitle",
        "confirm.saveEditBody",
        "buttons.save",
      ))
    )
      return;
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
      {canEditCustomers || canEditWorkforce || canEditUsers ? (
        <FormModal
          open={Boolean(editing)}
          title={t("buttons.edit")}
          onClose={() => setEditing(null)}
        >
          <form onSubmit={saveEdit} className="grid gap-3">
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
                {can(user, "workforce.salary.read") ? (
                  <Field
                    label={t("common.salary")}
                    value={editSalary}
                    onChange={setEditSalary}
                  />
                ) : null}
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
        </FormModal>
      ) : null}
      {kind === "customers" ? (
        <DataTable
          rows={rows}
          paging={paging}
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
          paging={paging}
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
          paging={paging}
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

export function RolesPage({ user }: { user: User }) {
  const { t, tRole } = useI18n();
  const confirm = useConfirm();
  const [roles, setRoles] = useState<any[] | null>(null);
  const [catalog, setCatalog] = useState<PermissionMeta[]>([]);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("MANAGEMENT");
  const [name, setName] = useState("");
  const [permissions, setPermissions] = useState<string[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [copyFrom, setCopyFrom] = useState("EXECUTION_TEAM_WORKER");
  const reload = () =>
    Promise.all([api<any[]>("/roles"), api<PermissionMeta[]>("/roles/catalog")])
      .then(([rows, meta]) => {
        setRoles(rows);
        setCatalog(meta);
        const current = rows.find((row) => row.code === selected) ?? rows[0];
        if (current) {
          setSelected(current.code);
          setName(current.name ?? "");
          setPermissions(current.permissions ?? []);
        }
      })
      .catch((err) => setError(tError(err, "common.failedToLoad")));
  useEffect(() => {
    void reload();
  }, []);
  function choose(code: string) {
    const current = (roles ?? []).find((row) => row.code === code);
    setSelected(code);
    setName(current?.name ?? "");
    setPermissions(current?.permissions ?? []);
  }
  function toggle(code: string) {
    setPermissions((current) =>
      current.includes(code)
        ? current.filter((item) => item !== code)
        : [...current, code],
    );
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveEditTitle",
        "confirm.saveEditBody",
        "buttons.save",
      ))
    )
      return;
    try {
      await api(`/roles/${selected}`, {
        method: "PATCH",
        body: JSON.stringify({ name, permissions }),
      });
      await reload();
    } catch (err) {
      setError(tError(err, "common.saveFailed"));
    }
  }
  async function createRole(event: FormEvent) {
    event.preventDefault();
    try {
      const created = await api<any>("/roles", {
        method: "POST",
        body: JSON.stringify({ name: newName, copyFromCode: copyFrom }),
      });
      setCreateOpen(false);
      setNewName("");
      if (created?.code) setSelected(created.code);
      await reload();
    } catch (err) {
      setError(tError(err, "common.createFailed"));
    }
  }
  async function deleteRole() {
    if (
      !(await confirmKeys(
        confirm,
        t,
        "confirm.saveEditTitle",
        "confirm.saveEditBody",
        "buttons.delete",
        true,
      ))
    )
      return;
    try {
      await api(`/roles/${selected}`, { method: "DELETE" });
      setSelected("MANAGEMENT");
      await reload();
    } catch (err) {
      setError(tError(err, "common.actionFailed"));
    }
  }
  const current = (roles ?? []).find((row) => row.code === selected);
  const locked = selected === "SUPER_ADMIN";
  const grouped = catalog.reduce<Record<string, PermissionMeta[]>>(
    (acc, row) => {
      (acc[row.module] ??= []).push(row);
      return acc;
    },
    {},
  );
  return (
    <div className="space-y-5">
      <PageHeader
        icon={ShieldCheck}
        title={t("pages.roles")}
        help={t("pages.rolesHelp")}
      />
      <ErrorBanner message={error} />
      {!roles ? <LoadingState /> : null}
      {can(user, "roles.create") ? (
        <PrimaryButton
          icon={Plus}
          type="button"
          onClick={() => setCreateOpen(true)}
        >
          {t("pages.createRole")}
        </PrimaryButton>
      ) : null}
      <FormModal
        open={createOpen}
        title={t("pages.createRole")}
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={createRole} className="grid gap-3">
          <Field
            label={t("common.name")}
            value={newName}
            onChange={setNewName}
          />
          <SelectField
            label={t("pages.copyFromRole")}
            value={copyFrom}
            onChange={setCopyFrom}
          >
            {(roles ?? []).map((row) => (
              <option key={row.code} value={row.code}>
                {row.name || tRole(row.code)}
              </option>
            ))}
          </SelectField>
          <PrimaryButton icon={Save} type="submit">
            {t("buttons.save")}
          </PrimaryButton>
        </form>
      </FormModal>
      {roles ? (
        <form onSubmit={save} className="space-y-4">
          <SelectField
            label={t("common.role")}
            value={selected}
            onChange={choose}
          >
            {roles.map((row) => (
              <option key={row.code} value={row.code}>
                {row.name || tRole(row.code)}
              </option>
            ))}
          </SelectField>
          <p className="text-sm text-[#6b6560]">
            {t("pages.assignedUsers", { n: current?.assignedUsers ?? 0 })}
            {current?.isSystem ? ` · ${t("pages.systemRole")}` : ""}
          </p>
          <Field label={t("common.name")} value={name} onChange={setName} />
          {Object.entries(grouped).map(([module, rows]) => (
            <div key={module} className="space-y-2">
              <h2 className="text-sm font-semibold capitalize">{module}</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {rows.map((row) => {
                  const keepManage =
                    selected === "MANAGEMENT" &&
                    (row.code === "roles.manage" ||
                      row.code === "roles.assign_permissions");
                  const cannotGrant =
                    !can(user, "roles.create") &&
                    !can(user, row.code) &&
                    !permissions.includes(row.code);
                  return (
                    <label
                      key={row.code}
                      className="flex min-h-11 items-start gap-2 text-sm"
                    >
                      <input
                        className="mt-1"
                        type="checkbox"
                        checked={permissions.includes(row.code)}
                        disabled={locked || keepManage || cannotGrant}
                        onChange={() => toggle(row.code)}
                      />
                      <span>
                        <span className="font-medium">{row.code}</span>
                        {row.sensitive ? ` · ${t("pages.sensitive")}` : ""}
                        {row.lookup ? ` · ${t("pages.lookup")}` : ""}
                        <span className="block text-xs text-[#6b6560]">
                          {row.description}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <PrimaryButton
              icon={Save}
              type="submit"
              disabled={
                locked || !can(user, "roles.update", "roles.assign_permissions")
              }
            >
              {t("buttons.save")}
            </PrimaryButton>
            {can(user, "roles.delete") && current && !current.isSystem ? (
              <SecondaryButton
                icon={Trash2}
                type="button"
                onClick={() => void deleteRole()}
              >
                {t("buttons.delete")}
              </SecondaryButton>
            ) : null}
          </div>
        </form>
      ) : null}
    </div>
  );
}
