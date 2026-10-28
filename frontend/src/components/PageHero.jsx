import React from "react";
import { motion } from "framer-motion";
import { MaskedHeading, Reveal } from "@/components/Reveal";
import SiteImage from "@/components/SiteImage";

export default function PageHero({ eyebrow, lines, intro, image }) {
  return (
    <section data-testid="page-hero" className="relative overflow-hidden pt-32 pb-14 md:pt-40 md:pb-20 paper-grain">
      <div className="pointer-events-none absolute -right-32 -top-24 h-[420px] w-[420px] rounded-full bg-forest/5 blur-3xl" />
      <div className="container-lux grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <Reveal className="mb-6"><span className="eyebrow">{eyebrow}</span></Reveal>
          <h1 className="h-display text-5xl md:text-6xl lg:text-[4.6rem]">
            <MaskedHeading lines={lines} delay={0.1} />
          </h1>
          {intro && (
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="mt-7 max-w-xl font-sans text-lg leading-relaxed text-stone"
            >
              {intro}
            </motion.p>
          )}
        </div>

        {image && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.1, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="relative overflow-hidden rounded-[24px] border border-line shadow-[0_30px_70px_-30px_rgba(0,0,0,0.3)]"
          >
            <SiteImage imageKey={image} alt="" className="h-[340px] w-full object-cover md:h-[440px]" />
            <div className="absolute inset-0 bg-gradient-to-t from-dark-forest/30 to-transparent" />
          </motion.div>
        )}
      </div>
    </section>
  );
}
