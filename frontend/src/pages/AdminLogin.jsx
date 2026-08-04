import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ArrowRight, Lock } from "lucide-react";
import { toast } from "sonner";
import AuthShell from "@/components/AuthShell";
import { useAuth } from "@/context/AuthContext";
import { formatApiError } from "@/lib/api";
import { IMAGES } from "@/data/content";

export default function AdminLogin() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user && user.role === "admin") navigate("/admin", { replace: true });
  }, [user, navigate]);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const loggedInUser = await login(form.email, form.password);
      if (loggedInUser.role !== "admin") {
        setError("This account does not have admin access.");
        return;
      }
      toast.success("Welcome, Admin");
      navigate("/admin", { replace: true });
    } catch (errorValue) {
      setError(formatApiError(errorValue.response?.data?.detail) || errorValue.message);
    } finally {
      setLoading(false);
    }
  };

  const fieldCls =
    "w-full rounded-xl border border-line bg-white px-4 py-3 font-sans text-sm text-ink outline-none transition-colors placeholder:text-stone/60 focus:border-forest";
  const labelCls = "mb-2 block font-sans text-xs font-medium uppercase tracking-[0.12em] text-ink/70";

  return (
    <AuthShell
      eyebrow="Administrator"
      title="Admin access"
      subtitle="Manage assessment requests and property leads."
      image={IMAGES.legal}
    >
      <form onSubmit={submit} data-testid="admin-login-form" className="space-y-5">
        <div>
          <label className={labelCls}>Email</label>
          <input
            data-testid="admin-email"
            type="email"
            className={fieldCls}
            value={form.email}
            onChange={set("email")}
            placeholder="admin@..."
            required
          />
        </div>
        <div>
          <label className={labelCls}>Password</label>
          <input
            data-testid="admin-password"
            type="password"
            className={fieldCls}
            value={form.password}
            onChange={set("password")}
            placeholder="........"
            required
          />
        </div>

        {error && <p data-testid="admin-error" className="text-sm text-destructive">{error}</p>}

        <button type="submit" disabled={loading} data-testid="admin-submit" className="btn-primary group w-full disabled:opacity-60">
          <Lock className="h-4 w-4" />
          {loading ? "Please wait..." : "Sign In as Admin"}
          {!loading && <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />}
        </button>
      </form>

      <div className="mt-6 text-sm">
        <Link to="/" className="font-sans text-stone transition-colors hover:text-forest">Back to website</Link>
      </div>

      <div className="mt-8 rounded-xl border border-line bg-parchment/60 p-4">
        <p className="font-sans text-xs text-stone">
          <span className="font-semibold text-ink">Demo admin:</span> admin@mypropertycaretaker.com / Admin@2025
        </p>
      </div>
    </AuthShell>
  );
}
