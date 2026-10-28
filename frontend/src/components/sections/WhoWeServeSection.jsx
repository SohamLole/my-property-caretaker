import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import SectionHeader from "@/components/sections/SectionHeader";
import { Reveal, stagger, staggerItem } from "@/components/Reveal";
import { AUDIENCES } from "@/data/content";
import AudienceExplorer from "@/components/sections/AudienceExplorer";

export default function WhoWeServeSection({ variant = "home" }) {
  if (variant === "full") return <AudienceExplorer />;

  const items = AUDIENCES.slice(0, 4);
  return (
    <section data-testid="who-we-serve" className={`${variant === "home" ? "bg-ivory" : "bg-parchment"} py-16 md:py-20 lg:py-28`}>
      <div className="container-lux">
        <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-end">
          <SectionHeader
            chapter="06"
            eyebrow="Who We Serve"
            lines={["Trusted by those", "who cannot be there"]}
            intro="From NRIs to families and private trusts, we care for property, succession plans and beneficiary needs when you cannot always be present."
          />
          {variant === "home" && (
            <Reveal>
              <Link to="/who-we-serve" className="btn-ghost group whitespace-nowrap">
                Everyone we serve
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
          className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {items.map((a) => (
            <motion.div
              key={a.title}
              variants={staggerItem}
              className="group flex flex-col rounded-[20px] border border-line bg-white p-7 transition-[transform,box-shadow] duration-500 hover:-translate-y-2 hover:shadow-[0_24px_50px_-24px_rgba(30,71,53,0.3)]"
            >
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-parchment text-forest transition-colors duration-500 group-hover:bg-gold group-hover:text-white">
                <a.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-6 font-serif text-xl font-semibold text-ink">{a.title}</h3>
              <p className="mt-2 font-sans text-sm leading-relaxed text-stone">{a.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
