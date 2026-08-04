import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight, ArrowRight } from "lucide-react";
import SiteImage from "@/components/SiteImage";
import SectionHeader from "@/components/sections/SectionHeader";
import { Reveal, stagger, staggerItem } from "@/components/Reveal";
import { SERVICES } from "@/data/content";

// variant: "home" (simple list of services, no images/desc) or "full" (rich cards with images)
export default function ServicesSection({ variant = "home" }) {
  const isHome = variant === "home";
  return (
    <section data-testid="services-section" className={`${isHome ? "bg-ivory" : "bg-parchment"} py-16 md:py-20 lg:py-28`}>
      <div className="container-lux">
        <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-end">
          <SectionHeader
            chapter="03"
            eyebrow="What We Do"
            lines={["A complete circle", "of stewardship"]}
            intro="Six disciplines, one accountable partner — each delivered by trained professionals and documented in full."
          />
          {isHome && (
            <Reveal>
              <Link to="/services" className="btn-ghost group whitespace-nowrap">
                All services
                <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </Reveal>
          )}
        </div>

        {isHome ? (
          <motion.ul
            variants={stagger}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-60px" }}
            className="mt-12 grid gap-x-10 gap-y-0 border-t border-line sm:grid-cols-2"
          >
            {SERVICES.map((s) => (
              <motion.li key={s.title} variants={staggerItem}>
                <Link
                  to="/services"
                  className="group flex items-center justify-between gap-4 border-b border-line py-6 transition-colors"
                >
                  <span className="flex items-center gap-4">
                    <span className="grid h-11 w-11 place-items-center rounded-full bg-parchment text-forest transition-colors duration-500 group-hover:bg-forest group-hover:text-white">
                      <s.icon className="h-5 w-5" />
                    </span>
                    <span className="font-serif text-2xl font-semibold text-ink transition-colors duration-300 group-hover:text-forest">
                      {s.title}
                    </span>
                  </span>
                  <ArrowRight className="h-5 w-5 -translate-x-2 text-forest opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100" />
                </Link>
              </motion.li>
            ))}
          </motion.ul>
        ) : (
          <motion.div
            variants={stagger}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-60px" }}
            className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3"
          >
            {SERVICES.map((s) => (
              <motion.article
                key={s.title}
                variants={staggerItem}
                className="group overflow-hidden rounded-[24px] border border-line bg-white transition-[transform,box-shadow] duration-500 hover:-translate-y-2 hover:shadow-[0_28px_60px_-28px_rgba(30,71,53,0.4)]"
              >
                <div className="relative h-52 overflow-hidden">
                  <SiteImage
                    imageKey={s.image}
                    alt={s.title}
                    className="h-full w-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-dark-forest/50 via-transparent to-transparent" />
                  <span className="absolute left-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white/90 text-forest backdrop-blur-sm">
                    <s.icon className="h-5 w-5" />
                  </span>
                </div>
                <div className="p-7">
                  <h3 className="font-serif text-2xl font-semibold text-ink">{s.title}</h3>
                  <p className="mt-3 font-sans text-sm leading-relaxed text-stone">{s.desc}</p>
                </div>
              </motion.article>
            ))}
          </motion.div>
        )}
      </div>
    </section>
  );
}
