import React from "react";
import { Camera, FileBarChart, Clock, Bell, Images, ShieldCheck } from "lucide-react";
import SectionHeader from "@/components/sections/SectionHeader";
import { Reveal } from "@/components/Reveal";
import DashboardPreview from "@/components/DashboardPreview";

const FEATURES = [
  { icon: FileBarChart, title: "Inspection Reports", desc: "Structured, professional reports after every visit." },
  { icon: Images, title: "Photos & Media", desc: "Time-stamped, geo-tagged imagery of your property." },
  { icon: Clock, title: "Living Timeline", desc: "A complete chronology of every action taken." },
  { icon: Bell, title: "Notifications", desc: "Instant alerts the moment anything needs attention." },
];

export default function TechPlatform() {
  return (
    <section data-testid="tech-platform" className="bg-dark-forest py-24 text-ivory md:py-32 lg:py-40">
      <div className="container-lux">
        <div className="max-w-3xl">
          <Reveal className="mb-5 flex items-center gap-3">
            <span className="font-serif text-lg italic text-gold">04</span>
            <span className="eyebrow">The Technology Platform (to be implemented)</span>
          </Reveal>
          <Reveal>
            <h2 className="font-serif text-4xl font-semibold leading-[1.05] tracking-tight md:text-5xl lg:text-[3.4rem]">
              Your property, in your pocket — <span className="italic text-gold">wherever you are.</span>
            </h2>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="mt-6 font-sans text-lg leading-relaxed text-ivory/70">
              Every inspection, document, photograph and update flows into one elegant owner
              dashboard. Transparent, always current, and built to feel effortless.
            </p>
          </Reveal>
        </div>

        <div className="mt-12 grid items-center gap-14 lg:grid-cols-[1fr_1.1fr]">
          <div className="grid gap-5 sm:grid-cols-2">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={i * 0.08}>
                <div className="rounded-[20px] border border-white/10 bg-white/[0.04] p-6 backdrop-blur-sm transition-colors duration-500 hover:border-gold/40">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-gold/15 text-gold">
                    <f.icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-5 font-serif text-xl font-semibold text-white">{f.title}</h3>
                  <p className="mt-2 font-sans text-sm leading-relaxed text-ivory/60">{f.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>

          <Reveal delay={0.15}>
            <div className="relative">
              <div className="pointer-events-none absolute -inset-6 rounded-[32px] bg-gold/10 blur-2xl" />
              <div className="relative">
                <DashboardPreview />
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
