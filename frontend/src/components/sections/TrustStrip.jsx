import React from "react";
import Marquee from "react-fast-marquee";
import { Reveal } from "@/components/Reveal";
import { TRUST_STATS } from "@/data/content";

const MARQUEE_WORDS = ["Protect", "Monitor", "Manage", "Represent", "Inspect", "Report", "Maintain", "Secure"];

export default function TrustStrip() {
  return (
    <section data-testid="trust-strip" className="border-y border-line bg-parchment">
      {/* editorial marquee */}
      <div className="border-b border-line py-6">
        <Marquee speed={40} gradient={false} autoFill>
          {MARQUEE_WORDS.map((w, i) => (
            <span key={i} className="mx-8 flex items-center gap-8">
              <span className="font-serif text-3xl italic text-ink/25 md:text-4xl">{w}</span>
              <span className="h-1.5 w-1.5 rounded-full bg-gold" />
            </span>
          ))}
        </Marquee>
      </div>

      {/* stats */}
      <div className="container-lux grid grid-cols-2 gap-8 py-14 md:grid-cols-4 md:py-16">
        {TRUST_STATS.map((s, i) => (
          <Reveal key={s.label} delay={i * 0.08} className="text-center md:text-left">
            <p className="font-serif text-4xl font-semibold text-forest md:text-5xl">{s.value}</p>
            <p className="mt-2 font-sans text-xs uppercase tracking-[0.16em] text-stone">{s.label}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
