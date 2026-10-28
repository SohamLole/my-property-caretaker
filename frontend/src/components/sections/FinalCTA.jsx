import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import SiteImage from "@/components/SiteImage";
import { MaskedHeadingInView, Reveal } from "@/components/Reveal";
import { IMAGES } from "@/data/content";

export default function FinalCTA() {
  return (
    <section data-testid="final-cta" className="relative overflow-hidden bg-dark-forest py-20 text-ivory md:py-28">
      <motion.div
        initial={{ scale: 1.2 }}
        whileInView={{ scale: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}
        className="absolute inset-0 opacity-15"
      >
        <SiteImage imageKey={IMAGES.drone} className="h-full w-full object-cover" />
      </motion.div>
      <div className="absolute inset-0 bg-dark-forest/60" />

      <div className="container-lux relative text-center">
        <Reveal className="mb-6"><span className="eyebrow">Begin Your Stewardship</span></Reveal>
        <h2 className="mx-auto max-w-4xl font-serif text-4xl font-semibold leading-[1.05] tracking-tight md:text-6xl lg:text-7xl">
          <MaskedHeadingInView lines={["Let us watch over", <span key="2" className="italic text-gold">what you cannot.</span>]} />
        </h2>
        <Reveal delay={0.15}>
          <p className="mx-auto mt-7 max-w-2xl font-sans text-lg leading-relaxed text-ivory/70">
            Book an initial consultation. We&rsquo;ll listen, understand your property and family priorities,
            and prepare a clear next-step plan — no obligation, complete transparency.
          </p>
        </Reveal>
        <Reveal delay={0.25}>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link to="/book" data-testid="final-cta-book" className="group inline-flex items-center justify-center gap-2 rounded-full bg-gold px-8 py-4 font-sans text-sm font-medium text-dark-forest transition-transform duration-300 hover:-translate-y-0.5">
              Book Consultation
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
            <Link to="/services" className="inline-flex items-center justify-center gap-2 rounded-full border border-white/25 px-8 py-4 font-sans text-sm font-medium text-white transition-colors duration-300 hover:bg-white/10">
              Explore Services
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
