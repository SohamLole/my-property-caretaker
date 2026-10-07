import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ShieldCheck, LogOut, Inbox, Mail, Phone, MapPin, Home, Clock } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

function Topbar({ onLogout, onOperations }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ivory/85 backdrop-blur-xl">
      <div className="container-lux flex items-center justify-between py-4">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-forest text-white"><ShieldCheck className="h-4 w-4" /></span>
          <div className="leading-none">
            <p className="font-serif text-base font-semibold text-ink">Admin Console</p>
            <p className="font-sans text-[10px] uppercase tracking-[0.2em] text-gold">My Property Caretaker</p>
          </div>
        </div>
        <div className="flex items-center gap-2"><button onClick={onOperations} className="rounded-full border border-line px-4 py-2 font-sans text-xs font-medium text-ink hover:border-forest">Operations &amp; Reports</button><button onClick={onLogout} data-testid="admin-logout" className="flex items-center gap-2 rounded-full border border-line px-4 py-2 font-sans text-xs font-medium text-ink transition-colors hover:border-forest hover:text-forest">
          <LogOut className="h-4 w-4" /> Sign out
        </button></div>
      </div>
    </header>
  );
}

const STATUS_OPTIONS = ["new", "contacted", "closed"];

export default function AdminDashboard() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [leads, setLeads] = useState([]);
  const [stats, setStats] = useState({ total: 0, new: 0, contacted: 0 });
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState(null);

  const load = useCallback(async () => {
    try {
      const [l, s] = await Promise.all([api.get("/leads"), api.get("/leads/stats")]);
      setLeads(l.data);
      setStats(s.data);
      if (l.data.length && !active) setActive(l.data[0]);
    } catch {
      toast.error("Failed to load leads");
    } finally {
      setLoading(false);
    }
  }, [active]);

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleLogout = () => { logout(); navigate("/"); };

  const updateStatus = async (lead, status) => {
    try {
      await api.patch(`/leads/${lead.id}?status=${status}`);
      toast.success(`Marked as ${status}`);
      load();
      setActive({ ...lead, status });
    } catch {
      toast.error("Update failed");
    }
  };

  const fmtDate = (iso) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  const statusColor = (s) => s === "new" ? "bg-gold/15 text-gold" : s === "contacted" ? "bg-forest/10 text-forest" : "bg-stone/10 text-stone";

  return (
    <div data-testid="admin-dashboard" className="min-h-screen bg-ivory">
      <Topbar onLogout={handleLogout} onOperations={() => navigate("/admin/operations")} />

      <main className="container-lux py-12">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <p className="eyebrow">Assessment Requests</p>
          <h1 className="mt-3 font-serif text-4xl font-semibold text-ink md:text-5xl">Property Leads</h1>
        </motion.div>

        {/* stats */}
        <div className="mt-8 grid grid-cols-3 gap-4">
          {[
            { k: "Total", v: stats.total, icon: Inbox },
            { k: "New", v: stats.new, icon: Clock },
            { k: "Contacted", v: stats.contacted, icon: Mail },
          ].map((x) => (
            <div key={x.k} className="rounded-[20px] border border-line bg-white p-6">
              <x.icon className="h-5 w-5 text-forest" />
              <p className="mt-3 font-serif text-4xl font-semibold text-ink" data-testid={`stat-${x.k.toLowerCase()}`}>{x.v}</p>
              <p className="font-sans text-xs uppercase tracking-wider text-stone">{x.k}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          {/* list */}
          <div className="overflow-hidden rounded-[24px] border border-line bg-white">
            <div className="border-b border-line px-6 py-4"><p className="font-serif text-lg font-semibold text-ink">All Requests</p></div>
            {loading ? (
              <div className="p-12 text-center font-sans text-sm text-stone">Loading…</div>
            ) : leads.length === 0 ? (
              <div className="p-12 text-center font-sans text-sm text-stone" data-testid="admin-empty">No requests yet.</div>
            ) : (
              <div className="max-h-[560px] divide-y divide-line overflow-auto">
                {leads.map((l) => (
                  <button
                    key={l.id}
                    onClick={() => setActive(l)}
                    data-testid={`lead-row-${l.id}`}
                    className={`flex w-full items-center justify-between gap-4 px-6 py-4 text-left transition-colors hover:bg-parchment/50 ${active?.id === l.id ? "bg-parchment/60" : ""}`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-sans text-sm font-semibold text-ink">{l.name}</p>
                      <p className="truncate font-sans text-xs text-stone">{l.property_location} · {l.property_type || "—"}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${statusColor(l.status)}`}>{l.status}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* detail */}
          <div className="rounded-[24px] border border-line bg-white p-7">
            {active ? (
              <div data-testid="lead-detail">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="eyebrow">Request</p>
                    <h3 className="mt-2 font-serif text-2xl font-semibold text-ink">{active.name}</h3>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-wider ${statusColor(active.status)}`}>{active.status}</span>
                </div>

                <div className="mt-6 space-y-3">
                  <div className="flex items-center gap-3 text-sm text-ink/80"><Mail className="h-4 w-4 text-forest" /> {active.email}</div>
                  <div className="flex items-center gap-3 text-sm text-ink/80"><Phone className="h-4 w-4 text-forest" /> {active.phone}</div>
                  <div className="flex items-center gap-3 text-sm text-ink/80"><MapPin className="h-4 w-4 text-forest" /> {active.property_location}</div>
                  <div className="flex items-center gap-3 text-sm text-ink/80"><Home className="h-4 w-4 text-forest" /> {active.property_type || "Not specified"}</div>
                  <div className="flex items-center gap-3 text-sm text-stone"><Clock className="h-4 w-4 text-forest" /> {fmtDate(active.created_at)}</div>
                </div>

                {active.message && (
                  <div className="mt-5 rounded-xl bg-parchment/60 p-4">
                    <p className="font-sans text-sm leading-relaxed text-ink/80">{active.message}</p>
                  </div>
                )}

                <div className="mt-7">
                  <p className="mb-2 font-sans text-xs font-medium uppercase tracking-[0.12em] text-ink/70">Update Status</p>
                  <div className="flex gap-2">
                    {STATUS_OPTIONS.map((s) => (
                      <button
                        key={s}
                        onClick={() => updateStatus(active, s)}
                        data-testid={`set-status-${s}`}
                        className={`rounded-full px-4 py-2 font-sans text-xs font-medium capitalize transition-colors ${active.status === s ? "bg-forest text-white" : "border border-line text-ink hover:border-forest"}`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid h-full place-items-center py-16 text-center font-sans text-sm text-stone">
                Select a request to view details
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
