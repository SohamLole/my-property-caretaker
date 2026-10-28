import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import SectionHeader from "@/components/sections/SectionHeader";
import { Reveal, stagger, staggerItem } from "@/components/Reveal";
import { WHY_US } from "@/data/content";
import WhyUsStory from "@/components/sections/WhyUsStory";

export default function WhyChooseUsSection({ variant = "home" }) {
  if (variant === "full") return <WhyUsStory />;

  const items = variant === "home" ? WHY_US.slice(0, 3) : WHY_US;
  return (
    <section data-testid="why-choose-us" className={`${variant === "home" ? "bg-parchment" : "bg-ivory"} py-16 md:py-20 lg:py-28`}>
      <div className="container-lux">
        <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-end">
          <SectionHeader
            chapter="07"
            eyebrow="Why Choose Us"
            lines={["The rare blend of", "builder and litigator"]}
            intro="Most agencies do one thing. We combine construction mastery, legal foresight and disciplined technology into a single, accountable partnership."
          />
          {variant === "home" && (
            <Reveal>
              <Link to="/why-choose-us" className="btn-ghost group whitespace-nowrap">
                Why owners choose us
                <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </Reveal>
          )}
        </div>

        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-60px" }}
          className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3"
        >
          {items.map((w) => (
            <motion.div
              key={w.title}
              variants={staggerItem}
              className="group relative overflow-hidden rounded-[22px] border border-line bg-white p-8 transition-[transform,box-shadow] duration-500 hover:-translate-y-2 hover:shadow-[0_28px_60px_-28px_rgba(30,71,53,0.35)]"
            >
              <span className="absolute right-6 top-6 font-serif text-5xl italic text-line transition-colors duration-500 group-hover:text-gold/40">
                &rsquo;&rsquo;
              </span>
              <span className="grid h-12 w-12 place-items-center rounded-full bg-forest/8 text-forest">
                <w.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-6 font-serif text-2xl font-semibold text-ink">{w.title}</h3>
              <p className="mt-3 font-sans text-sm leading-relaxed text-stone">{w.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
