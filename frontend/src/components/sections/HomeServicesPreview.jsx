import React from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import SectionHeader from "@/components/sections/SectionHeader";
import { Reveal } from "@/components/Reveal";
import { SERVICES } from "@/data/content";

const groups = [
  { number: "01", label: "Protect & monitor", names: ["Vacant Property Care", "Security", "Plot Monitoring"] },
  { number: "02", label: "Manage & maintain", names: ["Rental Management", "Maintenance"] },
  { number: "03", label: "Legal & legacy", names: ["Legal Coordination", "Will Creation & Execution", "Private Trust Creation & Benefits Execution", "Guardianship & Representation"] },
];

const serviceByName = Object.fromEntries(SERVICES.map((service) => [service.title, service]));

export default function HomeServicesPreview() {
  const reducedMotion = useReducedMotion();

  return (
    <section data-testid="services-section" className="bg-ivory py-16 md:py-20 lg:py-28">
      <div className="container-lux">
        <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-end">
          <SectionHeader
            chapter="03"
            eyebrow="What We Do"
            lines={["A complete circle", "of stewardship"]}
            intro="Property care, legal coordination and legacy planning, delivered through one accountable relationship."
          />
          <Reveal>
            <Link to="/services" className="btn-ghost group whitespace-nowrap">
              All services <ArrowUpRight aria-hidden="true" className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </Reveal>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-3 lg:gap-10">
          {groups.map((group, index) => (
            <motion.div
              key={group.label}
              initial={reducedMotion ? false : { opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: reducedMotion ? 0 : 0.7, delay: index * 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="border-t-2 border-gold pt-5"
            >
              <div className="mb-5 flex items-baseline gap-3">
                <span className="font-serif text-xl italic text-gold">{group.number}</span>
                <h3 className="font-serif text-2xl font-semibold text-ink">{group.label}</h3>
              </div>
              <ul className="border-t border-line">
                {group.names.map((name) => {
                  const service = serviceByName[name];
                  return (
                    <li key={name}>
                      <Link to="/services" className="group flex min-h-[76px] items-center gap-3 border-b border-line py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-parchment text-forest transition-colors duration-300 group-hover:bg-forest group-hover:text-white"><service.icon aria-hidden="true" className="h-4 w-4" /></span>
                        <span className="min-w-0 flex-1 font-sans text-sm font-medium leading-5 text-ink transition-colors group-hover:text-forest">{name}</span>
                        <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-forest transition-transform duration-300 motion-safe:group-hover:translate-x-1" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
