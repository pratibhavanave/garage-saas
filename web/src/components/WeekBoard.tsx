// web/src/components/WeekBoard.tsx
import { useEffect, useMemo, useState } from "react";
import { api } from "../lib/api"; // <-- fixed path

type Customer = { id: string; firstName: string; lastName?: string };
type Vehicle = { id: string; customerId: string; make?: string; model?: string; plate?: string };
type Technician = { id: string; name: string };
type Bay = { id: string; name: string };
type Appt = {
  id: string;
  tenantId: string;
  customerId: string;
  vehicleId: string;
  technicianId?: string | null;
  bayId?: string | null;
  startsAt: string;
  endsAt?: string | null;
  type: string;
  status: string;
  notes?: string | null;
  customer?: Customer;
  vehicle?: Vehicle;
  technician?: Technician | null;
  bay?: Bay | null;
};

function fmtDay(d: Date) {
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}
function yyyyMmDd(d: Date) {
  return d.toISOString().slice(0, 10);
}
function startOfWeek(date: Date) {
  const d = new Date(date);
  const day = (d.getDay() + 6) % 7; // Monday=0
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - day);
  return d;
}
function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
function getErrMsg(e: any): string {
  const raw = e?.response?.data?.error ?? e?.message ?? e;
  if (typeof raw === "string") return raw;
  try { return JSON.stringify(raw); } catch { return String(raw); }
}

export default function WeekBoard({ canModify = true }: { canModify?: boolean }) {
  const [lanesBy, setLanesBy] = useState<"bay" | "tech">("bay");
  const [anchor, setAnchor] = useState<Date>(() => startOfWeek(new Date()));
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(anchor, i)), [anchor]);

  const [appts, setAppts] = useState<Appt[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [techs, setTechs] = useState<Technician[]>([]);
  const [bays, setBays] = useState<Bay[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const range = () => {
    const from = new Date(anchor);
    const to = addDays(anchor, 7);
    return { from: from.toISOString(), to: to.toISOString() };
  };

  const load = async () => {
    setLoading(true); setErr(null);
    try {
      const { from, to } = range();
      const [a, c, v, t, b] = await Promise.all([
        api.get("/api/appointments", { params: { from, to } }),
        api.get("/api/customers"),
        api.get("/api/vehicles"),
        api.get("/api/techs"),
        api.get("/api/bays"),
      ]);
      setAppts(a.data);
      setCustomers(c.data);
      setVehicles(v.data);
      setTechs(t.data);
      setBays(b.data);
    } catch (e: any) {
      setErr(getErrMsg(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [anchor]);

  // Build lanes list (+ Unassigned)
  const lanes = useMemo(() => {
    if (lanesBy === "bay") return [{ id: "", name: "Unassigned" }, ...bays];
    return [{ id: "", name: "Unassigned" }, ...techs.map(t => ({ id: t.id, name: t.name }))];
  }, [lanesBy, bays, techs]);

  // Group by lane + day (YYYY-MM-DD)
  const grouped = useMemo(() => {
    const map: Record<string, Record<string, Appt[]>> = {};
    for (const lane of lanes) map[lane.id] = {};
    for (const laneId in map) for (const d of days) map[laneId][yyyyMmDd(d)] = [];

    for (const a of appts) {
      const laneId = lanesBy === "bay" ? (a.bayId ?? "") : (a.technicianId ?? "");
      const dayKey = yyyyMmDd(new Date(a.startsAt));
      if (!map[laneId]) map[laneId] = {};
      if (!map[laneId][dayKey]) map[laneId][dayKey] = [];
      map[laneId][dayKey].push(a);
    }
    // sort within cell by time
    for (const laneId in map) for (const key in map[laneId]) {
      map[laneId][key].sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt));
    }
    return map;
  }, [appts, lanes, days, lanesBy]);

  function onDragStart(e: React.DragEvent, a: Appt) {
    if (!canModify) return;
    const durationMin = Math.max(
      5,
      Math.round((+new Date(a.endsAt ?? a.startsAt) - +new Date(a.startsAt)) / 60000) || 60
    );
    e.dataTransfer.setData("application/json", JSON.stringify({
      id: a.id,
      startsAt: a.startsAt,
      durationMin,
      bayId: a.bayId ?? null,
      technicianId: a.technicianId ?? null,
    }));
    e.dataTransfer.effectAllowed = "move";
  }

  async function onDropCell(e: React.DragEvent, laneId: string, day: Date) {
    e.preventDefault();
    if (!canModify) return;
    const payload = e.dataTransfer.getData("application/json");
    if (!payload) return;

    try {
      const { id, startsAt, durationMin } = JSON.parse(payload) as { id: string; startsAt: string; durationMin: number };
      const oldStart = new Date(startsAt);
      // preserve time-of-day, replace date with target day
      const newStartLocal = new Date(day);
      newStartLocal.setHours(oldStart.getHours(), oldStart.getMinutes(), 0, 0);
      const startsISO = newStartLocal.toISOString();
      const endsISO = new Date(newStartLocal.getTime() + durationMin * 60_000).toISOString();

      const patch: any = { startsAt: startsISO, endsAt: endsISO };
      if (lanesBy === "bay") patch.bayId = laneId || null;
      else patch.technicianId = laneId || null;

      await api.patch(`/api/appointments/${id}`, patch);
      await load();
    } catch (e: any) {
      setErr(getErrMsg(e));
    }
  }

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <button className="px-2 py-1 border rounded" onClick={() => setAnchor(addDays(anchor, -7))}>← Prev</button>
          <div className="font-medium">{fmtDay(days[0])} — {fmtDay(days[6])}</div>
          <button className="px-2 py-1 border rounded" onClick={() => setAnchor(addDays(anchor, 7))}>Next →</button>
          <button className="px-2 py-1 border rounded" onClick={() => setAnchor(startOfWeek(new Date()))}>Today</button>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-600">Lanes by</span>
          <button
            className={`px-2 py-1 border rounded ${lanesBy === "bay" ? "bg-black text-white" : ""}`}
            onClick={() => setLanesBy("bay")}
          >
            Bays
          </button>
          <button
            className={`px-2 py-1 border rounded ${lanesBy === "tech" ? "bg-black text-white" : ""}`}
            onClick={() => setLanesBy("tech")}
          >
            Techs
          </button>
          <button className="px-2 py-1 border rounded" onClick={load} disabled={loading}>Refresh</button>
        </div>
      </div>

      {err && <div className="mb-3 p-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded">{err}</div>}

      <div className="overflow-auto border rounded">
        {/* header row */}
        <div className="grid" style={{ gridTemplateColumns: `220px repeat(7, minmax(200px, 1fr))` }}>
          <div className="p-2 bg-gray-100 border-b border-r font-medium">Lane</div>
          {days.map((d) => (
            <div key={d.toISOString()} className="p-2 bg-gray-100 border-b border-r font-medium text-center">
              {fmtDay(d)}
            </div>
          ))}
        </div>

        {/* body rows */}
        {lanes.map((lane) => (
          <div key={lane.id || "unassigned"} className="grid" style={{ gridTemplateColumns: `220px repeat(7, minmax(200px, 1fr))` }}>
            <div className="p-2 border-r bg-gray-50 text-sm">{lane.name}</div>
            {days.map((d) => {
              const cell = grouped[lane.id]?.[yyyyMmDd(d)] ?? [];
              return (
                <div
                  key={lane.id + yyyyMmDd(d)}
                  className={`p-2 border-r border-t min-h-[84px] ${canModify ? "bg-white" : "bg-gray-50"}`}
                  onDragOver={(e) => canModify && e.preventDefault()}
                  onDrop={(e) => onDropCell(e, lane.id, d)}
                >
                  <div className="flex flex-col gap-2">
                    {cell.map((a) => (
                      <div
                        key={a.id}
                        draggable={canModify}
                        onDragStart={(e) => onDragStart(e, a)}
                        className={`p-2 rounded border shadow-sm ${canModify ? "cursor-move bg-white" : "bg-gray-100 cursor-not-allowed"}`}
                        title={`${new Date(a.startsAt).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})} ${a.endsAt ? "→ " + new Date(a.endsAt).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) : ""}`}
                      >
                        <div className="text-xs text-gray-500">
                          {new Date(a.startsAt).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}
                          {a.endsAt ? `–${new Date(a.endsAt).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}` : ""}
                        </div>
                        <div className="text-sm font-medium">{a.type}</div>
                        <div className="text-xs text-gray-600">
                          {a.customer?.firstName} {a.customer?.lastName || ""} · {a.vehicle?.make || ""} {a.vehicle?.model || ""}
                        </div>
                        <div className="text-[11px] text-gray-400">{a.status}</div>
                      </div>
                    ))}
                    {cell.length === 0 && <div className="text-[11px] text-gray-400">{canModify ? "Drop here" : "No items"}</div>}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
