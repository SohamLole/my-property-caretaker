import React, { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { ShieldCheck, Scale, Hammer } from "lucide-react";
import { MaskedHeading } from "@/components/Reveal";
import SiteImage from "@/components/SiteImage";
import { IMAGES } from "@/data/content";

const easeLux = [0.22, 1, 0.36, 1];

const BADGES = [
  { icon: Hammer, label: "Builder-Led" },
  { icon: Scale, label: "Litigation-Backed" },
  { icon: ShieldCheck, label: "Fully Documented" },
];

export default function Hero() {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const yImg = useTransform(scrollYProgress, [0, 1], [0, 120]);
  const scaleImg = useTransform(scrollYProgress, [0, 1], [1, 1.12]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, 60]);

  return (
    <section ref={ref} data-testid="hero" className="relative flex min-h-[100svh] items-center overflow-hidden">
      {/* full-bleed background image with parallax */}
      <motion.div style={{ y: yImg, scale: scaleImg }} className="absolute inset-0 -z-10">
        <SiteImage
          imageKey={IMAGES.exterior}
          alt="A premium property under trusted stewardship"
          className="h-full w-full object-cover"
        />
      </motion.div>
      {/* legibility overlays */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-dark-forest/90 via-dark-forest/60 to-dark-forest/25" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-dark-forest/70 via-transparent to-dark-forest/30" />

      <motion.div style={{ y: textY }} className="container-lux w-full pt-28 pb-16 md:pt-32">
        <div className="max-w-3xl">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: easeLux }}
            className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 backdrop-blur-sm"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-gold" />
            <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.24em] text-ivory/90">
              Property Stewardship Services
            </span>
          </motion.div>

          <h1 className="font-serif font-semibold leading-[1.02] tracking-tight text-ivory text-5xl md:text-6xl lg:text-[5.2rem]">
            <MaskedHeading
              lines={["Protect Your Property", <span key="l2" className="italic text-gold">Even When You're Miles Away</span>]}
              delay={0.15}
            />
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: easeLux, delay: 0.7 }}
            className="mt-7 max-w-xl font-sans text-lg leading-relaxed text-ivory/80"
          >
            We become your trusted local representative — protecting, monitoring, maintaining and
            representing your property with the discipline of builders and the rigour of litigators.
            You watch over everything from a single, transparent dashboard.
          </motion.p>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1, delay: 1.1 }}
            className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4 border-t border-white/15 pt-8"
          >
            {BADGES.map((b) => (
              <div key={b.label} className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-gold backdrop-blur-sm">
                  <b.icon className="h-4 w-4" />
                </span>
                <span className="font-sans text-xs font-medium uppercase tracking-[0.14em] text-ivory/75">{b.label}</span>
              </div>
            ))}
          </motion.div>
        </div>
      </motion.div>

      {/* scroll cue */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.4, duration: 1 }}
        className="absolute bottom-8 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 md:flex"
      >
        <span className="font-sans text-[10px] uppercase tracking-[0.24em] text-ivory/60">Scroll</span>
        <span className="h-10 w-px bg-gradient-to-b from-ivory/60 to-transparent" />
      </motion.div>
    </section>
  );
}
