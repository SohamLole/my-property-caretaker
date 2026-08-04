import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  ShieldCheck, Camera, FileText, Bell, CheckCircle2, Clock,
  MapPin, TrendingUp, Image as ImageIcon,
} from "lucide-react";
import SiteImage from "@/components/SiteImage";
import { IMAGES } from "@/data/content";

const easeLux = [0.22, 1, 0.36, 1];

const TABS = ["Overview", "Timeline", "Documents"];

function StatusPill() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-forest/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-forest">
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-forest opacity-60" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-forest" />
      </span>
      Live
    </span>
  );
}

export default function DashboardPreview() {
  const [tab, setTab] = useState("Overview");

  return (
    <motion.div
      data-testid="dashboard-preview"
      initial={{ opacity: 0, y: 40, rotateX: 6 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      transition={{ duration: 1.1, ease: easeLux, delay: 0.5 }}
      className="relative w-full rounded-[24px] border border-line bg-white shadow-[0_30px_80px_-30px_rgba(30,71,53,0.35)]"
      style={{ perspective: 1200 }}
    >
      {/* window chrome */}
      <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="grid h-6 w-6 place-items-center rounded-md bg-forest text-white"><ShieldCheck className="h-3.5 w-3.5" /></span>
          <span className="font-sans text-[13px] font-semibold text-ink">Owner Dashboard</span>
        </div>
        <StatusPill />
      </div>

      {/* tabs */}
      <div className="flex gap-1 border-b border-line px-4 pt-3">
        {TABS.map((t) => (
          <button
            key={t}
            data-testid={`dash-tab-${t.toLowerCase()}`}
            onClick={() => setTab(t)}
            className={`relative rounded-t-lg px-3 py-2 font-sans text-xs font-medium transition-colors ${
              tab === t ? "text-forest" : "text-stone hover:text-ink"
            }`}
          >
            {t}
            {tab === t && (
              <motion.span layoutId="dash-tab" className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-forest" />
            )}
          </button>
        ))}
      </div>

      <div className="p-4 sm:p-5">
        {tab === "Overview" && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}
            className="grid grid-cols-2 gap-3"
          >
            <div className="col-span-2 rounded-2xl border border-line bg-parchment/60 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.18em] text-gold">Property Status</p>
                  <p className="mt-1 font-serif text-2xl font-semibold text-ink">Secured & Healthy</p>
                </div>
                <span className="grid h-11 w-11 place-items-center rounded-full bg-forest/10 text-forest"><CheckCircle2 className="h-6 w-6" /></span>
              </div>
              <div className="mt-3 flex items-center gap-2 text-[11px] text-stone">
                <MapPin className="h-3.5 w-3.5 text-forest" /> Villa · Whitefield, Bengaluru
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-white p-4">
              <div className="flex items-center gap-2 text-stone"><Clock className="h-4 w-4 text-forest" /><span className="font-sans text-[11px]">Latest Inspection</span></div>
              <p className="mt-2 font-serif text-lg font-semibold text-ink">Today, 10:42</p>
              <p className="font-sans text-[11px] text-stone">Geo-tagged · 24 photos</p>
            </div>

            <div className="rounded-2xl border border-line bg-white p-4">
              <div className="flex items-center gap-2 text-stone"><TrendingUp className="h-4 w-4 text-forest" /><span className="font-sans text-[11px]">Care Score</span></div>
              <p className="mt-2 font-serif text-lg font-semibold text-ink">98<span className="text-sm text-stone">/100</span></p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-parchment">
                <motion.div initial={{ width: 0 }} animate={{ width: "98%" }} transition={{ duration: 1.2, delay: 1, ease: easeLux }} className="h-full rounded-full bg-forest" />
              </div>
            </div>

            <div className="col-span-2 flex items-center justify-between rounded-2xl border border-line bg-white p-3">
              <div className="flex -space-x-2">
                {[IMAGES.exterior, IMAGES.drone, IMAGES.engineer].map((imageKey, i) => (
                  <SiteImage
                    key={i}
                    imageKey={imageKey}
                    alt="Recent property visual"
                    compact
                    className="h-11 w-11 rounded-lg border-2 border-white object-cover"
                  />
                ))}
                <span className="grid h-11 w-11 place-items-center rounded-lg border-2 border-white bg-parchment text-[11px] font-semibold text-stone">+21</span>
              </div>
              <span className="flex items-center gap-1.5 font-sans text-[11px] font-medium text-forest"><ImageIcon className="h-4 w-4" /> Recent Images</span>
            </div>
          </motion.div>
        )}

        {tab === "Timeline" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }} className="space-y-4 py-1">
            {[
              { t: "Monthly inspection completed", s: "Today · 10:42", done: true },
              { t: "Water tank cleaned & sealed", s: "Yesterday", done: true },
              { t: "Boundary wall verified — no encroachment", s: "3 days ago", done: true },
              { t: "Property tax paid & filed", s: "1 week ago", done: true },
            ].map((e, i) => (
              <div key={i} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-forest/10 text-forest"><CheckCircle2 className="h-4 w-4" /></span>
                  {i < 3 && <span className="mt-1 h-6 w-px bg-line" />}
                </div>
                <div>
                  <p className="font-sans text-[13px] font-medium text-ink">{e.t}</p>
                  <p className="font-sans text-[11px] text-stone">{e.s}</p>
                </div>
              </div>
            ))}
          </motion.div>
        )}

        {tab === "Documents" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }} className="space-y-2.5">
            {[
              { n: "Inspection Report — July.pdf", s: "2.4 MB" },
              { n: "Property Tax Receipt.pdf", s: "480 KB" },
              { n: "Tenancy Agreement.pdf", s: "1.1 MB" },
              { n: "Boundary Survey.pdf", s: "3.2 MB" },
            ].map((d, i) => (
              <div key={i} className="flex items-center justify-between rounded-xl border border-line bg-white px-3.5 py-3">
                <div className="flex items-center gap-3">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-gold/15 text-gold"><FileText className="h-4 w-4" /></span>
                  <span className="font-sans text-[13px] text-ink">{d.n}</span>
                </div>
                <span className="font-sans text-[11px] text-stone">{d.s}</span>
              </div>
            ))}
          </motion.div>
        )}
      </div>

      {/* floating notification */}
      <motion.div
        initial={{ opacity: 0, x: 30, y: 10 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ delay: 1.4, duration: 0.8, ease: easeLux }}
        className="absolute -bottom-6 -left-4 hidden items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 shadow-[0_20px_40px_-15px_rgba(0,0,0,0.2)] sm:flex"
      >
        <span className="grid h-9 w-9 place-items-center rounded-full bg-forest text-white"><Bell className="h-4 w-4" /></span>
        <div>
          <p className="font-sans text-[12px] font-semibold text-ink">New report available</p>
          <p className="font-sans text-[11px] text-stone">Your property was inspected today</p>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.6, duration: 0.8, ease: easeLux }}
        className="absolute -right-4 -top-5 hidden items-center gap-2 rounded-full border border-line bg-white px-3.5 py-2 shadow-[0_20px_40px_-15px_rgba(0,0,0,0.2)] md:flex"
      >
        <Camera className="h-4 w-4 text-gold" />
        <span className="font-sans text-[11px] font-medium text-ink">24 new photos</span>
      </motion.div>
    </motion.div>
  );
}
