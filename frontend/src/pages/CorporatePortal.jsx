import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Building2, CalendarDays, ChevronDown, ChevronRight, CircleDollarSign,
  CreditCard, Download, FileCheck2, FileText, LayoutDashboard, LogOut, Menu, ReceiptText,
  Search, Settings, ShieldCheck, SlidersHorizontal, Users, WalletCards, X,
} from "lucide-react";
import { toast } from "sonner";
import api, { downloadPrivateFile, formatApiError } from "@/lib/api";
import { startRazorpayCheckout } from "@/lib/razorpay";
import { useAuth } from "@/context/AuthContext";

const NAV = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard, path: "/corporate" },
  { key: "employees", label: "Employees / Stays", icon: Users, path: "/corporate/employees" },
  { key: "invoices", label: "Invoices", icon: FileText, path: "/corporate/invoices" },
  { key: "payments", label: "Payments", icon: CreditCard, path: "/corporate/payments" },
  { key: "statements", label: "Statements", icon: ReceiptText, path: "/corporate/statements" },
  { key: "organization", label: "Organization", icon: Building2, path: "/corporate/organization" },
  { key: "team", label: "Team", icon: Users, path: "/corporate/team" },
  { key: "settings", label: "Settings", icon: Settings, path: "/corporate/settings" },
];

const money = (value) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value || 0));
const date = (value) => value ? new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";
const sentence = (value) => (value || "").replaceAll("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());
const statusClass = (status) => {
  const value = (status || "").toUpperCase();
  if (["PAID", "SETTLED", "CONFIRMED", "ACTIVE", "HELD"].includes(value)) return "bg-emerald-50 text-emerald-700 ring-emerald-600/10";
  if (["DUE", "OVERDUE"].includes(value)) return "bg-orange-50 text-orange-700 ring-orange-600/10";
  return "bg-blue-50 text-blue-700 ring-blue-600/10";
};

function Status({ children }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${statusClass(children)}`}>{sentence(children)}</span>;
}

function Panel({ children, className = "" }) {
  return <section className={`rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,.03)] ${className}`}>{children}</section>;
}

function Empty({ children = "No billing records match this view." }) {
  return <div className="px-6 py-14 text-center text-sm text-slate-500">{children}</div>;
}

function Loading() {
  return <div className="grid gap-4 md:grid-cols-3">{[1, 2, 3].map((key) => <div key={key} className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />)}</div>;
}

function Metric({ label, value, note, accent = false }) {
  return <Panel className="p-5">
    <div className="flex items-start justify-between gap-3"><p className="text-xs font-bold uppercase tracking-[.08em] text-slate-500">{label}</p><span className={`h-2.5 w-2.5 rounded-full ${accent ? "bg-[#f47a3c]" : "bg-[#2d6f9f]"}`} /></div>
    <p className="mt-4 text-2xl font-extrabold tracking-tight text-[#172033]">{value}</p>
    {note && <p className="mt-1 text-xs text-slate-500">{note}</p>}
  </Panel>;
}

function PageTitle({ eyebrow, title, description, actions }) {
  return <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
    <div><p className="text-xs font-extrabold uppercase tracking-[.14em] text-[#d95f28]">{eyebrow}</p><h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#172033] sm:text-3xl">{title}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{description}</p></div>
    {actions}
  </div>;
}

function InvoiceTable({ items, onSelect }) {
  if (!items?.length) return <Empty />;
  return <div className="overflow-x-auto"><table className="min-w-[980px] w-full text-left text-sm">
    <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] uppercase tracking-[.08em] text-slate-500"><tr>{["Invoice", "Employee", "Property / period", "Company obligation", "Paid / recognized", "Outstanding", "Due", "Status"].map((head) => <th key={head} className="px-5 py-3.5 font-bold">{head}</th>)}</tr></thead>
    <tbody className="divide-y divide-slate-100">{items.map((item) => <tr key={item.id} onClick={() => onSelect?.(item)} className="cursor-pointer hover:bg-blue-50/30">
      <td className="px-5 py-4 font-bold text-[#245b8f]">{item.invoice_number}</td>
      <td className="px-5 py-4"><p className="font-semibold text-slate-800">{item.employee_name}</p><p className="mt-0.5 text-xs text-slate-500">{item.employee_reference}{item.cost_center ? ` · ${item.cost_center}` : ""}</p></td>
      <td className="px-5 py-4"><p>{item.property_name}</p><p className="mt-0.5 text-xs text-slate-500">{item.billing_period}</p></td>
      <td className="px-5 py-4 font-semibold">{money(item.corporate_responsibility)}</td>
      <td className="px-5 py-4"><p>{money(item.amount_paid)} paid</p>{Number(item.recognized_withholding) > 0 && <p className="mt-0.5 text-xs text-blue-700">{money(item.recognized_withholding)} withholding</p>}</td>
      <td className="px-5 py-4 font-extrabold">{money(item.outstanding)}</td><td className="px-5 py-4 text-slate-600">{date(item.due_date)}</td><td className="px-5 py-4"><Status>{item.status}</Status></td>
    </tr>)}</tbody>
  </table></div>;
}

function DetailDrawer({ title, onClose, children }) {
  return <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/25" onMouseDown={onClose}>
    <aside className="h-full w-full max-w-lg overflow-y-auto bg-white p-6 shadow-2xl sm:p-8" onMouseDown={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between"><h2 className="text-xl font-extrabold">{title}</h2><button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200"><X className="h-4 w-4" /></button></div>{children}
    </aside>
  </div>;
}

function InvoiceDetail({ invoice, onClose, onPay }) {
  const downloadInvoice = async () => { try { await downloadPrivateFile(`/reports/documents/invoices/${invoice.id}.pdf`); } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); } };
  const rows = [
    ["Employee", `${invoice.employee_name} · ${invoice.employee_reference}`], ["Property", invoice.property_name], ["Billing period", invoice.billing_period], ["Due date", date(invoice.due_date)],
    ["Corporate responsibility", money(invoice.corporate_responsibility)], ["Adjustments", money(invoice.adjustment_amount)], ["Recognized withholding", money(invoice.recognized_withholding)], ["Cash allocated", money(invoice.amount_paid)], ["Outstanding", money(invoice.outstanding)],
    ["Document", <button key="invoice-pdf" onClick={downloadInvoice} className="inline-flex items-center gap-2 text-[#245b8f]"><Download className="h-4 w-4" />Download invoice PDF</button>],
  ];
  return <DetailDrawer title={invoice.invoice_number} onClose={onClose}><div className="mt-4"><Status>{invoice.status}</Status></div><div className="mt-7 divide-y divide-slate-100 border-y border-slate-200">{rows.map(([key, value]) => <div key={key} className="flex justify-between gap-6 py-4 text-sm"><span className="text-slate-500">{key}</span><span className="text-right font-bold text-slate-800">{value}</span></div>)}</div>{Number(invoice.outstanding) > 0 && <button onClick={() => onPay(invoice)} className="mt-6 w-full rounded-xl bg-[#12365a] px-4 py-3 text-sm font-bold text-white">Pay this invoice online</button>}<p className="mt-4 rounded-xl bg-blue-50 p-4 text-xs leading-5 text-blue-900">Amounts shown are authoritative APNASTAY ledger values. The employee’s personal share is not included in this company payable. Online payment is confirmed only after provider verification.</p></DetailDrawer>;
}

function Dashboard({ data, setInvoice }) {
  const s = data.summary;
  return <><PageTitle eyebrow="Corporate finance" title={`Good morning, ${data.context.account_name}`} description={`Billing account ${data.context.account_reference} · ${sentence(data.context.membership_role)}`} />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5"><Metric label="Sponsored employees" value={s.active_sponsored_employees} note="Active billed stays" /><Metric label="Monthly responsibility" value={money(s.current_corporate_responsibility)} note="Company share only" /><Metric label="Invoices due" value={s.invoices_due} note="Actionable obligations" accent /><Metric label="Outstanding" value={money(s.outstanding_amount)} note="From ledger" accent /><Metric label="Unallocated credit" value={money(s.unallocated_credit)} note="Available on account" /></div>
    <div className="mt-6 grid gap-6 xl:grid-cols-[1.45fr_.8fr]">
      <Panel><div className="flex items-center justify-between border-b border-slate-200 px-6 py-5"><div><h2 className="font-extrabold">Upcoming due dates</h2><p className="mt-1 text-xs text-slate-500">Company obligations requiring attention</p></div><CalendarDays className="h-5 w-5 text-[#245b8f]" /></div><InvoiceTable items={data.upcoming_invoices} onSelect={setInvoice} /></Panel>
      <div className="space-y-6"><Panel><div className="border-b border-slate-200 px-6 py-5"><h2 className="font-extrabold">Property summary</h2></div><div className="divide-y divide-slate-100">{data.properties.map((p) => <div key={p.property_name} className="p-5"><div className="flex justify-between gap-3"><div><p className="font-bold">{p.property_name}</p><p className="mt-1 text-xs text-slate-500">{p.city} · {p.sponsored_employees} employees</p></div><p className="font-extrabold">{money(p.current_responsibility)}</p></div><p className="mt-3 text-xs text-slate-500">Outstanding <span className="font-bold text-orange-700">{money(p.outstanding)}</span></p></div>)}</div></Panel>
      <Panel><div className="border-b border-slate-200 px-6 py-5"><h2 className="font-extrabold">Recent payments</h2></div><div className="divide-y divide-slate-100">{data.recent_payments.map((p) => <div key={p.id} className="flex items-center justify-between px-5 py-4"><div><p className="text-sm font-bold">{p.reference}</p><p className="mt-1 text-xs text-slate-500">{date(p.payment_date)} · {sentence(p.method)}</p></div><div className="text-right"><p className="text-sm font-extrabold">{money(p.amount)}</p><Status>{p.status}</Status></div></div>)}</div></Panel>
      <Panel><div className="border-b border-slate-200 px-6 py-5"><h2 className="font-extrabold">Recent receipts</h2></div><div className="divide-y divide-slate-100">{data.recent_receipts.map((r) => <div key={r.id} className="flex items-center justify-between px-5 py-4"><div><p className="text-sm font-bold">{r.receipt_number}</p><p className="mt-1 text-xs text-slate-500">{date(r.issued_date)} · {r.payment_reference}</p></div><p className="text-sm font-extrabold">{money(r.payment_amount)}</p></div>)}</div></Panel></div>
    </div></>;
}

function Employees({ data, reload }) {
  const [query, setQuery] = useState(""); const [editing, setEditing] = useState(null);
  const filtered = data.filter((row) => `${row.employee_name} ${row.employee_reference} ${row.cost_center || ""}`.toLowerCase().includes(query.toLowerCase()));
  const save = async (event) => { event.preventDefault(); try { await api.patch(`/corporate/stays/${editing.id}/references`, editing); toast.success("Billing references updated"); setEditing(null); reload(); } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); } };
  return <><PageTitle eyebrow="Sponsored accommodation" title="Employees / Stays" description="Only stays with an active corporate billing responsibility are listed. Resident identity, roommate and operational records are excluded." actions={<div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search sponsored stays" className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#245b8f] sm:w-64" /></div>} />
    <div className="grid gap-4 lg:grid-cols-2">{filtered.map((stay) => <Panel key={stay.id} className="p-5"><div className="flex items-start justify-between gap-3"><div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 font-extrabold text-[#245b8f]">{stay.employee_name.split(" ").map((n) => n[0]).join("")}</span><div><h2 className="font-extrabold">{stay.employee_name}</h2><p className="mt-1 text-xs text-slate-500">{stay.employee_reference} · {stay.department || "No department"}</p></div></div><Status>{stay.stay_status}</Status></div>
      <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-sm"><div><p className="text-xs text-slate-500">Property</p><p className="mt-1 font-bold">{stay.property_name}</p><p className="text-xs text-slate-500">{stay.city}</p></div><div><p className="text-xs text-slate-500">Stay</p><p className="mt-1 font-bold">{date(stay.stay_start)}</p><p className="text-xs text-slate-500">to {date(stay.expected_checkout)}</p></div></div>
      <div className="mt-4 grid grid-cols-3 gap-3"><div><p className="text-xs text-slate-500">Monthly rent</p><p className="mt-1 font-bold">{money(stay.agreed_rent)}</p></div><div><p className="text-xs text-slate-500">Company</p><p className="mt-1 font-extrabold text-[#245b8f]">{money(stay.company_responsibility)}</p></div><div><p className="text-xs text-slate-500">Employee</p><p className="mt-1 font-bold">{money(stay.employee_responsibility)}</p></div></div>
      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4"><div><p className="text-xs text-slate-500">Cost center · PO</p><p className="mt-1 text-sm font-semibold">{stay.cost_center || "—"} · {stay.purchase_order_reference || "—"}</p></div><button onClick={() => setEditing({ ...stay })} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold hover:border-blue-300">Edit references</button></div>
    </Panel>)}</div>
    {editing && <DetailDrawer title="Employer billing references" onClose={() => setEditing(null)}><form onSubmit={save} className="mt-7 space-y-5">{[["Employee reference", "employee_reference"], ["Cost center", "cost_center"], ["Department", "department"], ["Purchase-order reference", "purchase_order_reference"]].map(([label, key]) => <label key={key} className="block text-sm font-bold">{label}<input value={editing[key] || ""} onChange={(e) => setEditing({ ...editing, [key]: e.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-[#245b8f]" required={key === "employee_reference"} /></label>)}<button className="w-full rounded-xl bg-[#12365a] px-4 py-3 text-sm font-bold text-white">Save billing references</button><p className="text-xs leading-5 text-slate-500">These values belong to the employer billing relationship and do not modify the tenant’s private profile.</p></form></DetailDrawer>}
  </>;
}

function Invoices({ data, setInvoice }) {
  const [status, setStatus] = useState("ALL"); const filtered = status === "ALL" ? data : data.filter((i) => i.status === status);
  return <><PageTitle eyebrow="Authoritative ledger" title="Invoices" description="Corporate obligations, cash allocations, approved adjustments and recognized withholding. Balances come directly from the server ledger." actions={<select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold"><option>ALL</option>{[...new Set(data.map((i) => i.status))].map((s) => <option key={s}>{s}</option>)}</select>} /><Panel><InvoiceTable items={filtered} onSelect={setInvoice} /></Panel></>;
}

function Payments({ payments, deposits }) {
  const [open, setOpen] = useState(null); const [receipt, setReceipt] = useState(null);
  const showReceipt = async (id) => { try { const { data } = await api.get(`/corporate/receipts/${id}`); setReceipt(data); } catch { toast.error("Receipt could not be loaded"); } };
  const downloadReceipt = async () => { try { await downloadPrivateFile(`/reports/documents/receipts/${receipt.id}.pdf`); } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); } };
  return <><PageTitle eyebrow="Money received" title="Payments & allocations" description="Confirmed payments are recorded by APNASTAY finance. One payment may be allocated across multiple employee invoices; this portal cannot self-confirm a payment." />
    <div className="space-y-4">{payments.map((payment) => <Panel key={payment.id}><button onClick={() => setOpen(open === payment.id ? null : payment.id)} className="flex w-full items-center justify-between gap-4 p-5 text-left"><div className="flex items-center gap-4"><span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-[#245b8f]"><WalletCards className="h-5 w-5" /></span><div><p className="font-extrabold">{money(payment.amount)} <span className="ml-2"><Status>{payment.status}</Status></span></p><p className="mt-1 text-xs text-slate-500">{date(payment.payment_date)} · {sentence(payment.method)} · {payment.reference}</p></div></div><div className="flex items-center gap-4"><div className="hidden text-right sm:block"><p className="text-xs text-slate-500">Unused credit</p><p className="font-bold">{money(payment.unused_credit)}</p></div><ChevronDown className={`h-4 w-4 transition-transform ${open === payment.id ? "rotate-180" : ""}`} /></div></button>
      {open === payment.id && <div className="border-t border-slate-200 bg-slate-50/60 px-5 py-4"><div className="mb-3 flex items-center justify-between"><p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Allocations</p>{payment.receipt_id && <button onClick={() => showReceipt(payment.receipt_id)} className="flex items-center gap-2 text-xs font-bold text-[#245b8f]"><FileCheck2 className="h-4 w-4" />{payment.receipt_number}</button>}</div>{payment.allocations.length ? <div className="divide-y divide-slate-200">{payment.allocations.map((a) => <div key={a.invoice_id} className="flex justify-between py-3 text-sm"><div><p className="font-bold">{a.employee_name} · {a.employee_reference}</p><p className="mt-1 text-xs text-slate-500">{a.invoice_number}</p></div><p className="font-extrabold">{money(a.amount)}</p></div>)}</div> : <p className="py-3 text-sm text-slate-500">No invoice allocation yet. {money(payment.unused_credit)} remains as corporate credit.</p>}</div>}
    </Panel>)}</div>
    {receipt && <button onClick={downloadReceipt} className="fixed bottom-6 right-6 z-[60] flex items-center gap-2 rounded-xl bg-[#f47a3c] px-5 py-3 text-sm font-bold text-white shadow-xl"><Download className="h-4 w-4" />Download receipt PDF</button>}
    <PageTitle eyebrow="Corporate payer" title="Security deposits" description="Held deposits paid by this corporate account. Refund destination is not inferred from the occupant and final settlement remains APNASTAY-controlled." />
    <Panel><div className="divide-y divide-slate-100">{deposits.map((d) => <div key={d.id} className="grid gap-3 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-center"><div><p className="font-bold">{d.employee_name} · {d.employee_reference}</p><p className="mt-1 text-xs text-slate-500">{d.property_name}</p></div><div><p className="text-xs text-slate-500">Corporate payer</p><p className="mt-1 text-sm font-bold">{d.payer}</p></div><div className="sm:text-right"><p className="font-extrabold">{money(d.amount)}</p><div className="mt-1"><Status>{d.held_status}</Status> <Status>{d.refund_status}</Status></div></div></div>)}</div></Panel>
    {receipt && <DetailDrawer title={`Receipt ${receipt.receipt_number}`} onClose={() => setReceipt(null)}><div className="mt-7 rounded-2xl bg-[#12365a] p-6 text-white"><p className="text-xs text-blue-200">Payment received</p><p className="mt-2 text-3xl font-extrabold">{money(receipt.payment_amount)}</p><p className="mt-3 text-xs text-blue-100">{date(receipt.payment_date)} · {receipt.payment_reference}</p></div><div className="mt-6"><h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Applied to</h3>{receipt.allocations.length ? receipt.allocations.map((a) => <div key={a.invoice_id} className="flex justify-between border-b border-slate-100 py-4 text-sm"><div><p className="font-bold">{a.invoice_number}</p><p className="text-xs text-slate-500">{a.employee_name} · {a.employee_reference}</p></div><p className="font-extrabold">{money(a.amount)}</p></div>) : <p className="mt-4 text-sm text-slate-500">Held as unallocated corporate credit.</p>}</div></DetailDrawer>}
  </>;
}

function Statements({ setInvoice }) {
  const [data, setData] = useState(null); const [filters, setFilters] = useState({ period_from: "", period_to: "", property_name: "", employee: "", cost_center: "", status: "" });
  const load = useCallback(async () => { const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value)); const result = await api.get("/corporate/statement", { params }); setData(result.data); }, [filters]);
  useEffect(() => { load().catch(() => toast.error("Statement could not be loaded")); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const fields = [{ key: "period_from", type: "date", label: "From" }, { key: "period_to", type: "date", label: "To" }, { key: "employee", label: "Employee / reference" }];
  const exportStatement = async (format) => { const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value)); try { await downloadPrivateFile(`/reports/corporate-statement.${format}`, params); } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); } };
  const exportActions = <div className="flex flex-wrap gap-2">{["pdf", "xlsx", "csv"].map((format) => <button key={format} onClick={() => exportStatement(format)} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold uppercase text-[#245b8f]"><Download className="h-4 w-4" />{format}</button>)}</div>;
  return <><PageTitle eyebrow="Consolidated billing" title="Corporate statement" description="A consolidated view over underlying invoices; no duplicate accounting document is created." actions={exportActions} />
    <Panel className="mb-5 p-5"><div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">{fields.map((f) => <label key={f.key} className="text-xs font-bold text-slate-500">{f.label}<input type={f.type || "text"} value={filters[f.key]} onChange={(e) => setFilters({ ...filters, [f.key]: e.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal text-slate-800" /></label>)}
      <label className="text-xs font-bold text-slate-500">Property<select value={filters.property_name} onChange={(e) => setFilters({ ...filters, property_name: e.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal text-slate-800"><option value="">All</option>{data?.available_properties.map((v) => <option key={v}>{v}</option>)}</select></label>
      <label className="text-xs font-bold text-slate-500">Cost center<select value={filters.cost_center} onChange={(e) => setFilters({ ...filters, cost_center: e.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal text-slate-800"><option value="">All</option>{data?.available_cost_centers.map((v) => <option key={v}>{v}</option>)}</select></label>
      <button onClick={() => load()} className="mt-auto flex items-center justify-center gap-2 rounded-lg bg-[#12365a] px-4 py-2.5 text-sm font-bold text-white"><SlidersHorizontal className="h-4 w-4" />Apply</button></div></Panel>
    {!data ? <Loading /> : <><div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-5"><Metric label="Unallocated credit" value={money(data.totals.unallocated_credit)} /><Metric label="Charges" value={money(data.totals.charges)} /><Metric label="Payments" value={money(data.totals.payments)} /><Metric label="Adjustments / withholding" value={money(data.totals.adjustments_and_withholding)} /><Metric label="Outstanding" value={money(data.totals.outstanding)} accent /></div><Panel><InvoiceTable items={data.invoices} onSelect={setInvoice} /></Panel></>}
  </>;
}

function Organization({ data, reload }) {
  const [form, setForm] = useState(data); const save = async (e) => { e.preventDefault(); try { await api.patch("/corporate/organization", form); toast.success("Organization billing profile updated"); reload(); } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); } };
  return <><PageTitle eyebrow="Billing identity" title="Organization" description="Legitimate organization and billing details only. Tax identifiers are masked and are required only when account configuration calls for them." /><Panel className="max-w-4xl p-6 sm:p-8"><div className="mb-7 flex items-start justify-between border-b border-slate-100 pb-6"><div><h2 className="text-xl font-extrabold">{data.legal_name}</h2><p className="mt-2 text-sm text-slate-500">Payment terms: {data.payment_terms_days ? `${data.payment_terms_days} days` : "Not configured"}</p></div>{data.can_manage ? <Status>Admin access</Status> : <Status>Read only</Status>}</div><form onSubmit={save} className="grid gap-5 sm:grid-cols-2">{[["Billing contact", "billing_contact"], ["Billing email", "billing_email"], ["Phone", "phone"], ["Cost-center convention", "cost_center_convention"], ["PO / agreement reference", "po_agreement_reference"]].map(([label, key]) => <label key={key} className="text-sm font-bold">{label}<input value={form[key] || ""} onChange={(e) => setForm({ ...form, [key]: e.target.value })} disabled={!data.can_manage} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal disabled:bg-slate-50 disabled:text-slate-500" /></label>)}<label className="text-sm font-bold sm:col-span-2">Billing address<textarea rows="3" value={form.billing_address} onChange={(e) => setForm({ ...form, billing_address: e.target.value })} disabled={!data.can_manage} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal disabled:bg-slate-50 disabled:text-slate-500" /></label>{Object.keys(data.masked_tax_identifiers).length > 0 && <div className="sm:col-span-2 rounded-xl bg-slate-50 p-4"><p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Restricted identifiers</p><div className="mt-3 flex flex-wrap gap-4">{Object.entries(data.masked_tax_identifiers).map(([key, value]) => <span key={key} className="text-sm"><b>{key}</b> {value}</span>)}</div></div>}{data.can_manage && <button className="rounded-xl bg-[#12365a] px-5 py-3 text-sm font-bold text-white sm:col-span-2 sm:w-fit">Save billing profile</button>}</form></Panel></>;
}

function Team({ data, reload }) {
  const [invite, setInvite] = useState({ email: "", role: "CORPORATE_FINANCE" }); const send = async (e) => { e.preventDefault(); try { await api.post("/corporate/team/invitations", invite); toast.success("Secure invitation created"); setInvite({ ...invite, email: "" }); reload(); } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); } };
  return <><PageTitle eyebrow="Membership-scoped access" title="Corporate team" description="Roles grant accommodation billing access only. No corporate membership can access tenant identity documents, complaints, maintenance or private profiles." />
    <div className="grid gap-6 xl:grid-cols-[1.3fr_.7fr]"><Panel><div className="border-b border-slate-200 px-6 py-5"><h2 className="font-extrabold">Active members</h2></div><div className="divide-y divide-slate-100">{data.members.map((m) => <div key={m.membership_id} className="flex items-center justify-between gap-4 px-6 py-5"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-blue-50 text-sm font-extrabold text-[#245b8f]">{m.name.slice(0, 1)}</span><div><p className="font-bold">{m.name}</p><p className="mt-1 text-xs text-slate-500">{m.email}</p></div></div><div className="text-right"><p className="text-xs font-bold text-slate-700">{sentence(m.role)}</p><p className="mt-1 text-xs text-emerald-700">{sentence(m.status)}</p></div></div>)}</div></Panel>
      <div className="space-y-6">{data.can_invite ? <Panel className="p-6"><h2 className="font-extrabold">Invite member</h2><form onSubmit={send} className="mt-5 space-y-4"><label className="block text-sm font-bold">Work email<input type="email" required value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal" /></label><label className="block text-sm font-bold">Corporate role<select value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal"><option value="CORPORATE_FINANCE">Corporate finance</option><option value="CORPORATE_ADMIN">Corporate admin</option></select></label><button className="w-full rounded-xl bg-[#12365a] px-4 py-3 text-sm font-bold text-white">Create secure invitation</button></form></Panel> : <Panel className="p-6"><ShieldCheck className="h-6 w-6 text-[#245b8f]" /><h2 className="mt-4 font-extrabold">Administrator-managed</h2><p className="mt-2 text-sm leading-6 text-slate-500">Finance members can review team access. Only a Corporate Admin can invite or change organization users.</p></Panel>}
      {data.pending_invitations.length > 0 && <Panel className="p-6"><h2 className="font-extrabold">Pending invitations</h2>{data.pending_invitations.map((i) => <div key={i.id} className="mt-4 text-sm"><p className="font-bold">{i.email}</p><p className="mt-1 text-xs text-slate-500">{sentence(i.role)} · expires {date(i.expires_at.slice(0, 10))}</p></div>)}</Panel>}</div>
    </div></>;
}

function SettingsPage({ data }) {
  return <><PageTitle eyebrow="Account controls" title="Settings" description="Corporate billing preferences and truthful payment status. Online payment collection is intentionally deferred." /><div className="grid gap-6 lg:grid-cols-2"><Panel className="p-6"><h2 className="font-extrabold">Billing account</h2><div className="mt-5 divide-y divide-slate-100 border-y border-slate-100">{[["Account reference", data.account_reference], ["Currency", data.currency], ["Payment terms", data.payment_terms_days ? `${data.payment_terms_days} days` : "Not configured"], ["Online payments", data.online_payments_enabled ? "Enabled" : "Not available"]].map(([k, v]) => <div key={k} className="flex justify-between py-4 text-sm"><span className="text-slate-500">{k}</span><span className="font-bold">{v}</span></div>)}</div></Panel><Panel className="p-6"><CircleDollarSign className="h-6 w-6 text-[#d95f28]" /><h2 className="mt-4 font-extrabold">Payment confirmation</h2><p className="mt-3 text-sm leading-6 text-slate-600">{data.payment_instructions}</p><div className="mt-5 rounded-xl border border-orange-100 bg-orange-50 p-4 text-xs leading-5 text-orange-900">There is no “Pay now” or self-confirm action. A payment is confirmed only after the authorized APNASTAY finance workflow records it.</div></Panel><Panel className="p-6 lg:col-span-2"><h2 className="font-extrabold">Billing notifications</h2><div className="mt-5 grid gap-3 sm:grid-cols-3">{data.notifications.map((n) => <div key={n} className="flex items-center gap-3 rounded-xl bg-slate-50 p-4 text-sm font-bold"><FileCheck2 className="h-4 w-4 text-[#245b8f]" />{n}</div>)}</div></Panel></div></>;
}

export default function CorporatePortal() {
  const { user, logout } = useAuth(); const navigate = useNavigate(); const location = useLocation();
  const [mobile, setMobile] = useState(false); const [data, setData] = useState(null); const [error, setError] = useState(""); const [invoice, setInvoice] = useState(null);
  const page = location.pathname.split("/")[2] || "dashboard";
  const endpoint = { dashboard: "/corporate/dashboard", employees: "/corporate/stays", invoices: "/corporate/invoices", payments: "/corporate/payments", organization: "/corporate/organization", team: "/corporate/team", settings: "/corporate/settings" }[page];
  const load = useCallback(async () => { if (!endpoint) return; setError(""); try { if (page === "payments") { const [p, d] = await Promise.all([api.get(endpoint), api.get("/corporate/deposits")]); setData({ payments: p.data, deposits: d.data }); } else { const result = await api.get(endpoint); setData(result.data); } } catch (e) { setError(formatApiError(e.response?.data?.detail)); } }, [endpoint, page]);
  useEffect(() => { setData(null); load(); }, [load]);
  const current = NAV.find((n) => n.key === page) || NAV[0];
  const content = useMemo(() => { if (page === "statements") return <Statements setInvoice={setInvoice} />; if (!data) return null; if (page === "dashboard") return <Dashboard data={data} setInvoice={setInvoice} />; if (page === "employees") return <Employees data={data} reload={load} />; if (page === "invoices") return <Invoices data={data} setInvoice={setInvoice} />; if (page === "payments") return <Payments payments={data.payments} deposits={data.deposits} />; if (page === "organization") return <Organization data={data} reload={load} />; if (page === "team") return <Team data={data} reload={load} />; return <SettingsPage data={data} />; }, [page, data, load]);
  const signOut = () => { logout(); navigate("/login"); };
  const payInvoice = async (selectedInvoice) => { try { const result = await startRazorpayCheckout(`/corporate/invoices/${selectedInvoice.id}/checkout`, user?.name); if (result.status === "CONFIRMED") { toast.success(`${result.message} Receipt ${result.receipt_number}`); setInvoice(null); load(); } else if (result.status !== "CANCELLED") toast.info(result.message); } catch (err) { toast.error(err.message); } };

  return <div className="min-h-screen bg-[#f5f7fb] font-corporate text-[#172033]">
    <aside className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-[#12365a] text-white transition-transform lg:translate-x-0 ${mobile ? "translate-x-0" : "-translate-x-full"}`}>
      <div className="flex h-20 items-center justify-between border-b border-white/10 px-6"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#f47a3c]"><Building2 className="h-5 w-5" /></span><div><p className="font-extrabold tracking-tight">APNASTAY</p><p className="text-[10px] uppercase tracking-[.14em] text-blue-200">Corporate portal</p></div></div><button onClick={() => setMobile(false)} className="lg:hidden"><X className="h-5 w-5" /></button></div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-4 py-6">{NAV.map((item) => <button key={item.key} onClick={() => { navigate(item.path); setMobile(false); }} className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold ${item.key === current.key ? "bg-white text-[#12365a] shadow-sm" : "text-blue-100 hover:bg-white/10 hover:text-white"}`}><item.icon className="h-4 w-4" />{item.label}</button>)}</nav>
      <div className="border-t border-white/10 p-4"><div className="mb-3 px-3"><p className="truncate text-sm font-bold">{user?.name}</p><p className="mt-1 truncate text-xs text-blue-200">{user?.email}</p></div><button onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-blue-100 hover:bg-white/10"><LogOut className="h-4 w-4" />Sign out</button></div>
    </aside>
    {mobile && <button aria-label="Close navigation" className="fixed inset-0 z-40 bg-slate-950/30 lg:hidden" onClick={() => setMobile(false)} />}
    <div className="lg:pl-72"><header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-slate-200 bg-white/95 px-5 backdrop-blur sm:px-8"><div className="flex items-center gap-3"><button onClick={() => setMobile(true)} className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 lg:hidden"><Menu className="h-5 w-5" /></button><div><p className="text-xs font-bold text-slate-400">Workspace</p><p className="font-extrabold">{current.label}</p></div></div><div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-600"><ShieldCheck className="h-4 w-4 text-[#245b8f]" />Membership secured</div></header>
      <main className="mx-auto max-w-[1500px] p-5 sm:p-8 lg:p-10">{error ? <Panel className="p-8"><h1 className="font-extrabold text-red-700">Corporate data unavailable</h1><p className="mt-2 text-sm text-slate-600">{error}</p><button onClick={load} className="mt-5 rounded-lg bg-[#12365a] px-4 py-2 text-sm font-bold text-white">Try again</button></Panel> : page !== "statements" && !data ? <Loading /> : content}</main>
    </div>{invoice && <InvoiceDetail invoice={invoice} onClose={() => setInvoice(null)} onPay={payInvoice} />}
  </div>;
}
