import React, { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Check, ChevronRight } from "lucide-react";
import SiteImage from "@/components/SiteImage";
import SectionHeader from "@/components/sections/SectionHeader";
import { Reveal } from "@/components/Reveal";
import { AUDIENCES, IMAGES } from "@/data/content";

const AUDIENCE_DETAILS = [
  {
    headline: "Close to your property, wherever you live.",
    image: IMAGES.audienceNris,
    needs: ["On-ground visits and photographic updates", "Tenancy and upkeep coordination", "A local response when something needs attention"],
    services: ["Vacant Property Care", "Rental Management", "Plot Monitoring"],
  },
  {
    headline: "A dependable presence, on your terms.",
    image: IMAGES.audienceSeniorCitizens,
    needs: ["Routine inspections without the travel", "Help arranging repairs and essential upkeep", "Clear updates for you and your family"],
    services: ["Vacant Property Care", "Maintenance", "Legal Coordination"],
  },
  {
    headline: "Keep every completed asset cared for.",
    image: IMAGES.audienceBuilders,
    needs: ["Oversight for unsold and completed units", "Regular condition checks and documentation", "Coordinated maintenance across properties"],
    services: ["Property Inspections", "Maintenance", "Security"],
  },
  {
    headline: "Reliable oversight for assets in your care.",
    image: IMAGES.audienceBanks,
    needs: ["Documented visits to acquired assets", "Condition and boundary monitoring", "Upkeep coordinated with your team"],
    services: ["Plot Monitoring", "Security", "Maintenance"],
  },
  {
    headline: "One clear view of properties across locations.",
    image: IMAGES.audienceCorporates,
    needs: ["Coordinated visits across your portfolio", "Maintenance issues tracked to resolution", "Consistent, documented reporting"],
    services: ["Property Inspections", "Maintenance", "Reporting"],
  },
  {
    headline: "Shared spaces deserve individual attention.",
    image: IMAGES.audienceHousingSocieties,
    needs: ["Planned upkeep of common areas", "Site checks and issue documentation", "Vendor and repair coordination"],
    services: ["Maintenance", "Security", "Property Inspections"],
  },
  {
    headline: "Care that follows the purpose of your trust.",
    image: IMAGES.audienceTrusts,
    needs: ["Lawyer-led trust planning and documentation", "Stewardship of trust property", "Documented support for approved benefits"],
    services: ["Private Trusts", "Legal Coordination", "Property Care"],
  },
  {
    headline: "Protect what your family passes forward.",
    image: IMAGES.audienceFamilies,
    needs: ["Care for ancestral and inherited property", "Lawyer-led will and succession coordination", "A practical plan for the next generation"],
    services: ["Will Planning", "Legal Coordination", "Vacant Property Care"],
  },
];

export default function AudienceExplorer() {
  const [activeIndex, setActiveIndex] = useState(0);
  const reducedMotion = useReducedMotion();
  const audience = AUDIENCES[activeIndex];
  const detail = AUDIENCE_DETAILS[activeIndex];
  const count = String(activeIndex + 1).padStart(2, "0");

  return (
    <section data-testid="who-we-serve" className="overflow-hidden bg-parchment py-16 md:py-20 lg:py-28">
      <div className="container-lux">
        <div className="flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
          <SectionHeader
            eyebrow="Find Your Fit"
            lines={["Different lives.", "Thoughtful care for each."]}
            intro="Choose the perspective closest to yours to see how we can help protect the property and people you care about."
          />
          <Reveal className="flex items-center gap-3 font-sans text-xs font-medium uppercase tracking-[0.16em] text-stone lg:pb-2">
            <span className="h-px w-10 bg-gold" /> Select an audience below
          </Reveal>
        </div>

        <div className="mt-12 grid items-stretch gap-5 lg:grid-cols-[minmax(260px,0.75fr)_minmax(0,1.6fr)] lg:gap-7">
          <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-1" role="group" aria-label="Select who we serve">
            {AUDIENCES.map((item, index) => {
              const selected = activeIndex === index;
              return (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  aria-pressed={selected}
                  aria-controls="audience-detail"
                  data-testid={`audience-select-${index}`}
                  className={`group relative flex min-h-[72px] items-center gap-3 overflow-hidden rounded-2xl border px-3 py-3 text-left transition-[background-color,border-color,color,box-shadow] duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest sm:px-5 lg:min-h-[74px] ${
                    selected
                      ? "border-dark-forest bg-dark-forest text-white shadow-[0_14px_30px_-18px_rgba(30,71,53,0.85)]"
                      : "border-line bg-white/75 text-ink hover:border-forest/40 hover:bg-white"
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="audience-rail"
                      transition={{ duration: reducedMotion ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-gold"
                    />
                  )}
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-colors sm:h-11 sm:w-11 ${selected ? "bg-white/10 text-gold" : "bg-parchment text-forest group-hover:bg-forest/10"}`}>
                    <item.icon aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1 font-sans text-xs font-semibold leading-snug sm:text-sm">{item.title}</span>
                  <ChevronRight aria-hidden="true" className={`hidden h-4 w-4 shrink-0 transition-transform sm:block ${selected ? "text-gold" : "text-stone/40 group-hover:translate-x-1 group-hover:text-forest"}`} />
                </button>
              );
            })}
          </div>

          <div id="audience-detail" className="relative flex min-h-[610px] flex-col overflow-hidden rounded-[28px] bg-dark-forest text-white shadow-[0_28px_65px_-40px_rgba(30,71,53,0.8)]" data-testid="audience-detail">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={audience.title}
                initial={reducedMotion ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: reducedMotion ? 0 : 0.38, ease: [0.22, 1, 0.36, 1] }}
                className="relative flex min-h-[540px] flex-1 flex-col"
              >
                <div className="relative h-56 shrink-0 overflow-hidden sm:h-64 md:absolute md:inset-y-0 md:right-0 md:h-full md:w-[58%]">
                  <SiteImage imageKey={detail.image} alt="" className="h-full w-full object-cover opacity-70" />
                  <div className="absolute inset-0 bg-dark-forest/15 md:bg-gradient-to-r md:from-dark-forest md:via-dark-forest/45 md:to-dark-forest/10" />
                </div>
                <div className="pointer-events-none absolute -bottom-24 -left-24 hidden h-64 w-64 rounded-full border border-white/10 md:block" />
                <div className="relative z-10 flex flex-1 flex-col p-7 sm:p-9 md:max-w-[76%] md:p-12 lg:max-w-[74%]">
                  <div className="flex items-center gap-3 font-sans text-[10px] font-semibold uppercase tracking-[0.22em] text-gold">
                    <span className="h-px w-9 bg-gold" /> Who we serve <span className="text-white/40">/ {count}</span>
                  </div>
                  <span className="mt-9 grid h-14 w-14 place-items-center rounded-2xl border border-white/20 bg-white/10 text-gold backdrop-blur-sm">
                    <audience.icon aria-hidden="true" className="h-7 w-7" />
                  </span>
                  <h3 className="mt-6 font-serif text-4xl font-semibold leading-[1.05] sm:text-5xl">{detail.headline}</h3>
                  <p className="mt-5 max-w-lg font-sans text-sm leading-7 text-white/75 sm:text-base">{audience.desc}</p>

                  <div className="mt-8 border-t border-white/20 pt-6">
                    <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">How we support you</p>
                    <ul className="mt-4 grid gap-3">
                      {detail.needs.map((need) => (
                        <li key={need} className="flex items-start gap-3 font-sans text-sm leading-6 text-white/85">
                          <Check aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-gold" />
                          {need}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-8 flex flex-wrap gap-2" aria-label="Relevant services">
                    {detail.services.map((service) => (
                      <span key={service} className="rounded-full border border-white/20 bg-white/5 px-3 py-1.5 font-sans text-[11px] text-white/80 backdrop-blur-sm">
                        {service}
                      </span>
                    ))}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-5 border-t border-white/15 bg-dark-forest px-7 py-5 sm:px-9 md:px-12">
              <Link to="/book" className="inline-flex items-center gap-2 border-b border-gold pb-2 font-sans text-sm font-medium text-white transition-colors hover:text-gold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold">
                Discuss your needs <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={() => setActiveIndex((activeIndex + 1) % AUDIENCES.length)}
                className="inline-flex items-center gap-2 rounded-full border border-white/25 px-4 py-2 font-sans text-xs text-white/85 transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                aria-label={`Next audience: ${AUDIENCES[(activeIndex + 1) % AUDIENCES.length].title}`}
              >
                Next <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
        <span className="sr-only" aria-live="polite">Showing support for {audience.title}</span>
      </div>
    </section>
  );
}
