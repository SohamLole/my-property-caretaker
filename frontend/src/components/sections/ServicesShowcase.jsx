import React from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import SiteImage from "@/components/SiteImage";
import SectionHeader from "@/components/sections/SectionHeader";
import { Reveal } from "@/components/Reveal";
import { SERVICES } from "@/data/content";

const serviceByName = Object.fromEntries(SERVICES.map((service) => [service.title, service]));

const chapters = [
  { number: "01", label: "Protect & monitor", intro: "Know what is happening at your property, even when you are away." },
  { number: "02", label: "Manage & maintain", intro: "Keep daily responsibilities moving with one accountable point of contact." },
  { number: "03", label: "Legal & legacy", intro: "Coordinate the property, documents and professionals involved in what comes next." },
];

function Entrance({ children, className = "", delay = 0, reducedMotion }) {
  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: reducedMotion ? 0 : 0.75, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function ChapterHeader({ chapter }) {
  return (
    <div className="mb-7 flex flex-col gap-3 border-t border-line pt-6 lg:flex-row lg:items-end lg:justify-between">
      <div className="flex items-baseline gap-4">
        <span className="font-serif text-2xl italic text-gold">{chapter.number}</span>
        <h3 className="font-serif text-3xl font-semibold text-ink sm:text-4xl">{chapter.label}</h3>
      </div>
      <p className="max-w-sm font-sans text-sm leading-6 text-stone">{chapter.intro}</p>
    </div>
  );
}

function FeaturedService({ service, eyebrow = "Signature service" }) {
  return (
    <article className="group relative flex min-h-[440px] flex-col justify-between overflow-hidden rounded-[28px] bg-dark-forest p-7 text-white sm:p-9 lg:h-full lg:min-h-[525px]">
      <SiteImage imageKey={service.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-75 transition-transform duration-700 motion-safe:group-hover:scale-105" />
      <div className="absolute inset-0 bg-gradient-to-t from-dark-forest via-dark-forest/45 to-dark-forest/25" />
      <div className="relative z-10 flex items-start justify-between gap-4">
        <span className="font-sans text-[10px] font-semibold uppercase tracking-[0.2em] text-white/80">{eyebrow}</span>
        <span className="grid h-11 w-11 place-items-center rounded-full border border-white/25 bg-white/10 backdrop-blur-sm"><service.icon className="h-5 w-5" /></span>
      </div>
      <div className="relative z-10 max-w-lg">
        <h4 className="font-serif text-4xl font-semibold leading-tight sm:text-5xl">{service.title}</h4>
        <p className="mt-4 max-w-md font-sans text-sm leading-7 text-white/80 sm:text-base">{service.desc}</p>
        <Link to="/book" className="mt-7 inline-flex items-center gap-2 border-b border-gold pb-2 font-sans text-sm font-medium text-white transition-colors hover:text-gold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
          Discuss this service <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </div>
    </article>
  );
}

function CompactService({ service }) {
  return (
    <article className="group grid h-full min-h-[220px] overflow-hidden rounded-[24px] border border-line bg-white sm:grid-cols-[38%_minmax(0,1fr)]">
      <div className="relative h-44 overflow-hidden sm:h-full">
        <SiteImage imageKey={service.image} alt="" className="h-full w-full object-cover transition-transform duration-700 motion-safe:group-hover:scale-105" />
        <div className="absolute inset-0 bg-dark-forest/10" />
      </div>
      <div className="flex flex-col p-6">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-parchment text-forest"><service.icon className="h-4 w-4" /></span>
        <h4 className="mt-4 font-serif text-2xl font-semibold leading-tight text-ink">{service.title}</h4>
        <p className="mt-2 font-sans text-xs leading-6 text-stone sm:text-sm">{service.desc}</p>
        <Link to="/book" className="mt-auto inline-flex w-fit items-center gap-2 pt-4 font-sans text-xs font-semibold text-forest hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest">
          Enquire <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </div>
    </article>
  );
}

function PropertyService({ service }) {
  return (
    <article className="group h-full overflow-hidden rounded-[26px] border border-line bg-white">
      <div className="relative h-60 overflow-hidden sm:h-72">
        <SiteImage imageKey={service.image} alt="" className="h-full w-full object-cover transition-transform duration-700 motion-safe:group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-dark-forest/35 to-transparent" />
        <span className="absolute bottom-5 left-6 grid h-12 w-12 place-items-center rounded-full border border-white/30 bg-white/90 text-forest backdrop-blur-sm"><service.icon className="h-5 w-5" /></span>
      </div>
      <div className="flex min-h-[235px] flex-col p-7 sm:p-8">
        <h4 className="font-serif text-3xl font-semibold text-ink">{service.title}</h4>
        <p className="mt-3 max-w-lg font-sans text-sm leading-7 text-stone">{service.desc}</p>
        <Link to="/book" className="mt-auto inline-flex w-fit items-center gap-2 pt-5 font-sans text-sm font-medium text-forest hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest">
          Talk to us <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </div>
    </article>
  );
}

export default function ServicesShowcase() {
  const reducedMotion = useReducedMotion();
  const protect = [serviceByName["Vacant Property Care"], serviceByName.Security, serviceByName["Plot Monitoring"]];
  const manage = [serviceByName["Rental Management"], serviceByName.Maintenance];
  const legacy = [
    serviceByName["Legal Coordination"],
    serviceByName["Will Creation & Execution"],
    serviceByName["Private Trust Creation & Benefits Execution"],
    serviceByName["Guardianship & Representation"],
  ];

  return (
    <section data-testid="services-section" className="bg-parchment py-16 md:py-20 lg:py-28">
      <div className="container-lux">
        <SectionHeader
          eyebrow="What We Do"
          lines={["Every property has", "a different story."]}
          intro="Explore the practical support we coordinate, from regular care and rental oversight to legal and legacy matters."
        />

        <div className="mt-14 space-y-16 md:space-y-24">
          <div>
            <Entrance reducedMotion={reducedMotion}><ChapterHeader chapter={chapters[0]} /></Entrance>
            <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
              <Entrance reducedMotion={reducedMotion} className="h-full"><FeaturedService service={protect[0]} /></Entrance>
              <div className="grid gap-5 lg:grid-rows-2">
                {protect.slice(1).map((service, index) => (
                  <Entrance key={service.title} reducedMotion={reducedMotion} delay={index * 0.1} className="h-full"><CompactService service={service} /></Entrance>
                ))}
              </div>
            </div>
          </div>

          <div>
            <Entrance reducedMotion={reducedMotion}><ChapterHeader chapter={chapters[1]} /></Entrance>
            <div className="grid gap-5 md:grid-cols-2">
              {manage.map((service, index) => (
                <Entrance key={service.title} reducedMotion={reducedMotion} delay={index * 0.12} className="h-full"><PropertyService service={service} /></Entrance>
              ))}
            </div>
          </div>

          <div>
            <Entrance reducedMotion={reducedMotion}><ChapterHeader chapter={chapters[2]} /></Entrance>
            <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
              <Entrance reducedMotion={reducedMotion} className="h-full"><FeaturedService service={legacy[0]} eyebrow="Legal coordination" /></Entrance>
              <div className="grid gap-5 lg:grid-rows-2">
                {legacy.slice(1, 3).map((service, index) => (
                  <Entrance key={service.title} reducedMotion={reducedMotion} delay={index * 0.1} className="h-full"><CompactService service={service} /></Entrance>
                ))}
              </div>
            </div>
            <Entrance reducedMotion={reducedMotion} className="mt-5"><CompactService service={legacy[3]} /></Entrance>
          </div>
        </div>
      </div>
    </section>
  );
}
