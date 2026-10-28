import React, { useRef } from "react";
import { Link } from "react-router-dom";
import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import SiteImage from "@/components/SiteImage";
import { Reveal, MaskedHeadingInView } from "@/components/Reveal";
import { IMAGES } from "@/data/content";

const POINTS = [
  "A single, accountable local representative for your property",
  "Trained field engineers conducting geo-tagged inspections",
  "Lawyer-coordinated support for disputes, wills and private trusts",
  "Every action documented and delivered to your dashboard",
];

export default function Solution() {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const scale = useTransform(scrollYProgress, [0, 1], [1.15, 1]);

  return (
    <section ref={ref} data-testid="solution-section" className="bg-parchment py-16 md:py-20 lg:py-28">
      <div className="container-lux grid items-center gap-14 lg:grid-cols-2">
        {/* image with spotlight/clipped frame + parallax scale */}
        <Reveal className="order-2 lg:order-1">
          <div className="relative overflow-hidden rounded-[24px] border border-line shadow-[0_30px_70px_-30px_rgba(0,0,0,0.3)]">
            <motion.div
              style={{ scale }}
              className="h-[420px] w-full md:h-[540px]"
            >
              <SiteImage
                imageKey={IMAGES.exterior}
                alt="A premium property under trusted stewardship"
                className="h-full w-full object-cover"
              />
            </motion.div>
            <div className="absolute inset-0 bg-gradient-to-t from-dark-forest/40 to-transparent" />
            <div className="absolute bottom-6 left-6 rounded-2xl border border-white/20 bg-white/85 px-5 py-4 backdrop-blur-md">
              <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">Under Stewardship</p>
              <p className="mt-1 font-serif text-lg font-semibold text-ink">Represented. Protected. Reported.</p>
            </div>
          </div>
        </Reveal>

        <div className="order-1 lg:order-2">
          <Reveal className="mb-5"><span className="eyebrow">02 — The Solution</span></Reveal>
          <h2 className="h-display text-4xl md:text-5xl lg:text-[3.2rem]">
            <MaskedHeadingInView lines={["Your trusted", "local representative", "for every property"]} />
          </h2>
          <Reveal delay={0.1}>
            <p className="mt-6 max-w-xl font-sans text-lg leading-relaxed text-stone">
              My Property Caretaker stands in your place. We hold the keys, walk the boundaries,
              meet the tenants, file the paperwork and answer for your property — so distance never
              becomes vulnerability.
            </p>
          </Reveal>

          <div className="mt-8 space-y-4">
            {POINTS.map((p, i) => (
              <Reveal key={i} delay={0.15 + i * 0.08} className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-forest" />
                <span className="font-sans text-base text-ink/85">{p}</span>
              </Reveal>
            ))}
          </div>

          <Reveal delay={0.4}>
            <Link to="/why-choose-us" className="btn-ghost mt-10 group">
              Why owners choose us
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
