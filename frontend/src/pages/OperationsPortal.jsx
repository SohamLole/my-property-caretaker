import React, { useEffect, useState } from "react";
import { ArrowRight, BarChart3, Building2, Check, Clock, Download, FileSpreadsheet, LogOut, Star, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import api, { downloadPrivateFile, formatApiError } from "@/lib/api";
import { formatStatus as nice } from "@/lib/format";
import { useAuth } from "@/context/AuthContext";

const today = new Date().toISOString().slice(0, 10);

export function OperationsLogin({ partner = false }) {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(partner ? { email: "4", password: "4" } : { email: "2", password: "2" });
  const [error, setError] = useState("");
  useEffect(() => {
    if (user?.role === (partner ? "partner" : "property_admin")) navigate(partner ? "/partner" : "/property-admin/operations");
  }, [user, partner, navigate]);
  const submit = async (event) => {
    event.preventDefault();
    try {
      const result = await login(form.email, form.password);
      if (!partner && result.role === "admin") {
        navigate("/admin");
        return;
      }
      const allowed = partner ? result.role === "partner" : result.role === "property_admin";
      if (!allowed) throw new Error("This account does not have the required operations role.");
      navigate(partner ? "/partner" : "/property-admin/operations");
    } catch (err) { setError(err.response ? formatApiError(err.response.data?.detail) : err.message); }
  };
  return <main className="grid min-h-screen place-items-center bg-[#f5f7fb] p-6 font-corporate">
    <form onSubmit={submit} className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8">
      <Building2 className="h-8 w-8 text-[#245b8f]" />
      <h1 className="mt-5 text-3xl font-extrabold">{partner ? "Partner requests" : "Property operations"}</h1>
      <p className="mt-2 text-sm text-slate-500">Scoped operations and reporting access.</p>
      {[["Email or development ID", "email", "text"], ["Password", "password", "password"]].map(([label, key, type]) => <label key={key} className="mt-5 block text-sm font-bold">{label}<input type={type} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal" required /></label>)}
      {error && <p className="mt-4 text-sm text-red-700">{error}</p>}
      <button className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#12365a] py-3 text-sm font-bold text-white">Sign in <ArrowRight className="h-4 w-4" /></button>
      <p className="mt-5 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Development: {partner ? "4 / 4" : "2 / 2"}</p>
    </form>
  </main>;
}

function ReportsPanel() {
  const [catalog, setCatalog] = useState([]);
  const [selected, setSelected] = useState(null);
  const [preview, setPreview] = useState(null);
  const [period, setPeriod] = useState({ period_from: `${today.slice(0, 8)}01`, period_to: today });
  const [busy, setBusy] = useState("");
  const loadPreview = async (report = selected, nextPeriod = period) => {
    if (!report) return;
    setBusy("preview");
    try { setPreview((await api.get(`/reports/${report.type}/preview`, { params: nextPeriod })).data); }
    catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
    finally { setBusy(""); }
  };
  useEffect(() => {
    api.get("/reports/catalog").then(({ data }) => {
      setCatalog(data); setSelected(data[0] || null); if (data[0]) loadPreview(data[0], period);
    }).catch(() => toast.error("Reports could not be loaded"));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (report) => { setSelected(report); setPreview(null); loadPreview(report, period); };
  const download = async (format) => {
    setBusy(format);
    try { toast.success(`${await downloadPrivateFile(`/reports/${selected.type}.${format}`, period)} downloaded`); }
    catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
    finally { setBusy(""); }
  };
  const section = preview?.sections?.[0];
  return <section className="mt-8 grid gap-6 xl:grid-cols-[330px_1fr]">
    <aside className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 p-5"><h2 className="font-extrabold">Report catalog</h2><p className="mt-1 text-xs text-slate-500">Only reports valid for your role and scope are shown.</p></div>
      <div className="divide-y divide-slate-100">{catalog.map((report) => <button key={report.type} onClick={() => choose(report)} className={`w-full p-5 text-left ${selected?.type === report.type ? "bg-blue-50" : "hover:bg-slate-50"}`}><p className="text-sm font-extrabold">{report.title}</p><p className="mt-1 text-xs leading-5 text-slate-500">{report.description}</p><p className="mt-2 text-[10px] font-bold uppercase tracking-wider text-[#245b8f]">{report.formats.join(" · ")}</p></button>)}</div>
    </aside>
    <div className="min-w-0 space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="text-xs font-extrabold uppercase tracking-wider text-[#d95f28]">Authorized projection</p><h2 className="mt-2 text-2xl font-extrabold">{selected?.title || "Reports"}</h2><p className="mt-2 text-sm text-slate-500">{preview?.context || selected?.description}</p></div><div className="flex flex-wrap items-end gap-2">{[["period_from", "From"], ["period_to", "To"]].map(([key, label]) => <label key={key} className="text-xs font-bold text-slate-500">{label}<input type="date" value={period[key]} onChange={(event) => setPeriod({ ...period, [key]: event.target.value })} className="mt-1 block rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal" /></label>)}<button onClick={() => loadPreview()} className="rounded-lg bg-[#12365a] px-4 py-2.5 text-sm font-bold text-white">Apply</button></div></div>
        {preview?.summary && <div className="mt-5 flex flex-wrap gap-3 border-t border-slate-100 pt-5">{Object.entries(preview.summary).map(([label, value]) => <div key={label} className="min-w-32 rounded-xl bg-slate-50 px-4 py-3"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</p><p className="mt-1 font-extrabold">{value}</p></div>)}</div>}
        <div className="mt-5 flex flex-wrap gap-2">{selected?.formats.map((format) => <button key={format} onClick={() => download(format)} disabled={Boolean(busy)} className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold uppercase text-[#245b8f] disabled:opacity-50">{format === "xlsx" ? <FileSpreadsheet className="h-4 w-4" /> : <Download className="h-4 w-4" />}{format}</button>)}</div>
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><h3 className="font-extrabold">{section?.title || "Preview"}</h3>{section && <p className="text-xs text-slate-500">Showing {section.rows.length} of {section.total_rows}</p>}</div>
        {!section ? <div className="p-12 text-center text-sm text-slate-500">{busy === "preview" ? "Loading report…" : "Choose a report."}</div> : <div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left text-xs"><thead className="bg-slate-50 text-slate-500"><tr>{section.columns.map((column) => <th key={column.key} className="px-4 py-3 font-bold uppercase tracking-wider">{column.label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{section.rows.map((row, index) => <tr key={index}>{section.columns.map((column) => <td key={column.key} className="max-w-64 px-4 py-3 text-slate-700">{row[column.key] ?? "—"}</td>)}</tr>)}</tbody></table></div>}
      </div>
    </div>
  </section>;
}

function BookingList({ bookings, action }) {
  return <div className="mt-8 space-y-4">{bookings.map((booking) => <article key={booking.id} className="rounded-2xl border border-slate-200 bg-white p-6">
    <div className="grid gap-5 lg:grid-cols-[1fr_1fr_auto]"><div><div className="flex items-center gap-2"><span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">{nice(booking.status)}</span><span className="text-xs font-bold text-slate-400">{booking.reference}</span></div><h2 className="mt-3 text-lg font-extrabold">{booking.full_name}</h2><p className="mt-1 text-sm text-slate-500">{booking.email} · {booking.mobile}</p></div><div><p className="font-bold">{booking.property_name}</p><p className="mt-1 text-sm text-slate-500">{booking.offering_name}</p><p className="mt-3 flex items-center gap-2 text-sm"><Clock className="h-4 w-4 text-slate-400" />{booking.intended_check_in} {booking.expected_checkout ? `to ${booking.expected_checkout}` : ""}</p></div><div className="flex gap-2 lg:flex-col">{["SUBMITTED", "UNDER_REVIEW"].includes(booking.status) && <><button onClick={() => action(booking.id, "ACCEPT")} className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white"><Check className="h-4 w-4" />Accept</button><button onClick={() => action(booking.id, "REJECT")} className="flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2.5 text-xs font-bold text-red-700"><X className="h-4 w-4" />Reject</button></>}</div></div>
    <div className="mt-5 border-t border-slate-100 pt-4"><p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Status history</p><div className="mt-2 flex flex-wrap gap-2">{booking.history.map((history, index) => <span key={`${history.status}-${index}`} className="rounded-full bg-slate-50 px-3 py-1 text-xs">{nice(history.status)}</span>)}</div></div>
  </article>)}</div>;
}

function ReviewList({ reviews, moderate }) {
  return <div className="mt-8 grid gap-5 lg:grid-cols-2">{reviews.map((review) => <article key={review.id} className="rounded-2xl border border-slate-200 bg-white p-6"><div className="flex justify-between"><div><p className="font-extrabold">{review.property_name}</p><p className="mt-1 text-xs text-slate-500">{review.author_display} · Verified Stay</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{nice(review.moderation_status)}</span></div><div className="mt-4 flex gap-1">{[1,2,3,4,5].map((number) => <Star key={number} className={`h-4 w-4 ${number <= review.rating ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} />)}</div><p className="mt-4 text-sm leading-6">{review.review_text}</p>{review.moderation_status === "PENDING" && <div className="mt-5 flex gap-3"><button onClick={() => moderate(review.id, "PUBLISHED")} className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white">Publish</button><button onClick={() => moderate(review.id, "REJECTED")} className="rounded-lg border border-red-200 px-4 py-2 text-xs font-bold text-red-700">Reject</button></div>}</article>)}</div>;
}

export default function OperationsPortal() {
  const { user, logout } = useAuth(); const navigate = useNavigate();
  const [bookings, setBookings] = useState([]); const [reviews, setReviews] = useState([]); const [tab, setTab] = useState("bookings");
  const isAdmin = user.role === "admin";
  const load = async () => { try { const [bookingData, reviewData] = await Promise.all([api.get("/operations/booking-applications"), isAdmin ? api.get("/admin/reviews") : Promise.resolve({ data: [] })]); setBookings(bookingData.data); setReviews(reviewData.data); } catch { toast.error("Operations data could not be loaded"); } };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const action = async (id, next) => { try { await api.patch(`/operations/booking-applications/${id}`, { action: next }); toast.success(`Booking ${nice(next)}`); load(); } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); } };
  const moderate = async (id, status) => { const reason = window.prompt("Moderation policy note"); if (!reason) return; try { await api.patch(`/admin/reviews/${id}`, { status, reason }); load(); } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); } };
  const signOut = () => { logout(); navigate(user.role === "partner" ? "/partner/login" : "/property-admin/login"); };
  const tabs = [{ key: "bookings", label: "Bookings" }, ...(isAdmin ? [{ key: "reviews", label: "Reviews" }] : []), { key: "reports", label: "Reports", icon: BarChart3 }];
  return <div className="min-h-screen bg-[#f5f7fb] font-corporate text-[#172033]"><header className="border-b border-slate-200 bg-white"><div className="mx-auto flex min-h-20 max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-3"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#12365a] text-white"><Building2 className="h-5 w-5" /></span><div><p className="font-extrabold">APNASTAY Operations</p><p className="text-xs text-slate-500">{user.role === "partner" ? "Partner-owned scope" : user.role === "property_admin" ? "Assigned property scope" : "Super Admin business scope"}</p></div></div><div className="flex items-center gap-4"><div className="flex rounded-xl border border-slate-200 bg-white p-1">{tabs.map((item) => <button key={item.key} onClick={() => setTab(item.key)} className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold ${tab === item.key ? "bg-[#12365a] text-white" : "text-slate-600"}`}>{item.icon && <item.icon className="h-4 w-4" />}{item.label}</button>)}</div><button onClick={signOut} className="flex items-center gap-2 text-sm font-bold text-slate-600"><LogOut className="h-4 w-4" />Sign out</button></div></div></header><main className="mx-auto max-w-7xl px-5 py-10"><p className="text-xs font-extrabold uppercase tracking-wider text-[#d95f28]">{tab === "reports" ? "Exact business data" : "Controlled workflow"}</p><h1 className="mt-2 text-3xl font-extrabold">{tab === "reports" ? "Reports & Analytics" : tab === "reviews" ? "Verified stay reviews" : "Booking applications"}</h1><p className="mt-2 max-w-2xl text-sm text-slate-500">{tab === "reports" ? "Private exports from the same authorized records used by this workspace." : "Review scoped records and their status history."}</p>{tab === "reports" ? <ReportsPanel /> : tab === "reviews" ? <ReviewList reviews={reviews} moderate={moderate} /> : <BookingList bookings={bookings} action={action} />}</main></div>;
}
