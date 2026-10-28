import React from "react";

const MARQUEE_WORDS = ["Protect", "Monitor", "Manage", "Represent", "Inspect", "Report", "Maintain", "Secure"];

function Words({ duplicate = false }) {
  return (
    <div className="trust-strip-group" aria-hidden={duplicate ? "true" : undefined}>
      {MARQUEE_WORDS.map((word) => (
        <span key={word} className="mx-8 flex shrink-0 items-center gap-8">
          <span className="font-serif text-3xl italic text-ink/25 md:text-4xl">{word}</span>
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
        </span>
      ))}
    </div>
  );
}

export default function TrustStrip() {
  return (
    <section data-testid="trust-strip" className="border-y border-line bg-parchment">
      <div className="overflow-hidden py-6">
        <div className="trust-strip-track">
          <Words />
          <Words duplicate />
        </div>
      </div>
    </section>
  );
}
