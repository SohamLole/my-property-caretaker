import React, { useEffect, useState } from "react";
import { ArrowRight, Building2, MapPin, Search, Star } from "lucide-react";
import { Link } from "react-router-dom";
import api from "@/lib/api";

const money = (value) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);

export default function PublicPGSearch() {
  const [items, setItems] = useState([]); const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ city: "", min_rating: "", sort: "name" });
  const load = async (next = filters) => { setLoading(true); try { const params = Object.fromEntries(Object.entries(next).filter(([, v]) => v)); const { data } = await api.get("/public/pgs", { params }); setItems(data); } finally { setLoading(false); } };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="min-h-screen bg-ivory pb-24 pt-32">
    <section className="container-lux"><p className="eyebrow">Find your stay</p><h1 className="mt-4 max-w-3xl font-serif text-5xl font-semibold leading-tight text-ink md:text-6xl">Managed PG accommodation, presented honestly.</h1><p className="mt-5 max-w-2xl font-sans text-base leading-7 text-stone">Request a room without creating a public tenant account. Availability and next steps are reviewed by the responsible property team.</p>
      <div className="mt-9 grid gap-3 rounded-[22px] border border-line bg-white p-4 shadow-[0_10px_30px_rgba(0,0,0,.04)] sm:grid-cols-[1fr_180px_190px_auto]">
        <label className="relative"><MapPin className="absolute left-3 top-3.5 h-4 w-4 text-stone" /><input value={filters.city} onChange={(e) => setFilters({ ...filters, city: e.target.value })} placeholder="City" className="w-full rounded-xl border border-line py-3 pl-10 pr-3 font-sans text-sm outline-none focus:border-forest" /></label>
        <select value={filters.min_rating} onChange={(e) => setFilters({ ...filters, min_rating: e.target.value })} className="rounded-xl border border-line px-3 font-sans text-sm"><option value="">Any rating</option><option value="4">4+ genuine rating</option><option value="5">5 rating</option></select>
        <select value={filters.sort} onChange={(e) => setFilters({ ...filters, sort: e.target.value })} className="rounded-xl border border-line px-3 font-sans text-sm"><option value="name">Name</option><option value="rent_asc">Lowest rent</option><option value="rating_desc">Highest genuine rating</option></select>
        <button onClick={() => load()} className="btn-primary px-5" data-testid="pg-search"><Search className="h-4 w-4" />Search</button>
      </div>
    </section>
    <section className="container-lux mt-10"><div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">{loading ? [1,2,3].map((i) => <div key={i} className="h-72 animate-pulse rounded-[24px] bg-white" />) : items.map((pg) => <article key={pg.slug} className="overflow-hidden rounded-[24px] border border-line bg-white shadow-[0_8px_30px_rgba(0,0,0,.04)]">
        <div className="flex h-36 items-end bg-gradient-to-br from-dark-forest to-forest p-6 text-white"><div><p className="text-xs uppercase tracking-wider text-white/70">{pg.ownership_type === "PARTNER" ? "Partner property" : "APNASTAY managed"}</p><h2 className="mt-2 font-serif text-3xl font-semibold">{pg.name}</h2></div></div>
        <div className="p-6"><p className="flex items-center gap-2 text-sm text-stone"><MapPin className="h-4 w-4" />{pg.area ? `${pg.area}, ` : ""}{pg.city}</p><p className="mt-4 min-h-12 font-sans text-sm leading-6 text-stone">{pg.summary}</p><div className="mt-5 flex items-end justify-between border-t border-line pt-5"><div><p className="text-xs text-stone">Starting monthly</p><p className="mt-1 font-serif text-2xl font-semibold">{pg.starting_rent ? money(pg.starting_rent) : "On request"}</p></div>{pg.review_count > 0 ? <div className="text-right"><p className="flex items-center gap-1 font-sans text-sm font-semibold"><Star className="h-4 w-4 fill-gold text-gold" />{pg.average_rating}</p><p className="mt-1 text-xs text-stone">{pg.review_count} verified</p></div> : <p className="text-xs text-stone">No verified reviews yet</p>}</div><Link to={`/pg/${pg.slug}`} className="mt-6 flex w-full items-center justify-between rounded-full bg-forest px-5 py-3 font-sans text-sm font-semibold text-white">View stay <ArrowRight className="h-4 w-4" /></Link></div>
      </article>)}</div>{!loading && items.length === 0 && <div className="rounded-[24px] border border-line bg-white py-16 text-center"><Building2 className="mx-auto h-8 w-8 text-stone" /><p className="mt-4 font-sans text-stone">No eligible public listings match these filters.</p></div>}</section>
  </div>;
}
