import React from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ShieldCheck, LogOut, CheckCircle2, MapPin, Clock, TrendingUp,
  FileText, Bell, Camera, CalendarCheck,
} from "lucide-react";
import SiteImage from "@/components/SiteImage";
import { useAuth } from "@/context/AuthContext";
import { IMAGES } from "@/data/content";

function Topbar({ name, onLogout }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ivory/85 backdrop-blur-xl">
      <div className="container-lux flex items-center justify-between py-4">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-forest text-white"><ShieldCheck className="h-4 w-4" /></span>
          <div className="leading-none">
            <p className="font-serif text-base font-semibold text-ink">Owner Dashboard</p>
            <p className="font-sans text-[10px] uppercase tracking-[0.2em] text-gold">My Property Caretaker</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <span className="hidden font-sans text-sm text-stone sm:inline">{name}</span>
          <button onClick={onLogout} data-testid="client-logout" className="flex items-center gap-2 rounded-full border border-line px-4 py-2 font-sans text-xs font-medium text-ink transition-colors hover:border-forest hover:text-forest">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </div>
    </header>
  );
}

const TIMELINE = [
  { t: "Monthly inspection completed", s: "Today · 10:42", },
  { t: "Water tank cleaned & sealed", s: "Yesterday" },
  { t: "Boundary wall verified — no encroachment", s: "3 days ago" },
  { t: "Property tax paid & filed", s: "1 week ago" },
];
const DOCS = ["Inspection Report — July.pdf", "Property Tax Receipt.pdf", "Tenancy Agreement.pdf", "Boundary Survey.pdf"];

export default function ClientDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const handleLogout = () => { logout(); navigate("/"); };

  return (
    <div data-testid="client-dashboard" className="min-h-screen bg-ivory">
      <Topbar name={user?.name} onLogout={handleLogout} />

      <main className="container-lux py-12">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <p className="eyebrow">Welcome back</p>
          <h1 className="mt-3 font-serif text-4xl font-semibold text-ink md:text-5xl">{user?.name}</h1>
          <p className="mt-3 font-sans text-base text-stone">Here is the latest on your property under our stewardship.</p>
        </motion.div>

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {/* status hero */}
          <div className="lg:col-span-2 overflow-hidden rounded-[24px] border border-line bg-white">
            <div className="relative h-44">
              <SiteImage imageKey={IMAGES.exterior} alt="Your property" className="h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-dark-forest/70 to-transparent" />
              <div className="absolute bottom-4 left-5 text-ivory">
                <p className="font-sans text-[10px] uppercase tracking-[0.2em] text-gold">Villa · Whitefield, Bengaluru</p>
                <p className="font-serif text-2xl font-semibold">Secured &amp; Healthy</p>
              </div>
              <span className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-forest">
                <CheckCircle2 className="h-3.5 w-3.5" /> All Clear
              </span>
            </div>
            <div className="grid grid-cols-3 divide-x divide-line">
              {[
                { icon: Clock, k: "Last Visit", v: "Today" },
                { icon: TrendingUp, k: "Care Score", v: "98/100" },
                { icon: CalendarCheck, k: "Next Visit", v: "In 12 days" },
              ].map((x) => (
                <div key={x.k} className="p-5">
                  <x.icon className="h-4 w-4 text-forest" />
                  <p className="mt-2 font-serif text-xl font-semibold text-ink">{x.v}</p>
                  <p className="font-sans text-[11px] uppercase tracking-wider text-stone">{x.k}</p>
                </div>
              ))}
            </div>
          </div>

          {/* notifications */}
          <div className="rounded-[24px] border border-line bg-white p-6">
            <div className="flex items-center gap-2 text-ink"><Bell className="h-4 w-4 text-forest" /><span className="font-serif text-lg font-semibold">Notifications</span></div>
            <div className="mt-4 space-y-4">
              {["New inspection report available", "24 new photos uploaded", "Property tax receipt filed"].map((n, i) => (
                <div key={i} className="flex items-start gap-3 rounded-xl bg-parchment/60 p-3">
                  <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-gold" />
                  <p className="font-sans text-sm text-ink/80">{n}</p>
                </div>
              ))}
            </div>
          </div>

          {/* timeline */}
          <div className="rounded-[24px] border border-line bg-white p-6 lg:col-span-2">
            <div className="flex items-center gap-2 text-ink"><Clock className="h-4 w-4 text-forest" /><span className="font-serif text-lg font-semibold">Recent Activity</span></div>
            <div className="mt-5 space-y-4">
              {TIMELINE.map((e, i) => (
                <div key={i} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-forest/10 text-forest"><CheckCircle2 className="h-4 w-4" /></span>
                    {i < TIMELINE.length - 1 && <span className="mt-1 h-6 w-px bg-line" />}
                  </div>
                  <div>
                    <p className="font-sans text-sm font-medium text-ink">{e.t}</p>
                    <p className="font-sans text-xs text-stone">{e.s}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* documents */}
          <div className="rounded-[24px] border border-line bg-white p-6">
            <div className="flex items-center gap-2 text-ink"><FileText className="h-4 w-4 text-forest" /><span className="font-serif text-lg font-semibold">Documents</span></div>
            <div className="mt-5 space-y-2.5">
              {DOCS.map((d, i) => (
                <div key={i} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-gold/15 text-gold"><FileText className="h-4 w-4" /></span>
                  <span className="font-sans text-[13px] text-ink">{d}</span>
                </div>
              ))}
            </div>
            <div className="mt-5 flex items-center gap-2 rounded-xl bg-parchment/60 p-3 text-forest">
              <Camera className="h-4 w-4" /><span className="font-sans text-xs font-medium">24 new photos from your latest inspection</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
