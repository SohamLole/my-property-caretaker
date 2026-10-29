import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight, CheckCircle2, Clock3, Inbox, LayoutDashboard, LogOut, Mail,
  MapPin, MessageCircle, Phone, RefreshCw, Search, Send, ShieldCheck, Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import api, { formatApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const STATUS_OPTIONS = ["new", "contacted", "closed"];
const NAV = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/bookings", label: "Consultations", icon: Inbox },
  { to: "/admin/operations", label: "Operations", icon: ShieldCheck },
];
const TEMPLATES = [
  {
    label: "Acknowledge request",
    subject: "We received your consultation request",
    body: (name) => "Hello " + name + ",\n\nThank you for reaching out to My Property Caretaker. We have your request and our team is reviewing the details. We will be in touch to discuss the next step.\n\nMy Property Caretaker Team",
  },
  {
    label: "Arrange a conversation",
    subject: "Let's arrange your consultation",
    body: (name) => "Hello " + name + ",\n\nThank you for sharing your requirements. We would be glad to speak with you about the property and the support you need. Please reply with a convenient day and time for a conversation.\n\nMy Property Caretaker Team",
  },
  {
    label: "Share an update",
    subject: "An update from My Property Caretaker",
    body: (name) => "Hello " + name + ",\n\nI am writing with an update on your request:\n\n[Add your update here]\n\nPlease reply if you have any questions.\n\nMy Property Caretaker Team",
  },
];

function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function statusClass(status) {
  if (status === "new") return "border-gold/35 bg-gold/15 text-[#8d6d1f]";
  if (status === "contacted") return "border-forest/20 bg-forest/10 text-forest";
  return "border-line bg-parchment text-stone";
}

function Metric({ icon: Icon, label, value, delay, reducedMotion }) {
  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay }}
      className="group rounded-[22px] border border-line bg-white p-5 shadow-[0_15px_35px_-30px_rgba(20,55,38,0.45)] transition-shadow hover:shadow-[0_22px_45px_-28px_rgba(20,55,38,0.38)] sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-forest/10 text-forest transition-colors group-hover:bg-forest group-hover:text-white"><Icon className="h-5 w-5" /></span>
        <span className="font-sans text-[10px] font-semibold uppercase tracking-[0.18em] text-gold">Current</span>
      </div>
      <p className="mt-5 font-serif text-4xl font-semibold leading-none text-ink" data-testid={"stat-" + label.toLowerCase()}>{value}</p>
      <p className="mt-2 font-sans text-xs font-semibold uppercase tracking-[0.14em] text-stone">{label}</p>
    </motion.div>
  );
}

function LeadRow({ lead, active, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(lead.id)}
      data-testid={"lead-row-" + lead.id}
      aria-pressed={active}
      className={"group flex w-full items-start gap-4 border-b border-line/70 px-5 py-4 text-left transition-colors last:border-b-0 hover:bg-parchment/65 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-forest sm:px-6 " + (active ? "bg-parchment/75" : "")}
    >
      <span className={"grid h-10 w-10 shrink-0 place-items-center rounded-full font-serif text-lg font-semibold " + (active ? "bg-forest text-white" : "bg-forest/10 text-forest")}>{lead.name?.charAt(0)?.toUpperCase() || "?"}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-sans text-sm font-semibold text-ink">{lead.name}</span>
        <span className="mt-1 block truncate font-sans text-xs text-stone">{lead.property_location} / {lead.property_type || "Unspecified asset"}</span>
        {lead.services_requested?.length > 0 && <span className="mt-1 block truncate font-sans text-[11px] text-forest">{lead.services_requested.join(" · ")}</span>}
        <span className="mt-2 block font-sans text-[11px] text-stone/75">{formatDate(lead.created_at)}</span>
      </span>
      <span className={"shrink-0 rounded-full border px-2.5 py-1 font-sans text-[10px] font-semibold capitalize " + statusClass(lead.status)}>{lead.status}</span>
    </button>
  );
}

function EmptyRequests({ searching = false }) {
  return (
    <div data-testid="admin-empty" className="flex min-h-[300px] flex-col items-center justify-center px-8 py-12 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-forest/10 text-forest"><Inbox className="h-6 w-6" /></span>
      <p className="mt-5 font-serif text-2xl font-semibold text-ink">{searching ? "No matching requests" : "Your first consultation will appear here"}</p>
      <p className="mt-2 max-w-sm font-sans text-sm leading-6 text-stone">{searching ? "Try a different name, location or status." : "Requests from the My Property Caretaker consultation form are kept together in this workspace."}</p>
    </div>
  );
}

export default function AdminDashboard({ view = "overview" }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const [leads, setLeads] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const activeIdRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  const [subject, setSubject] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);

  const loadLeads = useCallback(async () => {
    try {
      const { data } = await api.get("/leads");
      setLeads(data);
      setLoadError("");
    } catch (error) {
      const message = error.response?.status === 401
        ? "Your admin session has expired. Please sign out and sign in again."
        : "Consultation requests could not be loaded. Check the connection and refresh.";
      setLoadError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMessages = useCallback(async (leadId) => {
    setMessagesLoading(true);
    try {
      const { data } = await api.get("/leads/" + leadId + "/messages");
      if (activeIdRef.current !== leadId) return;
      setMessages(data);
      setHistoryError(false);
    } catch {
      if (activeIdRef.current !== leadId) return;
      setMessages([]);
      setHistoryError(true);
    } finally {
      if (activeIdRef.current === leadId) setMessagesLoading(false);
    }
  }, []);

  useEffect(() => { loadLeads(); }, [loadLeads]);
  useEffect(() => {
    const refreshWhenVisible = () => { if (document.visibilityState === "visible") loadLeads(); };
    window.addEventListener("focus", refreshWhenVisible);
    const timer = window.setInterval(refreshWhenVisible, 30000);
    return () => { window.removeEventListener("focus", refreshWhenVisible); window.clearInterval(timer); };
  }, [loadLeads]);
  useEffect(() => {
    if (!leads.length) { setActiveId(null); return; }
    if (!activeId || !leads.some((lead) => lead.id === activeId)) setActiveId(leads[0].id);
  }, [leads, activeId]);
  useEffect(() => {
    activeIdRef.current = activeId;
    setSubject("");
    setDraft("");
    setMessages([]);
    if (activeId) loadMessages(activeId);
  }, [activeId, loadMessages]);

  const active = leads.find((lead) => lead.id === activeId) || null;
  const counts = useMemo(() => ({
    total: leads.length,
    new: leads.filter((lead) => lead.status === "new").length,
    contacted: leads.filter((lead) => lead.status === "contacted").length,
    closed: leads.filter((lead) => lead.status === "closed").length,
  }), [leads]);
  const filtered = useMemo(() => leads.filter((lead) => {
    if (filter !== "all" && lead.status !== filter) return false;
    const query = search.trim().toLowerCase();
    return !query || [lead.name, lead.email, lead.property_location, lead.property_type, ...(lead.services_requested || []), ...(lead.priorities || [])].some((value) => value?.toLowerCase().includes(query));
  }), [leads, filter, search]);

  const updateStatus = async (status) => {
    if (!active || statusBusy || active.status === status) return;
    setStatusBusy(true);
    try {
      await api.patch("/leads/" + active.id, null, { params: { status } });
      await loadLeads();
      toast.success("Request marked " + status + ".");
    } catch (error) {
      toast.error("Status could not be updated.", { description: formatApiError(error.response?.data?.detail) });
    } finally {
      setStatusBusy(false);
    }
  };

  const sendEmail = async (event) => {
    event.preventDefault();
    if (!active || sending) return;
    const cleanSubject = subject.trim();
    const cleanDraft = draft.trim();
    if (!cleanSubject || !cleanDraft) {
      toast.error("Add a subject and message before sending.");
      return;
    }
    setSending(true);
    try {
      await api.post("/leads/" + active.id + "/messages", { subject: cleanSubject, body: cleanDraft });
      toast.success("Email sent to " + active.name + ".");
      if (activeIdRef.current === active.id) {
        setSubject("");
        setDraft("");
      }
      await loadLeads();
      if (activeIdRef.current === active.id) await loadMessages(active.id);
    } catch (error) {
      toast.error("Email was not sent.", { description: formatApiError(error.response?.data?.detail) });
      if (activeIdRef.current === active.id) await loadMessages(active.id);
    } finally {
      setSending(false);
    }
  };

  const openWhatsApp = () => {
    if (!active || !draft.trim()) {
      toast.error("Write a message before opening WhatsApp.");
      return;
    }
    const phone = active.phone.replace(/\D/g, "");
    if (phone.length < 10) {
      toast.error("This contact needs a valid WhatsApp number with country code.");
      return;
    }
    window.open("https://wa.me/" + phone + "?text=" + encodeURIComponent(draft.trim()), "_blank", "noopener,noreferrer");
  };

  const handleLogout = async () => {
    await logout();
    navigate("/", { replace: true });
  };

  const titles = {
    overview: ["Your property desk.", "Every request, one clear next step."],
    consultations: ["Consultation requests.", "The people behind every enquiry."],
    operations: ["Work in motion.", "A clear view of every follow-up."],
  };
  const [title, subtitle] = titles[view] || titles.overview;

  return (
    <div data-testid="admin-dashboard" className="min-h-screen bg-ivory">
      <header className="sticky top-0 z-40 border-b border-line bg-ivory/95 backdrop-blur-xl">
        <div className="container-lux flex min-h-20 flex-wrap items-center justify-between gap-4 py-3">
          <Link to="/admin" className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-forest text-white shadow-[0_8px_20px_-8px_rgba(20,55,38,0.7)]"><ShieldCheck className="h-5 w-5" /></span>
            <span><span className="block font-serif text-lg font-semibold leading-tight text-ink">My Property Caretaker</span><span className="block font-sans text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">Private admin workspace</span></span>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <nav aria-label="Admin sections" className="flex flex-wrap items-center gap-1 rounded-full border border-line bg-white p-1">
              {NAV.map((item) => <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => "inline-flex items-center gap-2 rounded-full px-3 py-2 font-sans text-xs font-medium transition-colors sm:px-4 " + (isActive ? "bg-forest text-white" : "text-stone hover:bg-parchment hover:text-forest")}><item.icon className="h-4 w-4" /><span className="hidden sm:inline">{item.label}</span></NavLink>)}
            </nav>
            <button type="button" onClick={handleLogout} data-testid="admin-logout" className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-2.5 font-sans text-xs font-medium text-stone transition-colors hover:border-forest hover:text-forest sm:px-4"><LogOut className="h-4 w-4" /><span className="hidden sm:inline">Sign out</span></button>
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden bg-dark-forest text-white">
          <div className="pointer-events-none absolute -right-28 -top-36 h-[430px] w-[430px] rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -right-12 -top-20 h-[310px] w-[310px] rounded-full border border-gold/25" />
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_78%_20%,rgba(175,146,71,0.16),transparent_36%)]" />
          <div className="container-lux relative py-12 pb-20 md:py-16 md:pb-24">
            <motion.div initial={reducedMotion ? false : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }} className="max-w-3xl">
              <p className="flex items-center gap-2 font-sans text-[11px] font-semibold uppercase tracking-[0.22em] text-gold"><Sparkles className="h-4 w-4" /> My Property Caretaker / Admin</p>
              <h1 className="mt-5 font-serif text-4xl font-semibold leading-tight sm:text-5xl">{title}</h1>
              <p className="mt-3 font-sans text-base text-white/70">{subtitle}</p>
              <p className="mt-6 font-sans text-xs text-white/55">Welcome, {user?.name || "team member"}. Your consultation and property work stays in this workspace.</p>
            </motion.div>
          </div>
        </section>

        <div className="container-lux relative -mt-9 pb-20">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Metric icon={Inbox} label="Total" value={counts.total} delay={0.05} reducedMotion={reducedMotion} />
            <Metric icon={Clock3} label="New" value={counts.new} delay={0.1} reducedMotion={reducedMotion} />
            <Metric icon={MessageCircle} label="Contacted" value={counts.contacted} delay={0.15} reducedMotion={reducedMotion} />
            <Metric icon={CheckCircle2} label="Closed" value={counts.closed} delay={0.2} reducedMotion={reducedMotion} />
          </div>

          <div className="mt-10 flex flex-wrap items-end justify-between gap-4">
            <div><p className="eyebrow">{view === "operations" ? "Follow-up pipeline" : "Client conversations"}</p><h2 className="mt-2 font-serif text-3xl font-semibold text-ink">{view === "operations" ? "Move each request forward." : "People who reached out."}</h2></div>
            <button type="button" onClick={loadLeads} className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2.5 font-sans text-xs font-medium text-forest transition-colors hover:border-forest"><RefreshCw className="h-4 w-4" /> Refresh</button>
          </div>

          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.12fr)_minmax(360px,0.88fr)]">
            <section className="overflow-hidden rounded-[26px] border border-line bg-white shadow-[0_16px_45px_-38px_rgba(20,55,38,0.3)]">
              <div className="border-b border-line p-5 sm:p-6">
                <div className="relative"><Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone" /><input aria-label="Search consultation requests" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email or location" className="w-full rounded-xl border border-line bg-parchment/45 py-3 pl-11 pr-4 font-sans text-sm text-ink outline-none focus:border-forest" /></div>
                <div className="mt-4 flex flex-wrap gap-2" aria-label="Filter by request status">
                  {["all", ...STATUS_OPTIONS].map((status) => <button key={status} type="button" onClick={() => setFilter(status)} aria-pressed={filter === status} className={"rounded-full border px-3 py-1.5 font-sans text-xs font-medium capitalize transition-colors " + (filter === status ? "border-forest bg-forest text-white" : "border-line text-stone hover:border-forest hover:text-forest")}>{status === "all" ? "All requests" : status}</button>)}
                </div>
              </div>

              {loading ? <div className="p-14 text-center font-sans text-sm text-stone">Loading requests...</div>
                : loadError ? <div className="p-12 text-center font-sans text-sm text-stone">{loadError}</div>
                : filtered.length === 0 ? <EmptyRequests searching={Boolean(search || filter !== "all")} />
                : view === "operations" ? (
                  <div className="grid gap-3 bg-parchment/30 p-4 sm:grid-cols-3 sm:p-5">
                    {STATUS_OPTIONS.map((status) => {
                      const group = filtered.filter((lead) => lead.status === status);
                      return <div key={status} className="min-h-56 rounded-2xl border border-line bg-white p-3">
                        <div className="flex items-center justify-between gap-2 px-1 py-2"><p className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-forest">{status}</p><span className="font-sans text-xs text-stone">{group.length}</span></div>
                        <div className="space-y-2">{group.length ? group.map((lead) => <motion.button whileHover={reducedMotion ? undefined : { y: -2 }} key={lead.id} type="button" onClick={() => setActiveId(lead.id)} className={"w-full rounded-xl border p-3 text-left transition-colors " + (activeId === lead.id ? "border-forest bg-forest/5" : "border-line bg-ivory hover:border-forest/50")}><span className="block truncate font-sans text-sm font-semibold text-ink">{lead.name}</span><span className="mt-1 block truncate font-sans text-xs text-stone">{lead.property_location}</span><span className="mt-3 block font-sans text-[10px] text-stone/75">{formatDate(lead.created_at)}</span></motion.button>) : <p className="px-1 py-4 font-sans text-xs leading-5 text-stone">No requests here yet.</p>}</div>
                      </div>;
                    })}
                  </div>
                ) : <div className="max-h-[720px] overflow-y-auto">{filtered.map((lead) => <LeadRow key={lead.id} lead={lead} active={activeId === lead.id} onSelect={setActiveId} />)}</div>}
            </section>

            <section id="lead-detail" className="min-w-0 overflow-hidden rounded-[26px] border border-line bg-white shadow-[0_16px_45px_-38px_rgba(20,55,38,0.3)]">
              <AnimatePresence mode="wait" initial={false}>
                {active ? (
                  <motion.div key={active.id} data-testid="lead-detail" initial={reducedMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={reducedMotion ? undefined : { opacity: 0, y: -10 }} transition={{ duration: 0.22 }}>
                    <div className="bg-forest px-6 py-6 text-white sm:px-7">
                      <div className="flex items-start justify-between gap-3"><div><p className="font-sans text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">Selected request</p><h3 className="mt-2 font-serif text-3xl font-semibold">{active.name}</h3></div><span className="rounded-full border border-white/25 px-3 py-1 font-sans text-[11px] font-medium capitalize text-white">{active.status}</span></div>
                      <p className="mt-3 font-sans text-xs text-white/65">Received {formatDate(active.created_at)}</p>
                    </div>
                    <div className="space-y-6 p-6 sm:p-7">
                      <div className="grid gap-3 font-sans text-sm text-ink/80">
                        <a href={"mailto:" + active.email} className="flex min-w-0 items-center gap-3 hover:text-forest"><Mail className="h-4 w-4 shrink-0 text-forest" /><span className="truncate">{active.email}</span></a>
                        <a href={"tel:" + active.phone} className="flex items-center gap-3 hover:text-forest"><Phone className="h-4 w-4 shrink-0 text-forest" />{active.phone}</a>
                        <p className="flex items-center gap-3"><MapPin className="h-4 w-4 shrink-0 text-forest" />{active.property_location} / {active.property_type || "Unspecified asset"}</p>
                      </div>
                      <div className="rounded-2xl bg-parchment p-4 sm:p-5">
                        <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.18em] text-gold">Consultation brief</p>
                        {active.services_requested?.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{active.services_requested.map((service) => <span key={service} className="rounded-full border border-forest/20 bg-white px-3 py-1.5 font-sans text-xs font-medium text-forest">{service}</span>)}</div>}
                        <dl className="mt-4 grid gap-3 font-sans text-xs sm:grid-cols-2">
                          {[ ["Stage", active.current_stage], ["Timing", active.preferred_timing], ["Contact preference", active.preferred_contact] ].filter(([, value]) => value).map(([label, value]) => <div key={label}><dt className="text-stone">{label}</dt><dd className="mt-1 font-semibold text-ink">{value}</dd></div>)}
                          {active.priorities?.length > 0 && <div className="sm:col-span-2"><dt className="text-stone">Priorities</dt><dd className="mt-1 font-semibold leading-5 text-ink">{active.priorities.join(" · ")}</dd></div>}
                        </dl>
                        {active.message && <div className="mt-4 border-t border-line pt-4"><p className="font-sans text-[10px] font-semibold uppercase tracking-[0.14em] text-stone">{active.message.startsWith("Services requested:") ? "Original submission" : "Additional details"}</p><p className="mt-2 whitespace-pre-wrap break-words font-sans text-sm leading-6 text-ink/80">{active.message}</p></div>}
                        {!active.services_requested?.length && !active.message && <p className="mt-3 font-sans text-xs text-stone">No further details were supplied.</p>}
                      </div>
                      <div>
                        <p className="mb-3 font-sans text-xs font-semibold uppercase tracking-[0.14em] text-stone">Request status</p>
                        <div className="flex flex-wrap gap-2">{STATUS_OPTIONS.map((status) => <button key={status} type="button" disabled={statusBusy} onClick={() => updateStatus(status)} data-testid={"set-status-" + status} className={"rounded-full border px-3 py-2 font-sans text-xs font-medium capitalize transition-colors disabled:opacity-50 " + (active.status === status ? "border-forest bg-forest text-white" : "border-line text-ink hover:border-forest")}>{status}</button>)}</div>
                      </div>
                      <div className="border-t border-line pt-6">
                        <div className="flex items-center gap-2"><Send className="h-4 w-4 text-forest" /><h4 className="font-serif text-2xl font-semibold text-ink">Message this client</h4></div>
                        <p className="mt-2 font-sans text-xs leading-5 text-stone">Send an email directly, or open WhatsApp with your message ready to send.</p>
                        <div className="mt-4 flex flex-wrap gap-2">{TEMPLATES.map((template) => <button key={template.label} type="button" onClick={() => { setSubject(template.subject); setDraft(template.body(active.name.split(" ")[0])); }} className="rounded-full border border-line px-3 py-1.5 font-sans text-[11px] text-forest transition-colors hover:border-forest hover:bg-forest/5">{template.label}</button>)}</div>
                        <form onSubmit={sendEmail} className="mt-4 space-y-3">
                          <label className="block font-sans text-xs font-medium text-ink">Subject<input value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={200} placeholder="A clear subject for your email" className="mt-1.5 w-full rounded-xl border border-line px-4 py-3 font-sans text-sm font-normal outline-none focus:border-forest" /></label>
                          <label className="block font-sans text-xs font-medium text-ink">Message<textarea value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={4000} rows={6} placeholder="Write a personal message..." className="mt-1.5 w-full resize-y rounded-xl border border-line px-4 py-3 font-sans text-sm font-normal leading-6 outline-none focus:border-forest" /></label>
                          <div className="flex flex-wrap gap-2"><button type="submit" disabled={sending} data-testid="send-client-email" className="inline-flex items-center gap-2 rounded-full bg-forest px-4 py-2.5 font-sans text-xs font-semibold text-white transition-transform hover:-translate-y-0.5 disabled:opacity-50"><Mail className="h-4 w-4" />{sending ? "Sending..." : "Send email"}</button><button type="button" onClick={openWhatsApp} className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2.5 font-sans text-xs font-semibold text-forest transition-colors hover:border-forest"><MessageCircle className="h-4 w-4" />Open WhatsApp <ArrowRight className="h-3.5 w-3.5" /></button></div>
                        </form>
                      </div>
                      <div className="border-t border-line pt-5">
                        <p className="font-sans text-xs font-semibold uppercase tracking-[0.14em] text-stone">Email history</p>
                        {messagesLoading ? <p className="mt-3 font-sans text-xs text-stone">Loading messages...</p> : historyError ? <p className="mt-3 font-sans text-xs text-stone">Message history is unavailable right now.</p> : messages.length ? <div className="mt-3 space-y-2">{messages.slice(0, 5).map((message) => <div key={message.id} className="rounded-xl border border-line bg-ivory p-3"><div className="flex items-start justify-between gap-2"><p className="font-sans text-xs font-semibold text-ink">{message.subject}</p><span className={"font-sans text-[10px] font-semibold capitalize " + (message.delivery_status === "sent" ? "text-forest" : "text-destructive")}>{message.delivery_status}</span></div><p className="mt-1 font-sans text-[11px] text-stone">{formatDate(message.sent_at || message.created_at)}</p><p className="mt-2 line-clamp-3 whitespace-pre-wrap font-sans text-xs leading-5 text-stone">{message.body}</p></div>)}</div> : <p className="mt-3 font-sans text-xs text-stone">No emails sent from this workspace yet.</p>}
                      </div>
                    </div>
                  </motion.div>
                ) : <div className="flex min-h-[420px] flex-col items-center justify-center px-8 text-center"><MessageCircle className="h-9 w-9 text-forest/40" /><p className="mt-4 font-serif text-2xl text-ink">Choose a request</p><p className="mt-2 font-sans text-sm text-stone">The client's details and message tools will appear here.</p></div>}
              </AnimatePresence>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
