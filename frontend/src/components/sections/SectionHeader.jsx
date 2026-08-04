import React from "react";
import { Reveal, MaskedHeadingInView } from "@/components/Reveal";

// Reusable editorial section header. `lines` for masked heading, or `title` string.
export default function SectionHeader({
  eyebrow,
  lines,
  title,
  intro,
  align = "left",
  chapter,
  className = "",
}) {
  const alignCls = align === "center" ? "items-center text-center mx-auto" : "items-start text-left";
  return (
    <div className={`flex max-w-3xl flex-col ${alignCls} ${className}`}>
      {(eyebrow || chapter) && (
        <Reveal className="mb-5 flex items-center gap-3">
          {chapter && (
            <span className="font-serif text-lg italic text-gold">{chapter}</span>
          )}
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        </Reveal>
      )}
      <h2 className="h-display text-4xl md:text-5xl lg:text-[3.4rem]">
        {lines ? <MaskedHeadingInView lines={lines} /> : title}
      </h2>
      {intro && (
        <Reveal delay={0.1}>
          <p className="mt-6 font-sans text-lg leading-relaxed text-stone">{intro}</p>
        </Reveal>
      )}
    </div>
  );
}
