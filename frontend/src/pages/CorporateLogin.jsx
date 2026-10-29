import React, { useEffect, useState } from "react";
import { ArrowRight, Building2, CheckCircle2, LockKeyhole } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { formatApiError } from "@/lib/api";

export default function CorporateLogin() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "5", password: "5" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user?.role === "corporate") navigate("/corporate", { replace: true });
  }, [user, navigate]);

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true); setError("");
    try {
      const loggedIn = await login(form.email, form.password);
      if (loggedIn.role !== "corporate") {
        setError("This sign-in is reserved for corporate billing members.");
        return;
      }
      navigate("/corporate", { replace: true });
    } catch (requestError) {
      setError(requestError.response ? formatApiError(requestError.response.data?.detail) : requestError.message);
    } finally { setLoading(false); }
  };

  return (
    <main className="min-h-screen bg-[#f5f7fb] font-corporate text-[#172033] lg:grid lg:grid-cols-[1.05fr_.95fr]">
      <section className="hidden min-h-screen flex-col justify-between bg-[#12365a] p-14 text-white lg:flex">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#f47a3c]"><Building2 className="h-5 w-5" /></span>
          <div><p className="text-lg font-bold tracking-tight">APNASTAY</p><p className="text-xs text-blue-100">Corporate accommodation</p></div>
        </div>
        <div className="max-w-xl">
          <p className="text-xs font-bold uppercase tracking-[.18em] text-[#ffb38e]">Employer billing portal</p>
          <h1 className="mt-5 text-5xl font-semibold leading-[1.08]">Accommodation finance, without employee surveillance.</h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-blue-100">Review sponsored stays, obligations, payments and receipts. Resident identity, complaints and private living details stay private.</p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {["Authoritative ledger balances", "Company-only responsibility", "Bulk payment allocations", "Privacy-limited employee views"].map((item) => <div key={item} className="flex items-center gap-3 text-sm text-blue-50"><CheckCircle2 className="h-4 w-4 text-[#ff9864]" />{item}</div>)}
          </div>
        </div>
        <p className="text-xs text-blue-200">Secure access · Membership-scoped billing data</p>
      </section>

      <section className="flex min-h-screen items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#12365a] text-white"><Building2 className="h-5 w-5" /></span>
            <p className="text-lg font-bold">APNASTAY</p>
          </div>
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-[#245b8f]"><LockKeyhole className="h-5 w-5" /></span>
          <h2 className="mt-6 text-3xl font-semibold tracking-tight">Corporate portal</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">Sign in with the account activated by your organization.</p>
          <form onSubmit={submit} className="mt-8 space-y-5" data-testid="corporate-login-form">
            <label className="block text-sm font-semibold">Email or development ID
              <input className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 font-normal outline-none focus:border-[#245b8f] focus:ring-4 focus:ring-blue-50" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="username" data-testid="corporate-login-id" />
            </label>
            <label className="block text-sm font-semibold">Password
              <input type="password" className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 font-normal outline-none focus:border-[#245b8f] focus:ring-4 focus:ring-blue-50" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="current-password" data-testid="corporate-login-password" />
            </label>
            {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}
            <button disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#12365a] px-5 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-[#0c2946] disabled:opacity-60" data-testid="corporate-login-submit">
              {loading ? "Signing in…" : "Sign in securely"}<ArrowRight className="h-4 w-4" />
            </button>
          </form>
          <div className="mt-7 rounded-xl border border-orange-100 bg-orange-50 px-4 py-3 text-sm text-orange-900"><span className="font-bold">Development:</span> 5 / 5</div>
        </div>
      </section>
    </main>
  );
}
