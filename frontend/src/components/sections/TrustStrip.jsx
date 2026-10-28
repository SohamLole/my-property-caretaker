import React from "react";
import Marquee from "react-fast-marquee";

const MARQUEE_WORDS = ["Protect", "Monitor", "Manage", "Represent", "Inspect", "Report", "Maintain", "Secure"];

export default function TrustStrip() {
  return (
    <section data-testid="trust-strip" className="border-y border-line bg-parchment">
      <div className="py-6">
        <Marquee speed={40} gradient={false} autoFill>
          {MARQUEE_WORDS.map((word, index) => (
            <span key={`${word}-${index}`} className="mx-8 flex items-center gap-8">
              <span className="font-serif text-3xl italic text-ink/25 md:text-4xl">{word}</span>
              <span className="h-1.5 w-1.5 rounded-full bg-gold" />
            </span>
          ))}
        </Marquee>
      </div>
    </section>
  );
}
