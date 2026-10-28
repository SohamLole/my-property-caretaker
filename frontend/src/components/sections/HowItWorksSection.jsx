import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import SectionHeader from "@/components/sections/SectionHeader";
import { Reveal, stagger, staggerItem } from "@/components/Reveal";
import { STEPS } from "@/data/content";
import ProcessJourney from "@/components/sections/ProcessJourney";

export default function HowItWorksSection({ variant = "home" }) {
  if (variant === "full") return <ProcessJourney />;

  const isHome = variant === "home";
  return (
    <section data-testid="how-it-works" className={`${isHome ? "bg-parchment" : "bg-ivory"} py-16 md:py-20 lg:py-28`}>
      <div className="container-lux">
        <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-end">
          <SectionHeader
            chapter="05"
            eyebrow="How It Works"
            lines={["From first call", "to continuous care"]}
            intro="Six clear stages take your request from the first conversation to an agreed plan, documented work and ongoing review."
          />
          {isHome && (
            <Reveal>
              <Link to="/how-it-works" className="btn-ghost group whitespace-nowrap">
                Full process
                <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </Reveal>
          )}
        </div>

        {isHome ? (
          <motion.ol
            variants={stagger}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-60px" }}
            className="mt-12 grid gap-x-10 gap-y-0 border-t border-line md:grid-cols-2"
          >
            {STEPS.map((s, i) => (
              <motion.li
                key={s.title}
                variants={staggerItem}
                className="group flex items-center gap-5 border-b border-line py-5"
              >
                <span className="font-serif text-3xl font-semibold text-line transition-colors duration-500 group-hover:text-gold">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="font-serif text-2xl font-semibold text-ink">{s.title}</span>
              </motion.li>
            ))}
          </motion.ol>
        ) : (
          <motion.ol
            variants={stagger}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-60px" }}
            className="mt-12 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3"
          >
            {STEPS.map((s, i) => (
              <motion.li key={s.title} variants={staggerItem} className="group relative">
                <div className="flex items-center gap-4">
                  <span className="font-serif text-4xl font-semibold text-line transition-colors duration-500 group-hover:text-gold">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="h-px flex-1 bg-line" />
                  <span className="grid h-12 w-12 place-items-center rounded-full border border-line bg-white text-forest transition-colors duration-500 group-hover:bg-forest group-hover:text-white">
                    <s.icon className="h-5 w-5" />
                  </span>
                </div>
                <h3 className="mt-6 font-serif text-2xl font-semibold text-ink">{s.title}</h3>
                <p className="mt-2 font-sans text-sm leading-relaxed text-stone">{s.desc}</p>
              </motion.li>
            ))}
          </motion.ol>
        )}
      </div>
    </section>
  );
}
