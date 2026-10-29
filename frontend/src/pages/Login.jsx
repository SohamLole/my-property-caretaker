import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";
import AuthShell from "@/components/AuthShell";
import { useAuth } from "@/context/AuthContext";
import { formatApiError } from "@/lib/api";
import { IMAGES } from "@/data/content";

export default function Login() {
  const { login, register, user } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login"); // login | register
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user && user.role === "client") navigate("/dashboard", { replace: true });
    if (user && user.role === "admin") navigate("/admin", { replace: true });
  }, [user, navigate]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "login") {
        const u = await login(form.email, form.password);
        toast.success(`Welcome back, ${u.name}`);
        navigate(u.role === "admin" ? "/admin" : "/dashboard", { replace: true });
      } else {
        const u = await register(form.name, form.email, form.password);
        toast.success("Account created");
        navigate("/dashboard", { replace: true });
      }
    } catch (err) {
      setError(err.response ? formatApiError(err.response.data?.detail) : err.message);
    } finally {
      setLoading(false);
    }
  };

  const fieldCls =
    "w-full rounded-xl border border-line bg-white px-4 py-3 font-sans text-sm text-ink outline-none transition-colors placeholder:text-stone/60 focus:border-forest";
  const labelCls = "mb-2 block font-sans text-xs font-medium uppercase tracking-[0.12em] text-ink/70";

  return (
    <AuthShell
      eyebrow="Client Portal"
      title={mode === "login" ? "Welcome back" : "Create your account"}
      subtitle={mode === "login" ? "Access your property dashboard, reports and updates." : "Set up secure access to your owner dashboard."}
      image={IMAGES.remoteOwner}
    >
      <form onSubmit={submit} data-testid="client-login-form" className="space-y-5">
        {mode === "register" && (
          <div>
            <label className={labelCls}>Full Name</label>
            <input data-testid="login-name" className={fieldCls} value={form.name} onChange={set("name")} placeholder="Your name" required />
          </div>
        )}
        <div>
          <label className={labelCls}>Email</label>
          <input data-testid="login-email" type="email" className={fieldCls} value={form.email} onChange={set("email")} placeholder="you@email.com" required />
        </div>
        <div>
          <label className={labelCls}>Password</label>
          <input data-testid="login-password" type="password" className={fieldCls} value={form.password} onChange={set("password")} placeholder="••••••••" required />
        </div>

        {error && <p data-testid="login-error" className="text-sm text-destructive">{error}</p>}

        <button type="submit" disabled={loading} data-testid="login-submit" className="btn-primary group w-full disabled:opacity-60">
          {loading ? "Please wait…" : mode === "login" ? "Sign In" : "Create Account"}
          {!loading && <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />}
        </button>
      </form>

      <div className="mt-6 flex items-center justify-between text-sm">
        <button
          data-testid="login-toggle-mode"
          onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}
          className="font-sans text-stone transition-colors hover:text-forest"
        >
          {mode === "login" ? "New here? Create an account" : "Already have an account? Sign in"}
        </button>
        <Link to="/admin/login" className="font-sans text-stone transition-colors hover:text-forest">Admin →</Link>
      </div>

      <div className="mt-8 rounded-xl border border-line bg-parchment/60 p-4">
        <p className="font-sans text-xs text-stone">
          <span className="font-semibold text-ink">Demo client:</span> client@mypropertycaretaker.com / Client@2025
        </p>
      </div>
    </AuthShell>
  );
}
