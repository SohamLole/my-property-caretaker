import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Quote, ArrowLeft, ArrowRight } from "lucide-react";
import SectionHeader from "@/components/sections/SectionHeader";
import { TESTIMONIALS } from "@/data/content";

export default function Testimonials() {
  const [i, setI] = useState(0);
  const t = TESTIMONIALS[i];
  const go = (dir) => setI((p) => (p + dir + TESTIMONIALS.length) % TESTIMONIALS.length);

  return (
    <section data-testid="testimonials" className="bg-ivory py-16 md:py-20 lg:py-28">
      <div className="container-lux">
        <SectionHeader chapter="06" eyebrow="In Their Words" lines={["Trusted with what", "matters most"]} />

        <div className="relative mt-14 overflow-hidden rounded-[28px] border border-line bg-white p-8 md:p-16">
          <Quote className="h-12 w-12 text-gold/40" />
          <AnimatePresence mode="wait">
            <motion.blockquote
              key={i}
              initial={{ opacity: 0, y: 24, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -24, filter: "blur(6px)" }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="mt-6"
              data-testid="testimonial-quote"
            >
              <p className="font-serif text-2xl leading-snug text-ink md:text-4xl md:leading-[1.25]">
                &ldquo;{t.quote}&rdquo;
              </p>
              <footer className="mt-8 flex items-center gap-4">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-forest font-serif text-lg text-white">
                  {t.name.charAt(0)}
                </span>
                <div>
                  <p className="font-sans text-sm font-semibold text-ink">{t.name}</p>
                  <p className="font-sans text-xs uppercase tracking-[0.14em] text-stone">{t.role}</p>
                </div>
              </footer>
            </motion.blockquote>
          </AnimatePresence>

          <div className="mt-12 flex items-center justify-between">
            <div className="flex gap-2">
              {TESTIMONIALS.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setI(idx)}
                  data-testid={`testimonial-dot-${idx}`}
                  className={`h-1.5 rounded-full transition-all duration-300 ${idx === i ? "w-8 bg-forest" : "w-2 bg-line"}`}
                  aria-label={`Testimonial ${idx + 1}`}
                />
              ))}
            </div>
            <div className="flex gap-3">
              <button onClick={() => go(-1)} data-testid="testimonial-prev" className="grid h-11 w-11 place-items-center rounded-full border border-line text-ink transition-colors hover:border-forest hover:text-forest">
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button onClick={() => go(1)} data-testid="testimonial-next" className="grid h-11 w-11 place-items-center rounded-full border border-line text-ink transition-colors hover:border-forest hover:text-forest">
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
