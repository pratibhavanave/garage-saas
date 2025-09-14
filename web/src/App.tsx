// web/src/App.tsx
import { useEffect, useMemo, useRef, useState } from "react";
import { api, login, registerTenant } from "./lib/api";
import { getClaims } from "./lib/auth";

/* =========================
   Types (mirror API payloads)
   ========================= */
type Role =
  | "OWNER"
  | "MANAGER"
  | "ADVISOR"
  | "TECH"
  | "PARTS"
  | "CASHIER"
  | "ACCOUNTANT"
  | "READONLY";

type Claims = {
  sub: string;
  tenantId: string;
  role: Role;
  email?: string;
};

type Customer = {
  id: string;
  firstName: string;
  lastName?: string;
  email?: string;
  phone?: string;
};

type Vehicle = {
  id: string;
  customerId: string;
  make?: string;
  model?: string;
  year?: number;
  plate?: string;
  vin?: string;
  odometer?: number;
};

type Technician = { id: string; name: string; active: boolean };
type Bay = { id: string; name: string; active: boolean };

type Appointment = {
  id: string;
  customerId: string;
  vehicleId: string;
  technicianId?: string | null;
  bayId?: string | null;
  type: string;
  notes?: string | null;
  startsAt: string;
  endsAt: string;
  status: "SCHEDULED" | "IN_BAY" | "DONE" | "CANCELLED";
  customer?: Customer;
  vehicle?: Vehicle;
  technician?: Technician | null;
  bay?: Bay | null;
};

type Part = {
  id: string;
  sku: string;
  name: string;
  price: number;
  stockQty: number;
};

type Supplier = {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  active: boolean;
};

type POStatus = "DRAFT" | "APPROVED" | "PARTIAL" | "RECEIVED" | "CANCELLED";

type PurchaseOrderItem = {
  id: string;
  purchaseOrderId: string;
  partId?: string | null;
  part?: Part | null;
  description: string;
  qtyOrdered: number;
  qtyReceived: number;
  unitCost: number;
  totalCost: number;
};

type GrnItem = {
  id: string;
  grnId: string;
  poItemId: string;
  partId?: string | null;
  qty: number;
  unitCost: number;
};

type Grn = {
  id: string;
  purchaseOrderId: string;
  receivedAt: string;
  reference?: string | null;
  items: GrnItem[];
};

type PurchaseOrder = {
  id: string;
  supplierId: string;
  supplier: Supplier;
  status: POStatus;
  notes?: string | null;
  items: PurchaseOrderItem[];
  grns: Grn[];
  createdAt: string;
};

type EstimateItem = {
  id: string;
  estimateId: string;
  description: string;
  qty: number;
  unitPrice: number;
  total: number;
};

type Estimate = {
  id: string;
  customerId: string;
  vehicleId: string;
  status: "DRAFT" | "SENT" | "APPROVED" | "REJECTED";
  total: number;
  createdAt: string;
  customer?: Customer;
  vehicle?: Vehicle;
  workOrder?: WorkOrder | null;
  items?: EstimateItem[];
};

type WorkOrderItem = {
  id: string;
  workOrderId: string;
  kind: "LABOR" | "PART";
  description: string;
  qty: number;
  unitPrice: number;
  total: number;
  partId?: string | null;
  part?: Part | null;
};

type WorkOrder = {
  id: string;
  customerId: string;
  vehicleId: string;
  estimateId?: string | null;
  status: "OPEN" | "IN_PROGRESS" | "READY" | "CLOSED" | "CANCELLED";
  subtotal: number;
  tax: number;
  total: number;
  createdAt: string;
  customer?: Customer;
  vehicle?: Vehicle;
  estimate?: Estimate | null;
  invoice?: any;
  items?: WorkOrderItem[];
};

type Invoice = {
  id: string;
  customerId: string;
  vehicleId: string;
  workOrderId?: string | null;
  subtotal: number;
  tax: number;
  total: number;
  status: "DRAFT" | "SENT" | "PARTIAL" | "PAID" | "VOID";
  createdAt: string;
};

/* =========================
   Small helpers
   ========================= */
function fmt(dt: string | Date) {
  const d = typeof dt === "string" ? new Date(dt) : dt;
  return d.toLocaleString();
}

function clsx(...arr: (string | false | null | undefined)[]) {
  return arr.filter(Boolean).join(" ");
}

function initialsFromEmail(email?: string) {
  if (!email) return "U";
  const name = email.split("@")[0] || "u";
  return name.slice(0, 2).toUpperCase();
}

function canEdit(claims: Claims | null) {
  return !!claims && ["OWNER", "MANAGER", "ADVISOR"].includes(claims.role);
}

/* =========================
   Auth views
   ========================= */
function LoginView({ onAuthed }: { onAuthed: () => void }) {
  const [tenantSlug, setTenantSlug] = useState("alpha");
  const [email, setEmail] = useState("owner@alpha.com");
  const [password, setPassword] = useState("demo123");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function doLogin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const data = await login(tenantSlug, email, password);
      localStorage.setItem("token", data.token);
      onAuthed();
    } catch (e: any) {
      setErr(e?.response?.data?.error || "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md mx-auto p-6">
      <h1 className="text-2xl font-bold mb-4">Login</h1>
      <form onSubmit={doLogin} className="space-y-3">
        <input
          className="w-full border rounded p-2"
          placeholder="Tenant slug"
          value={tenantSlug}
          onChange={(e) => setTenantSlug(e.target.value)}
        />
        <input
          className="w-full border rounded p-2"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          className="w-full border rounded p-2"
          placeholder="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {err && <div className="text-red-600 text-sm">{err}</div>}
        <button
          className="bg-blue-600 text-white rounded px-4 py-2 disabled:opacity-50"
          disabled={busy}
        >
          {busy ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </div>
  );
}

function RegisterView({ onAuthed }: { onAuthed: () => void }) {
  const [name, setName] = useState("Alpha Garage");
  const [slug, setSlug] = useState("alpha");
  const [ownerEmail, setOwnerEmail] = useState("owner@alpha.com");
  const [password, setPassword] = useState("demo123");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function doRegister(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const data = await registerTenant(name, ownerEmail, password, slug);
      localStorage.setItem("token", data.token);
      onAuthed();
    } catch (e: any) {
      setErr(e?.response?.data?.error || "Registration failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md mx-auto p-6 border-t mt-6">
      <h2 className="text-xl font-semibold mb-3">Register Tenant</h2>
      <form onSubmit={doRegister} className="space-y-3">
        <input
          className="w-full border rounded p-2"
          placeholder="Garage name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          className="w-full border rounded p-2"
          placeholder="Slug (unique)"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
        />
        <input
          className="w-full border rounded p-2"
          placeholder="Owner email"
          value={ownerEmail}
          onChange={(e) => setOwnerEmail(e.target.value)}
        />
        <input
          className="w-full border rounded p-2"
          placeholder="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {err && <div className="text-red-600 text-sm">{err}</div>}
        <button
          className="bg-emerald-600 text-white rounded px-4 py-2 disabled:opacity-50"
          disabled={busy}
        >
          {busy ? "Creating..." : "Create tenant"}
        </button>
      </form>
    </div>
  );
}

/* =========================
   Core panels (existing)
   ========================= */
function CustomersPanel() {
  const [rows, setRows] = useState<Customer[]>([]);
  const [q, setQ] = useState("");

  useEffect(() => {
    api.get<Customer[]>("/api/customers").then((r) => setRows(r.data));
  }, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return rows;
    return rows.filter(
      (c) =>
        c.firstName.toLowerCase().includes(s) ||
        (c.lastName || "").toLowerCase().includes(s) ||
        (c.email || "").toLowerCase().includes(s) ||
        (c.phone || "").toLowerCase().includes(s)
    );
  }, [rows, q]);

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <input
          className="border rounded p-2 w-64"
          placeholder="Search customers..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <span className="text-sm text-gray-500">{filtered.length} results</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {filtered.map((c) => (
          <div key={c.id} className="border rounded p-3">
            <div className="font-semibold">
              {c.firstName} {c.lastName || ""}
            </div>
            <div className="text-sm text-gray-600">{c.email || "-"}</div>
            <div className="text-sm text-gray-600">{c.phone || "-"}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function VehiclesPanel() {
  const [rows, setRows] = useState<Vehicle[]>([]);
  useEffect(() => {
    api.get<Vehicle[]>("/api/vehicles").then((r) => setRows(r.data));
  }, []);
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
      {rows.map((v) => (
        <div key={v.id} className="border rounded p-3">
          <div className="font-semibold">
            {v.make} {v.model} {v.year ? `(${v.year})` : ""}
          </div>
          <div className="text-sm text-gray-600">Plate: {v.plate || "-"}</div>
          <div className="text-sm text-gray-600">VIN: {v.vin || "-"}</div>
          <div className="text-sm text-gray-600">ODO: {v.odometer ?? "-"}</div>
        </div>
      ))}
    </div>
  );
}

function TechsBaysPanel() {
  const [techs, setTechs] = useState<Technician[]>([]);
  const [bays, setBays] = useState<Bay[]>([]);
  useEffect(() => {
    api.get<Technician[]>("/api/techs").then((r) => setTechs(r.data));
    api.get<Bay[]>("/api/bays").then((r) => setBays(r.data));
  }, []);
  return (
    <div className="grid md:grid-cols-2 gap-4">
      <div>
        <h3 className="font-semibold mb-2">Technicians</h3>
        <div className="space-y-2">
          {techs.map((t) => (
            <div
              key={t.id}
              className="border rounded p-2 flex items-center justify-between"
            >
              <span>{t.name}</span>
              <span
                className={clsx(
                  "text-xs px-2 py-1 rounded",
                  t.active
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-gray-100 text-gray-600"
                )}
              >
                {t.active ? "Active" : "Inactive"}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div>
        <h3 className="font-semibold mb-2">Bays</h3>
        <div className="space-y-2">
          {bays.map((b) => (
            <div
              key={b.id}
              className="border rounded p-2 flex items-center justify-between"
            >
              <span>{b.name}</span>
              <span
                className={clsx(
                  "text-xs px-2 py-1 rounded",
                  b.active
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-gray-100 text-gray-600"
                )}
              >
                {b.active ? "Active" : "Inactive"}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function DayAppointmentsPanel() {
  const [rows, setRows] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(false);

  const now = new Date();
  const from = new Date(now);
  from.setHours(0, 0, 0, 0);
  const to = new Date(now);
  to.setHours(23, 59, 59, 999);

  async function fetchAppts() {
    setLoading(true);
    try {
      const { data } = await api.get<Appointment[]>(
        `/api/appointments?from=${from.toISOString()}&to=${to.toISOString()}`
      );
      setRows(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchAppts();
    // eslint-disable-next-line
  }, []);

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold">Today&apos;s Appointments</h3>
        <button className="text-sm border rounded px-3 py-1" onClick={fetchAppts}>
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>
      <div className="space-y-2">
        {rows.map((a) => (
          <div key={a.id} className="border rounded p-3">
            <div className="flex items-center justify-between">
              <div className="font-medium">
                {a.type} · {a.customer?.firstName} {a.customer?.lastName || ""}
              </div>
              <div className="text-xs text-gray-600">
                {fmt(a.startsAt)} → {fmt(a.endsAt)}
              </div>
            </div>
            <div className="text-sm text-gray-700">
              Vehicle: {a.vehicle?.make} {a.vehicle?.model}{" "}
              {a.vehicle?.plate ? `(${a.vehicle?.plate})` : ""} · Tech:{" "}
              {a.technician?.name || "-"} · Bay: {a.bay?.name || "-"}
            </div>
            <div className="text-xs mt-1">
              <span
                className={clsx(
                  "px-2 py-0.5 rounded",
                  a.status === "SCHEDULED" && "bg-blue-100 text-blue-700",
                  a.status === "IN_BAY" && "bg-amber-100 text-amber-700",
                  a.status === "DONE" && "bg-emerald-100 text-emerald-700",
                  a.status === "CANCELLED" && "bg-red-100 text-red-700"
                )}
              >
                {a.status}
              </span>
            </div>
          </div>
        ))}
        {!rows.length && (
          <div className="text-sm text-gray-500">No appointments today.</div>
        )}
      </div>
    </div>
  );
}

/* =========================
   Parts / Suppliers / Purchasing
   ========================= */
function PartsPanel() {
  const [rows, setRows] = useState<Part[]>([]);
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState<number>(0);
  const [stockQty, setStockQty] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    const { data } = await api.get<Part[]>("/api/parts");
    setRows(data);
  }
  useEffect(() => {
    load();
  }, []);

  async function createPart(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await api.post("/api/parts", {
        sku,
        name,
        price: Number(price),
        stockQty: Number(stockQty),
      });
      setSku("");
      setName("");
      setPrice(0);
      setStockQty(0);
      await load();
    } catch (e: any) {
      setErr(e?.response?.data?.error || "Failed to create part");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid md:grid-cols-3 gap-6">
      <div className="md:col-span-2">
        <h3 className="font-semibold mb-2">Catalog</h3>
        <div className="space-y-2">
          {rows.map((p) => (
            <div
              key={p.id}
              className="border rounded p-2 flex items-center justify-between"
            >
              <div>
                <div className="font-medium">{p.name}</div>
                <div className="text-xs text-gray-600">SKU: {p.sku}</div>
              </div>
              <div className="text-right">
                <div className="text-sm">₹ {Number(p.price).toFixed(2)}</div>
                <div className="text-xs text-gray-600">Stock: {p.stockQty}</div>
              </div>
            </div>
          ))}
          {!rows.length && (
            <div className="text-sm text-gray-500">No parts yet.</div>
          )}
        </div>
      </div>
      <div>
        <h3 className="font-semibold mb-2">Add Part</h3>
        <form onSubmit={createPart} className="space-y-2">
          <input
            className="w-full border rounded p-2"
            placeholder="SKU"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
          />
          <input
            className="w-full border rounded p-2"
            placeholder="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <input
            className="w-full border rounded p-2"
            placeholder="Price"
            type="number"
            step="0.01"
            value={price}
            onChange={(e) => setPrice(Number(e.target.value))}
          />
          <input
            className="w-full border rounded p-2"
            placeholder="Initial Stock"
            type="number"
            value={stockQty}
            onChange={(e) => setStockQty(Number(e.target.value))}
          />
          {err && <div className="text-xs text-red-600">{err}</div>}
          <button
            className="bg-blue-600 text-white rounded px-4 py-2 w-full disabled:opacity-50"
            disabled={busy}
          >
            {busy ? "Saving..." : "Create Part"}
          </button>
        </form>
      </div>
    </div>
  );
}

function SuppliersPanel() {
  const [rows, setRows] = useState<Supplier[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    const { data } = await api.get<Supplier[]>("/api/suppliers");
    setRows(data);
  }
  useEffect(() => {
    load();
  }, []);

  async function createSupplier(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await api.post("/api/suppliers", {
        name,
        email: email || undefined,
        phone: phone || undefined,
        address: address || undefined,
      });
      setName("");
      setEmail("");
      setPhone("");
      setAddress("");
      await load();
    } catch (e: any) {
      setErr(e?.response?.data?.error || "Failed to create supplier");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid md:grid-cols-3 gap-6">
      <div className="md:col-span-2">
        <h3 className="font-semibold mb-2">Suppliers</h3>
        <div className="space-y-2">
          {rows.map((s) => (
            <div key={s.id} className="border rounded p-2">
              <div className="font-medium">{s.name}</div>
              <div className="text-xs text-gray-600">{s.email || "-"}</div>
              <div className="text-xs text-gray-600">{s.phone || "-"}</div>
              <div className="text-xs text-gray-600">{s.address || "-"}</div>
            </div>
          ))}
          {!rows.length && (
            <div className="text-sm text-gray-500">No suppliers yet.</div>
          )}
        </div>
      </div>
      <div>
        <h3 className="font-semibold mb-2">Add Supplier</h3>
        <form onSubmit={createSupplier} className="space-y-2">
          <input
            className="w-full border rounded p-2"
            placeholder="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <input
            className="w-full border rounded p-2"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            className="w-full border rounded p-2"
            placeholder="Phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <input
            className="w-full border rounded p-2"
            placeholder="Address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
          {err && <div className="text-xs text-red-600">{err}</div>}
          <button
            className="bg-blue-600 text-white rounded px-4 py-2 w-full disabled:opacity-50"
            disabled={busy}
          >
            {busy ? "Saving..." : "Create Supplier"}
          </button>
        </form>
      </div>
    </div>
  );
}

function PurchaseOrdersPanel() {
  const [pos, setPOs] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [parts, setParts] = useState<Part[]>([]);

  const [supplierId, setSupplierId] = useState("");
  const [notes, setNotes] = useState("");
  const [busyCreate, setBusyCreate] = useState(false);
  const [errCreate, setErrCreate] = useState<string | null>(null);

  async function loadAll() {
    const [poRes, sRes, pRes] = await Promise.all([
      api.get<PurchaseOrder[]>("/api/pos"),
      api.get<Supplier[]>("/api/suppliers"),
      api.get<Part[]>("/api/parts"),
    ]);
    setPOs(poRes.data);
    setSuppliers(sRes.data);
    setParts(pRes.data);
  }
  useEffect(() => {
    loadAll();
  }, []);

  async function createPO(e: React.FormEvent) {
    e.preventDefault();
    if (!supplierId) return;
    setBusyCreate(true);
    setErrCreate(null);
    try {
      await api.post("/api/pos", { supplierId, notes: notes || undefined });
      setSupplierId("");
      setNotes("");
      await loadAll();
    } catch (e: any) {
      setErrCreate(e?.response?.data?.error || "Failed to create PO");
    } finally {
      setBusyCreate(false);
    }
  }

  return (
    <div className="grid md:grid-cols-3 gap-6">
      <div className="md:col-span-2 space-y-4">
        <h3 className="font-semibold">Purchase Orders</h3>
        <div className="space-y-3">
          {pos.map((po) => (
            <POTile key={po.id} po={po} parts={parts} onChanged={loadAll} />
          ))}
          {!pos.length && (
            <div className="text-sm text-gray-500">No POs yet.</div>
          )}
        </div>
      </div>
      <div>
        <h3 className="font-semibold mb-2">Create PO</h3>
        <form onSubmit={createPO} className="space-y-2">
          <select
            className="w-full border rounded p-2"
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
          >
            <option value="">Select supplier</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <textarea
            className="w-full border rounded p-2"
            placeholder="Notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          {errCreate && <div className="text-xs text-red-600">{errCreate}</div>}
          <button
            className="bg-blue-600 text-white rounded px-4 py-2 w-full disabled:opacity-50"
            disabled={busyCreate || !supplierId}
          >
            {busyCreate ? "Creating..." : "Create PO"}
          </button>
        </form>
        <div className="text-xs text-gray-500 mt-3">
          After creating a PO, expand it to add items and receive (GRN).
        </div>
      </div>
    </div>
  );
}

function POTile({
  po,
  parts,
  onChanged,
}: {
  po: PurchaseOrder;
  parts: Part[];
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);

  const [partId, setPartId] = useState<string>("");
  const [description, setDescription] = useState("");
  const [qtyOrdered, setQtyOrdered] = useState<number>(1);
  const [unitCost, setUnitCost] = useState<number>(0);
  const [busyAdd, setBusyAdd] = useState(false);
  const [errAdd, setErrAdd] = useState<string | null>(null);

  const [reference, setReference] = useState("");
  const [receiveLines, setReceiveLines] = useState<
    { poItemId: string; qty: number; unitCost?: number }[]
  >([]);
  const [busyRecv, setBusyRecv] = useState(false);
  const [errRecv, setErrRecv] = useState<string | null>(null);

  useEffect(() => {
    setReceiveLines(
      (po.items || []).map((it) => ({
        poItemId: it.id,
        qty: 0,
        unitCost: undefined,
      }))
    );
  }, [open, po.items]);

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    if (!description || qtyOrdered <= 0) return;
    setBusyAdd(true);
    setErrAdd(null);
    try {
      await api.post(`/api/pos/${po.id}/items`, {
        partId: partId || undefined,
        description,
        qtyOrdered: Number(qtyOrdered),
        unitCost: Number(unitCost),
      });
      setPartId("");
      setDescription("");
      setQtyOrdered(1);
      setUnitCost(0);
      await onChanged();
    } catch (e: any) {
      setErrAdd(e?.response?.data?.error || "Failed to add item");
    } finally {
      setBusyAdd(false);
    }
  }

  async function doReceive(e: React.FormEvent) {
    e.preventDefault();
    const items = receiveLines.filter((l) => l.qty > 0);
    if (!items.length) return;
    setBusyRecv(true);
    setErrRecv(null);
    try {
      await api.post(`/api/pos/${po.id}/receive`, {
        reference: reference || undefined,
        items,
      });
      setReference("");
      await onChanged();
    } catch (e: any) {
      setErrRecv(e?.response?.data?.error || "Failed to receive");
    } finally {
      setBusyRecv(false);
    }
  }

  return (
    <div className="border rounded">
      <div
        className="p-3 flex items-center justify-between cursor-pointer"
        onClick={() => setOpen((v) => !v)}
      >
        <div>
          <div className="font-medium">
            PO #{po.id.slice(0, 8)} · {po.supplier?.name}
          </div>
          <div className="text-xs text-gray-600">
            {fmt(po.createdAt)} · Status: {po.status}
          </div>
        </div>
        <div className="text-sm text-gray-600">{po.notes || ""}</div>
      </div>

      {open && (
        <div className="border-t p-3 space-y-4">
          <div>
            <h4 className="font-semibold mb-1">Items</h4>
            <div className="space-y-2">
              {po.items.map((it) => (
                <div
                  key={it.id}
                  className="border rounded p-2 flex items-center justify-between"
                >
                  <div>
                    <div className="font-medium">{it.description}</div>
                    <div className="text-xs text-gray-600">
                      {it.part
                        ? `SKU ${it.part.sku} · ${it.part.name}`
                        : "Ad-hoc"}
                    </div>
                  </div>
                  <div className="text-right text-sm">
                    <div>
                      {it.qtyReceived}/{it.qtyOrdered} @ ₹{" "}
                      {Number(it.unitCost).toFixed(2)}
                    </div>
                    <div className="text-xs text-gray-600">
                      Total: ₹ {Number(it.totalCost).toFixed(2)}
                    </div>
                  </div>
                </div>
              ))}
              {!po.items.length && (
                <div className="text-sm text-gray-500">No items on this PO.</div>
              )}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="border rounded p-3">
              <div className="font-semibold mb-2">Add Item</div>
              <form onSubmit={addItem} className="space-y-2">
                <select
                  className="w-full border rounded p-2"
                  value={partId}
                  onChange={(e) => setPartId(e.target.value)}
                >
                  <option value="">(Optional) Link to Part</option>
                  {parts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} · {p.name}
                    </option>
                  ))}
                </select>
                <input
                  className="w-full border rounded p-2"
                  placeholder="Description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    className="w-full border rounded p-2"
                    placeholder="Qty"
                    type="number"
                    min={1}
                    value={qtyOrdered}
                    onChange={(e) => setQtyOrdered(Number(e.target.value))}
                    required
                  />
                  <input
                    className="w-full border rounded p-2"
                    placeholder="Unit cost"
                    type="number"
                    step="0.01"
                    min={0}
                    value={unitCost}
                    onChange={(e) => setUnitCost(Number(e.target.value))}
                    required
                  />
                </div>
                {errAdd && <div className="text-xs text-red-600">{errAdd}</div>}
                <button
                  className="bg-blue-600 text-white rounded px-4 py-2 w-full disabled:opacity-50"
                  disabled={busyAdd}
                >
                  {busyAdd ? "Adding..." : "Add Item"}
                </button>
              </form>
            </div>

            <div className="border rounded p-3">
              <div className="font-semibold mb-2">Receive (GRN)</div>
              <form onSubmit={doReceive} className="space-y-2">
                <input
                  className="w-full border rounded p-2"
                  placeholder="Reference (e.g. GRN-001)"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                />
                <div className="space-y-2 max-h-64 overflow-auto pr-1">
                  {po.items.map((it, idx) => (
                    <div key={it.id} className="border rounded p-2">
                      <div className="text-sm font-medium">{it.description}</div>
                      <div className="text-xs text-gray-600 mb-1">
                        Remaining: {Math.max(0, it.qtyOrdered - it.qtyReceived)} (received{" "}
                        {it.qtyReceived} / ordered {it.qtyOrdered})
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          className="border rounded p-2"
                          placeholder="Qty to receive"
                          type="number"
                          min={0}
                          max={Math.max(0, it.qtyOrdered - it.qtyReceived)}
                          value={receiveLines[idx]?.qty ?? 0}
                          onChange={(e) => {
                            const next = [...receiveLines];
                            next[idx] = {
                              ...(next[idx] || { poItemId: it.id, qty: 0 }),
                              qty: Number(e.target.value),
                            };
                            setReceiveLines(next);
                          }}
                        />
                        <input
                          className="border rounded p-2"
                          placeholder={`Unit cost (default ${Number(
                            it.unitCost
                          ).toFixed(2)})`}
                          type="number"
                          step="0.01"
                          min={0}
                          value={receiveLines[idx]?.unitCost ?? ""}
                          onChange={(e) => {
                            const val =
                              e.target.value === ""
                                ? undefined
                                : Number(e.target.value);
                            const next = [...receiveLines];
                            next[idx] = {
                              ...(next[idx] || { poItemId: it.id, qty: 0 }),
                              unitCost: val,
                            };
                            setReceiveLines(next);
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                {errRecv && <div className="text-xs text-red-600">{errRecv}</div>}
                <button
                  className="bg-emerald-600 text-white rounded px-4 py-2 w-full disabled:opacity-50"
                  disabled={busyRecv}
                >
                  {busyRecv ? "Receiving..." : "Post GRN"}
                </button>
                <div className="text-[11px] text-gray-500 mt-1">
                  Posting GRN will update PO status and increment stock for catalog parts.
                </div>
              </form>
            </div>
          </div>

          <div>
            <div className="font-semibold mb-1">Receipts</div>
            <div className="space-y-2">
              {po.grns.map((g) => (
                <div key={g.id} className="border rounded p-2">
                  <div className="text-sm">
                    GRN #{g.id.slice(0, 8)} · {g.reference || "-"} ·{" "}
                    {fmt(g.receivedAt)}
                  </div>
                  <div className="text-xs text-gray-600">
                    {g.items.length} item(s)
                  </div>
                </div>
              ))}
              {!po.grns.length && (
                <div className="text-sm text-gray-500">No receipt yet.</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================
   Minimal lists
   ========================= */
function InvoicesPanel() {
  const [rows, setRows] = useState<Invoice[]>([]);
  useEffect(() => {
    api.get<Invoice[]>("/api/invoices").then((r) => setRows(r.data));
  }, []);
  return (
    <div className="space-y-2">
      {rows.map((inv) => (
        <div
          key={inv.id}
          className="border rounded p-2 flex items-center justify-between"
        >
          <div>
            <div className="font-medium">Invoice #{inv.id.slice(0, 8)}</div>
            <div className="text-xs text-gray-600">
              {fmt(inv.createdAt)} · Status: {inv.status}
            </div>
          </div>
          <div className="text-right">
            <div className="text-sm">
              Subtotal ₹ {Number(inv.subtotal).toFixed(2)}
            </div>
            <div className="text-sm">Tax ₹ {Number(inv.tax).toFixed(2)}</div>
            <div className="font-semibold">
              Total ₹ {Number(inv.total).toFixed(2)}
            </div>
          </div>
        </div>
      ))}
      {!rows.length && (
        <div className="text-sm text-gray-500">No invoices yet.</div>
      )}
    </div>
  );
}

function EstimatesPanel({ onOpen }: { onOpen: (id: string) => void }) {
  const [rows, setRows] = useState<Estimate[]>([]);
  useEffect(() => {
    api.get<Estimate[]>("/api/estimates").then((r) => setRows(r.data));
  }, []);
  return (
    <div className="space-y-2">
      {rows.map((e) => (
        <button
          key={e.id}
          onClick={() => onOpen(e.id)}
          className="w-full text-left border rounded p-2 hover:bg-gray-50 flex items-center justify-between"
        >
          <div>
            <div className="font-medium">Estimate #{e.id.slice(0, 8)}</div>
            <div className="text-xs text-gray-600">
              {fmt(e.createdAt)} · {e.status}
            </div>
          </div>
          <div className="font-semibold">
            ₹ {Number(e.total).toFixed(2)}
          </div>
        </button>
      ))}
      {!rows.length && (
        <div className="text-sm text-gray-500">No estimates yet.</div>
      )}
    </div>
  );
}

function WorkOrdersPanel({ onOpen }: { onOpen: (id: string) => void }) {
  const [rows, setRows] = useState<WorkOrder[]>([]);
  useEffect(() => {
    api.get<WorkOrder[]>("/api/workorders").then((r) => setRows(r.data));
  }, []);
  return (
    <div className="space-y-2">
      {rows.map((wo) => (
        <button
          key={wo.id}
          onClick={() => onOpen(wo.id)}
          className="w-full text-left border rounded p-2 hover:bg-gray-50 flex items-center justify-between"
        >
          <div>
            <div className="font-medium">WO #{wo.id.slice(0, 8)}</div>
            <div className="text-xs text-gray-600">
              {fmt(wo.createdAt)} · {wo.status}
            </div>
          </div>
          <div className="font-semibold">
            ₹ {Number(wo.total).toFixed(2)}
          </div>
        </button>
      ))}
      {!rows.length && (
        <div className="text-sm text-gray-500">No work orders yet.</div>
      )}
    </div>
  );
}

/* =========================
   NEW: Estimate Detail
   ========================= */
function EstimateDetail({
  id,
  onBack,
  onOpenWorkOrder,
  claims,
}: {
  id: string;
  onBack: () => void;
  onOpenWorkOrder: (id: string) => void;
  claims: Claims | null;
}) {
  const [row, setRow] = useState<Estimate | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  // add item form
  const [desc, setDesc] = useState("");
  const [qty, setQty] = useState<number>(1);
  const [unit, setUnit] = useState<number>(0);
  const editable = canEdit(claims);

  async function load() {
    setLoading(true);
    setErr(null);
    try {
      const { data } = await api.get<Estimate>(`/api/estimates/${id}`);
      setRow(data);
    } catch (e: any) {
      setErr(e?.response?.data?.error || "Failed to load estimate");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line
  }, [id]);

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    if (!desc || qty <= 0) return;
    await api.post(`/api/estimates/${id}/items`, {
      description: desc,
      qty: Number(qty),
      unitPrice: Number(unit),
    });
    setDesc("");
    setQty(1);
    setUnit(0);
    await load();
  }

  async function updateItem(item: EstimateItem, changes: Partial<EstimateItem>) {
    await api.patch(`/api/estimates/${id}/items/${item.id}`, {
      description: changes.description ?? item.description,
      qty: changes.qty ?? item.qty,
      unitPrice: changes.unitPrice ?? item.unitPrice,
    });
    await load();
  }

  async function deleteItem(item: EstimateItem) {
    if (!confirm("Delete item?")) return;
    await api.delete(`/api/estimates/${id}/items/${item.id}`);
    await load();
  }

  async function convertToWO() {
    const { data } = await api.post(`/api/estimates/${id}/convert`, {});
    const woId = data?.id || data?.workOrder?.id || null;
    if (woId) onOpenWorkOrder(woId);
    else await load(); // fallback
  }

  if (loading) return <div>Loading...</div>;
  if (err) return <div className="text-red-600">{err}</div>;
  if (!row) return <div>Not found</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button className="text-sm border rounded px-3 py-1" onClick={onBack}>
          ← Back
        </button>
        <div className="text-right">
          <div className="font-semibold">Estimate #{row.id.slice(0, 8)}</div>
          <div className="text-xs text-gray-600">
            {fmt(row.createdAt)} · {row.status}
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <div className="md:col-span-2 space-y-3">
          <div className="border rounded">
            <div className="p-3 font-semibold border-b">Items</div>
            <div className="p-3 space-y-2">
              {row.items?.map((it) => (
                <EstimateItemRow
                  key={it.id}
                  item={it}
                  onSave={(changes) => updateItem(it, changes)}
                  onDelete={() => deleteItem(it)}
                  editable={editable}
                />
              ))}
              {!row.items?.length && (
                <div className="text-sm text-gray-500">No items yet.</div>
              )}
            </div>
          </div>

          {editable && (
            <div className="border rounded p-3">
              <div className="font-semibold mb-2">Add Item</div>
              <form onSubmit={addItem} className="space-y-2">
                <input
                  className="w-full border rounded p-2"
                  placeholder="Description"
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  required
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    className="w-full border rounded p-2"
                    placeholder="Qty"
                    type="number"
                    min={1}
                    value={qty}
                    onChange={(e) => setQty(Number(e.target.value))}
                    required
                  />
                  <input
                    className="w-full border rounded p-2"
                    placeholder="Unit price"
                    type="number"
                    step="0.01"
                    min={0}
                    value={unit}
                    onChange={(e) => setUnit(Number(e.target.value))}
                    required
                  />
                </div>
                <button className="bg-blue-600 text-white rounded px-4 py-2">
                  Add
                </button>
              </form>
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="border rounded p-3">
            <div className="font-semibold">Summary</div>
            <div className="mt-2 text-sm">
              <div className="flex justify-between">
                <span>Status</span>
                <span className="font-medium">{row.status}</span>
              </div>
              <div className="flex justify-between">
                <span>Total</span>
                <span className="font-semibold">
                  ₹ {Number(row.total).toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          {editable && (
            <button
              onClick={convertToWO}
              className="w-full bg-emerald-600 text-white rounded px-4 py-2"
            >
              Convert to Work Order
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function EstimateItemRow({
  item,
  onSave,
  onDelete,
  editable,
}: {
  item: EstimateItem;
  onSave: (changes: Partial<EstimateItem>) => void;
  onDelete: () => void;
  editable: boolean;
}) {
  const [isEdit, setIsEdit] = useState(false);
  const [desc, setDesc] = useState(item.description);
  const [qty, setQty] = useState<number>(item.qty);
  const [unit, setUnit] = useState<number>(item.unitPrice);

  function total() {
    return Number(qty * unit).toFixed(2);
  }

  if (!isEdit || !editable) {
    return (
      <div className="border rounded p-2 flex items-center justify-between">
        <div>
          <div className="font-medium">{item.description}</div>
          <div className="text-xs text-gray-600">
            {item.qty} × ₹ {Number(item.unitPrice).toFixed(2)}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="font-semibold">₹ {Number(item.total).toFixed(2)}</div>
          {editable && (
            <>
              <button
                className="text-xs border rounded px-2 py-1"
                onClick={() => setIsEdit(true)}
              >
                Edit
              </button>
              <button
                className="text-xs border rounded px-2 py-1 text-red-600"
                onClick={onDelete}
              >
                Delete
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="border rounded p-2">
      <div className="grid md:grid-cols-4 gap-2 items-end">
        <input
          className="border rounded p-2 md:col-span-2"
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
        />
        <input
          className="border rounded p-2"
          type="number"
          min={1}
          value={qty}
          onChange={(e) => setQty(Number(e.target.value))}
        />
        <input
          className="border rounded p-2"
          type="number"
          step="0.01"
          min={0}
          value={unit}
          onChange={(e) => setUnit(Number(e.target.value))}
        />
      </div>
      <div className="mt-2 flex items-center justify-between">
        <div className="text-sm text-gray-600">Total: ₹ {total()}</div>
        <div className="space-x-2">
          <button
            className="text-xs border rounded px-2 py-1"
            onClick={() => setIsEdit(false)}
          >
            Cancel
          </button>
          <button
            className="text-xs border rounded px-2 py-1 bg-blue-600 text-white"
            onClick={() => {
              onSave({ description: desc, qty, unitPrice: unit });
              setIsEdit(false);
            }}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

/* =========================
   NEW: Work Order Detail
   ========================= */
function WorkOrderDetail({
  id,
  onBack,
  claims,
}: {
  id: string;
  onBack: () => void;
  claims: Claims | null;
}) {
  const [row, setRow] = useState<WorkOrder | null>(null);
  const [parts, setParts] = useState<Part[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const editable = canEdit(claims);

  // add item
  const [kind, setKind] = useState<"LABOR" | "PART">("LABOR");
  const [desc, setDesc] = useState("");
  const [qty, setQty] = useState<number>(1);
  const [unit, setUnit] = useState<number>(0);
  const [partId, setPartId] = useState<string>("");

  const [status, setStatus] = useState<WorkOrder["status"]>("OPEN");
  const canSetStatus = editable;

  async function load() {
    setLoading(true);
    setErr(null);
    try {
      const [woRes, partsRes] = await Promise.all([
        api.get<WorkOrder>(`/api/workorders/${id}`),
        api.get<Part[]>("/api/parts"),
      ]);
      setRow(woRes.data);
      setStatus(woRes.data.status);
      setParts(partsRes.data);
    } catch (e: any) {
      setErr(e?.response?.data?.error || "Failed to load work order");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line
  }, [id]);

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    if (!desc || qty <= 0) return;
    await api.post(`/api/workorders/${id}/items`, {
      kind,
      description: desc,
      qty: Number(qty),
      unitPrice: Number(unit),
      partId: kind === "PART" && partId ? partId : undefined,
    });
    setKind("LABOR");
    setDesc("");
    setQty(1);
    setUnit(0);
    setPartId("");
    await load();
  }

  async function updateItem(item: WorkOrderItem, changes: Partial<WorkOrderItem>) {
    await api.patch(`/api/workorders/${id}/items/${item.id}`, {
      kind: changes.kind ?? item.kind,
      description: changes.description ?? item.description,
      qty: changes.qty ?? item.qty,
      unitPrice: changes.unitPrice ?? item.unitPrice,
      partId:
        changes.partId !== undefined
          ? changes.partId || null
          : item.partId || null,
    });
    await load();
  }

  async function deleteItem(item: WorkOrderItem) {
    if (!confirm("Delete item?")) return;
    await api.delete(`/api/workorders/${id}/items/${item.id}`);
    await load();
  }

  async function saveStatus() {
    await api.post(`/api/workorders/${id}/status`, { status });
    await load();
  }

  if (loading) return <div>Loading...</div>;
  if (err) return <div className="text-red-600">{err}</div>;
  if (!row) return <div>Not found</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button className="text-sm border rounded px-3 py-1" onClick={onBack}>
          ← Back
        </button>
        <div className="text-right">
          <div className="font-semibold">Work Order #{row.id.slice(0, 8)}</div>
          <div className="text-xs text-gray-600">
            {fmt(row.createdAt)} · {row.status}
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <div className="md:col-span-2 space-y-3">
          <div className="border rounded">
            <div className="p-3 font-semibold border-b">Items</div>
            <div className="p-3 space-y-2">
              {row.items?.map((it) => (
                <WOItemRow
                  key={it.id}
                  item={it}
                  parts={parts}
                  onSave={(changes) => updateItem(it, changes)}
                  onDelete={() => deleteItem(it)}
                  editable={editable}
                />
              ))}
              {!row.items?.length && (
                <div className="text-sm text-gray-500">No items yet.</div>
              )}
            </div>
          </div>

          {editable && (
            <div className="border rounded p-3">
              <div className="font-semibold mb-2">Add Item</div>
              <form onSubmit={addItem} className="space-y-2">
                <div className="grid md:grid-cols-3 gap-2">
                  <select
                    className="border rounded p-2"
                    value={kind}
                    onChange={(e) => setKind(e.target.value as "LABOR" | "PART")}
                  >
                    <option value="LABOR">Labor</option>
                    <option value="PART">Part</option>
                  </select>
                  <input
                    className="border rounded p-2 md:col-span-2"
                    placeholder="Description"
                    value={desc}
                    onChange={(e) => setDesc(e.target.value)}
                    required
                  />
                </div>
                {kind === "PART" && (
                  <select
                    className="w-full border rounded p-2"
                    value={partId}
                    onChange={(e) => setPartId(e.target.value)}
                  >
                    <option value="">Link catalog part (optional)</option>
                    {parts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.sku} · {p.name} (₹ {Number(p.price).toFixed(2)} · Stock {p.stockQty})
                      </option>
                    ))}
                  </select>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <input
                    className="w-full border rounded p-2"
                    placeholder="Qty"
                    type="number"
                    min={1}
                    value={qty}
                    onChange={(e) => setQty(Number(e.target.value))}
                    required
                  />
                  <input
                    className="w-full border rounded p-2"
                    placeholder="Unit price"
                    type="number"
                    step="0.01"
                    min={0}
                    value={unit}
                    onChange={(e) => setUnit(Number(e.target.value))}
                    required
                  />
                </div>
                <button className="bg-blue-600 text-white rounded px-4 py-2">
                  Add
                </button>
              </form>
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="border rounded p-3">
            <div className="font-semibold">Summary</div>
            <div className="mt-2 text-sm space-y-1">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>₹ {Number(row.subtotal).toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tax</span>
                <span>₹ {Number(row.tax).toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Total</span>
                <span>₹ {Number(row.total).toFixed(2)}</span>
              </div>
            </div>
          </div>

          {canSetStatus && (
            <div className="border rounded p-3">
              <div className="font-semibold mb-2">Status</div>
              <div className="flex gap-2">
                <select
                  className="border rounded p-2 flex-1"
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as WorkOrder["status"])
                  }
                >
                  <option value="OPEN">Open</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="READY">Ready</option>
                  <option value="CLOSED">Closed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
                <button
                  className="border rounded px-3 py-2"
                  onClick={saveStatus}
                >
                  Save
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function WOItemRow({
  item,
  onSave,
  onDelete,
  editable,
  parts,
}: {
  item: WorkOrderItem;
  onSave: (changes: Partial<WorkOrderItem>) => void;
  onDelete: () => void;
  editable: boolean;
  parts: Part[];
}) {
  const [isEdit, setIsEdit] = useState(false);
  const [kind, setKind] = useState<"LABOR" | "PART">(item.kind);
  const [desc, setDesc] = useState(item.description);
  const [qty, setQty] = useState<number>(item.qty);
  const [unit, setUnit] = useState<number>(item.unitPrice);
  const [partId, setPartId] = useState<string>(item.partId || "");

  const total = Number(qty * unit).toFixed(2);

  if (!isEdit || !editable) {
    return (
      <div className="border rounded p-2">
        <div className="flex items-center justify-between">
          <div className="font-medium">
            {item.kind === "PART" ? "Part" : "Labor"} · {item.description}
          </div>
          <div className="font-semibold">₹ {Number(item.total).toFixed(2)}</div>
        </div>
        <div className="text-xs text-gray-600 flex items-center justify-between mt-1">
          <div>
            {item.qty} × ₹ {Number(item.unitPrice).toFixed(2)}
            {item.part ? ` · ${item.part.sku} · ${item.part.name}` : ""}
          </div>
          {editable && (
            <div className="space-x-2">
              <button
                className="text-xs border rounded px-2 py-1"
                onClick={() => setIsEdit(true)}
              >
                Edit
              </button>
              <button
                className="text-xs border rounded px-2 py-1 text-red-600"
                onClick={onDelete}
              >
                Delete
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="border rounded p-2">
      <div className="grid md:grid-cols-5 gap-2 items-end">
        <select
          className="border rounded p-2"
          value={kind}
          onChange={(e) => setKind(e.target.value as "LABOR" | "PART")}
        >
          <option value="LABOR">Labor</option>
          <option value="PART">Part</option>
        </select>
        <input
          className="border rounded p-2 md:col-span-2"
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
        />
        <input
          className="border rounded p-2"
          type="number"
          min={1}
          value={qty}
          onChange={(e) => setQty(Number(e.target.value))}
        />
        <input
          className="border rounded p-2"
          type="number"
          step="0.01"
          min={0}
          value={unit}
          onChange={(e) => setUnit(Number(e.target.value))}
        />
      </div>
      {kind === "PART" && (
        <div className="mt-2">
          <select
            className="border rounded p-2 w-full"
            value={partId}
            onChange={(e) => setPartId(e.target.value)}
          >
            <option value="">Link catalog part (optional)</option>
            {parts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.sku} · {p.name} (₹ {Number(p.price).toFixed(2)} · Stock {p.stockQty})
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="mt-2 flex items-center justify-between">
        <div className="text-sm text-gray-600">Total: ₹ {total}</div>
        <div className="space-x-2">
          <button
            className="text-xs border rounded px-2 py-1"
            onClick={() => setIsEdit(false)}
          >
            Cancel
          </button>
          <button
            className="text-xs border rounded px-2 py-1 bg-blue-600 text-white"
            onClick={() => {
              onSave({
                kind,
                description: desc,
                qty,
                unitPrice: unit,
                partId: kind === "PART" ? partId || null : null,
              });
              setIsEdit(false);
            }}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

/* =========================
   Sleek NavBar (kept)
   ========================= */
type Tab =
  | "dashboard"
  | "customers"
  | "vehicles"
  | "techs_bays"
  | "appointments"
  | "parts"
  | "suppliers"
  | "purchasing"
  | "estimates"
  | "workorders"
  | "invoices"
  // new detail views:
  | "estimate_detail"
  | "workorder_detail";

const PRIMARY_TABS: { key: Tab; label: string; icon: JSX.Element }[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor">
        <path d="M3 13h8V3H3v10zM13 21h8v-6h-8v6zM13 3v8h8V3h-8zM3 21h8v-6H3v6z" strokeWidth="1.5"/>
      </svg>
    ),
  },
  {
    key: "appointments",
    label: "Appointments",
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor">
        <path d="M8 2v4M16 2v4M3 10h18M5 6h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" strokeWidth="1.5"/>
      </svg>
    ),
  },
  {
    key: "purchasing",
    label: "Purchasing",
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor">
        <path d="M6 6h15l-1.5 9h-12z" strokeWidth="1.5"/><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/>
      </svg>
    ),
  },
];

const MORE_TABS: { key: Tab; label: string }[] = [
  { key: "customers", label: "Customers" },
  { key: "vehicles", label: "Vehicles" },
  { key: "techs_bays", label: "Techs & Bays" },
  { key: "parts", label: "Parts" },
  { key: "suppliers", label: "Suppliers" },
  { key: "estimates", label: "Estimates" },
  { key: "workorders", label: "Work Orders" },
  { key: "invoices", label: "Invoices" },
];

function useClickOutside<T extends HTMLElement>(onOutside: () => void) {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!ref.current) return;
      if (!ref.current.contains(e.target as Node)) onOutside();
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [onOutside]);
  return ref;
}

function NavBar({
  tab,
  setTab,
  claims,
  onSignOut,
}: {
  tab: Tab;
  setTab: (t: Tab) => void;
  claims: Claims | null;
  onSignOut: () => void;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const moreRef = useClickOutside<HTMLDivElement>(() => setMoreOpen(false));

  return (
    <div className="sticky top-0 z-20 border-b bg-white/70 backdrop-blur supports-[backdrop-filter]:bg-white/60">
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="select-none">
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-emerald-600 font-extrabold text-lg">
              Garage&nbsp;SaaS
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-1 ml-2">
            {PRIMARY_TABS.map((it) => (
              <button
                key={it.key}
                className={clsx(
                  "group inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm transition",
                  tab === it.key
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-gray-700 hover:bg-gray-100"
                )}
                onClick={() => setTab(it.key)}
              >
                {it.icon}
                <span>{it.label}</span>
              </button>
            ))}
            <div className="relative" ref={moreRef}>
              <button
                className={clsx(
                  "inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm transition",
                  MORE_TABS.some((m) => m.key === tab)
                    ? "bg-gray-900 text-white"
                    : "text-gray-700 hover:bg-gray-100"
                )}
                onClick={() => setMoreOpen((v) => !v)}
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor">
                  <path d="M12 6h.01M12 12h.01M12 18h.01" strokeWidth="2" strokeLinecap="round"/>
                </svg>
                <span>More</span>
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor">
                  <path d="M6 9l6 6 6-6" strokeWidth="1.5" />
                </svg>
              </button>
              {moreOpen && (
                <div className="absolute mt-2 w-56 rounded-xl border bg-white shadow-lg overflow-hidden">
                  {MORE_TABS.map((m) => (
                    <button
                      key={m.key}
                      onClick={() => {
                        setTab(m.key);
                        setMoreOpen(false);
                      }}
                      className={clsx(
                        "w-full text-left px-3 py-2 text-sm hover:bg-gray-50",
                        tab === m.key && "bg-gray-100"
                      )}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-3 px-2 py-1 rounded-full bg-white/60 ring-1 ring-gray-200">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-600 to-emerald-600 text-white grid place-items-center text-xs font-bold">
              {initialsFromEmail(claims?.email)}
            </div>
            <div className="text-sm text-gray-700">
              {claims?.email} · <span className="font-medium">{claims?.role}</span>
            </div>
            <button
              className="text-xs px-3 py-1 rounded-full border hover:bg-gray-50"
              onClick={onSignOut}
            >
              Sign out
            </button>
          </div>
          <button
            className="sm:hidden inline-flex items-center justify-center w-9 h-9 rounded-md hover:bg-gray-100"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor">
              <path d="M3 6h18M3 12h18M3 18h18" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="sm:hidden border-t bg-white">
          <div className="px-3 py-2 grid gap-1">
            {[...PRIMARY_TABS.map((i) => ({ key: i.key, label: i.label })), ...MORE_TABS].map(
              (item) => (
                <button
                  key={item.key}
                  className={clsx(
                    "w-full text-left px-3 py-2 rounded-md text-sm",
                    tab === item.key ? "bg-blue-600 text-white" : "hover:bg-gray-100"
                  )}
                  onClick={() => {
                    setTab(item.key);
                  }}
                >
                  {item.label}
                </button>
              )
            )}
            <div className="border-t my-2" />
            <div className="flex items-center justify-between px-2 py-2">
              <div className="text-sm text-gray-700">
                {claims?.email} · <span className="font-medium">{claims?.role}</span>
              </div>
              <button
                className="text-xs px-3 py-1 rounded-full border hover:bg-gray-50"
                onClick={onSignOut}
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================
   App shell with simple detail views
   ========================= */
export default function App() {
  const [authed, setAuthed] = useState<boolean>(() => !!localStorage.getItem("token"));
  const claims = useMemo<Claims | null>(() => (authed ? getClaims() : null), [authed]);

  const [tab, setTab] = useState<Tab>("dashboard");
  const [estDetailId, setEstDetailId] = useState<string | null>(null);
  const [woDetailId, setWoDetailId] = useState<string | null>(null);

  function signOut() {
    localStorage.removeItem("token");
    setAuthed(false);
  }

  function openEstimate(id: string) {
    setEstDetailId(id);
    setTab("estimate_detail");
  }
  function openWorkOrder(id: string) {
    setWoDetailId(id);
    setTab("workorder_detail");
  }

  if (!authed) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-5xl mx-auto py-10">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold">Garage SaaS</h1>
            <p className="text-gray-600">Multi-tenant workshop management</p>
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            <LoginView onAuthed={() => setAuthed(true)} />
            <RegisterView onAuthed={() => setAuthed(true)} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <NavBar tab={tab} setTab={setTab} claims={claims} onSignOut={signOut} />

      <div className="max-w-7xl mx-auto px-4 py-6">
        {tab === "dashboard" && (
          <div className="grid md:grid-cols-2 gap-6">
            <DayAppointmentsPanel />
            <TechsBaysPanel />
          </div>
        )}
        {tab === "customers" && <CustomersPanel />}
        {tab === "vehicles" && <VehiclesPanel />}
        {tab === "techs_bays" && <TechsBaysPanel />}
        {tab === "appointments" && <DayAppointmentsPanel />}
        {tab === "parts" && <PartsPanel />}
        {tab === "suppliers" && <SuppliersPanel />}
        {tab === "purchasing" && <PurchaseOrdersPanel />}

        {/* Lists that open detail */}
        {tab === "estimates" && <EstimatesPanel onOpen={openEstimate} />}
        {tab === "workorders" && <WorkOrdersPanel onOpen={openWorkOrder} />}

        {/* NEW: detail screens */}
        {tab === "estimate_detail" && estDetailId && (
          <EstimateDetail
            id={estDetailId}
            claims={claims}
            onBack={() => setTab("estimates")}
            onOpenWorkOrder={(id) => {
              openWorkOrder(id);
            }}
          />
        )}
        {tab === "workorder_detail" && woDetailId && (
          <WorkOrderDetail
            id={woDetailId}
            claims={claims}
            onBack={() => setTab("workorders")}
          />
        )}

        {tab === "invoices" && <InvoicesPanel />}
      </div>
    </div>
  );
}
