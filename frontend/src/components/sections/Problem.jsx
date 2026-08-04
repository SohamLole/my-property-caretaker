import React from "react";
import { motion } from "framer-motion";
import SectionHeader from "@/components/sections/SectionHeader";
import { stagger, staggerItem } from "@/components/Reveal";
import { PROBLEMS } from "@/data/content";

export default function Problem() {
  return (
    <section data-testid="problem-section" className="bg-ivory py-16 md:py-20 lg:py-28">
      <div className="container-lux">
        <SectionHeader
          chapter="01"
          eyebrow="The Risk of Absence"
          lines={["What happens when nobody", "looks after your property?"]}
          intro="An unattended property is never truly still. Left alone, small oversights compound into serious loss — legally, financially and structurally."
        />

        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-60px" }}
          className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {PROBLEMS.map((p) => (
            <motion.div
              key={p.title}
              variants={staggerItem}
              className="group rounded-[20px] border border-line bg-white p-7 transition-[transform,box-shadow,border-color] duration-500 hover:-translate-y-2 hover:border-forest/30 hover:shadow-[0_24px_50px_-24px_rgba(30,71,53,0.35)]"
            >
              <span className="grid h-12 w-12 place-items-center rounded-full bg-parchment text-forest transition-colors duration-500 group-hover:bg-forest group-hover:text-white">
                <p.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-6 font-serif text-xl font-semibold text-ink">{p.title}</h3>
              <p className="mt-2 font-sans text-sm leading-relaxed text-stone">{p.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
