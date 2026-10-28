import React, { useRef } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion, useScroll } from "framer-motion";
import {
  ArrowRight, ArrowUpRight, CalendarCheck, Camera, Check, CheckCircle2,
  ClipboardCheck, FileSignature, Home, MapPin, MessageCircle, Repeat,
  Scale, Send, ShieldCheck, Wrench,
} from "lucide-react";
import SectionHeader from "@/components/sections/SectionHeader";
import { Reveal } from "@/components/Reveal";
import { STEPS } from "@/data/content";

const ease = [0.22, 1, 0.36, 1];

function IllustratedSheet({ children, className = "", reducedMotion, delay = 0 }) {
  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 22, rotate: -2 }}
      whileInView={{ opacity: 1, y: 0, rotate: 0 }}
      viewport={{ once: true, amount: 0.35 }}
      transition={{ duration: reducedMotion ? 0 : 0.7, delay, ease }}
      className={`rounded-[18px] border border-line bg-white shadow-[0_20px_45px_-24px_rgba(30,71,53,0.35)] ${className}`}
    >
      {children}
    </motion.div>
  );
}

function ProcessIllustration({ scene, reducedMotion }) {
  return (
    <div aria-hidden="true" className="relative flex min-h-[290px] items-center justify-center overflow-hidden rounded-[26px] border border-line bg-[#ebe5d9] p-5 sm:min-h-[320px]">
      <div className="absolute -right-16 -top-20 h-60 w-60 rounded-full border border-gold/25" />
      <div className="absolute -right-4 -top-8 h-44 w-44 rounded-full border border-gold/20" />
      <div className="absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-white/35 blur-2xl" />
      <span className="absolute left-5 top-5 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] text-dark-forest/50">The process</span>

      {scene === "enquiry" && (
        <div className="relative w-full max-w-[300px]">
          <IllustratedSheet className="p-5 sm:p-6" reducedMotion={reducedMotion}>
            <div className="flex items-center justify-between border-b border-line pb-3">
              <span className="font-serif text-xl font-semibold text-ink">Your enquiry</span>
              <MessageCircle className="h-5 w-5 text-forest" />
            </div>
            <div className="mt-4 space-y-3">
              <div className="rounded-lg bg-parchment px-3 py-2 font-sans text-[11px] text-stone">Property or family need</div>
              <div className="rounded-lg bg-parchment px-3 py-2 font-sans text-[11px] text-stone">Location and contact details</div>
            </div>
            <div className="mt-5 flex items-center justify-center gap-2 rounded-full bg-forest px-4 py-2 font-sans text-xs font-medium text-white">
              Start the conversation <Send className="h-3.5 w-3.5" />
            </div>
          </IllustratedSheet>
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, scale: 0.7, y: 14 }}
            whileInView={{ opacity: 1, scale: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: reducedMotion ? 0 : 0.5, delay: 0.45, ease }}
            className="absolute -right-3 -top-7 flex items-center gap-2 rounded-full bg-dark-forest px-3 py-2 font-sans text-[10px] font-medium text-white shadow-lg"
          >
            <Check className="h-3.5 w-3.5 text-gold" /> Received
          </motion.div>
        </div>
      )}

      {scene === "assessment" && (
        <div className="relative flex h-56 w-full max-w-[310px] items-center justify-center">
          <IllustratedSheet className="relative grid h-48 w-48 place-items-center border-dashed border-forest/40 bg-white/80" reducedMotion={reducedMotion}>
            <div className="text-center">
              <Home className="mx-auto h-16 w-16 text-forest" strokeWidth={1.25} />
              <span className="mt-2 block font-sans text-[10px] font-semibold uppercase tracking-[0.14em] text-stone">Starting point</span>
            </div>
            <span className="absolute -left-4 top-7 grid h-9 w-9 place-items-center rounded-full bg-gold text-white shadow-md"><MapPin className="h-4 w-4" /></span>
            <span className="absolute -right-4 bottom-8 grid h-9 w-9 place-items-center rounded-full bg-forest text-white shadow-md"><Camera className="h-4 w-4" /></span>
          </IllustratedSheet>
          <IllustratedSheet className="absolute -bottom-3 -right-1 w-36 p-3 sm:right-0" reducedMotion={reducedMotion} delay={0.18}>
            <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.12em] text-forest">Assessment</p>
            <p className="mt-2 flex items-center gap-1.5 font-sans text-[10px] text-stone"><Check className="h-3 w-3 text-forest" /> Condition</p>
            <p className="mt-1 flex items-center gap-1.5 font-sans text-[10px] text-stone"><Check className="h-3 w-3 text-forest" /> Priorities</p>
          </IllustratedSheet>
        </div>
      )}

      {scene === "plan" && (
        <div className="relative w-full max-w-[290px]">
          <IllustratedSheet className="p-5 sm:p-6" reducedMotion={reducedMotion}>
            <div className="flex items-center justify-between">
              <span className="font-serif text-xl font-semibold text-ink">Your proposed plan</span>
              <FileSignature className="h-5 w-5 text-forest" />
            </div>
            <div className="mt-5 space-y-2.5">
              {["Scope of work", "Schedule", "Pricing and terms"].map((line) => (
                <div key={line} className="flex items-center gap-2.5 border-b border-line pb-2.5 font-sans text-[11px] text-stone">
                  <CheckCircle2 className="h-3.5 w-3.5 text-forest" /> {line}
                </div>
              ))}
            </div>
            <div className="mt-5 flex items-center justify-between rounded-lg bg-parchment px-3 py-2 font-sans text-[10px] font-medium text-forest">
              Review before we begin <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </IllustratedSheet>
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, scale: 0.7, rotate: 12 }}
            whileInView={{ opacity: 1, scale: 1, rotate: -8 }}
            viewport={{ once: true }}
            transition={{ duration: reducedMotion ? 0 : 0.55, delay: 0.4, ease }}
            className="absolute -right-3 -top-6 grid h-16 w-16 place-items-center rounded-full border-2 border-gold bg-ivory font-sans text-[10px] font-bold uppercase tracking-[0.08em] text-forest shadow-md"
          >
            Approve
          </motion.div>
        </div>
      )}

      {scene === "action" && (
        <div className="relative w-full max-w-[310px]">
          <IllustratedSheet className="p-4" reducedMotion={reducedMotion}>
            <div className="flex items-center gap-3 border-b border-line pb-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-forest text-white"><CalendarCheck className="h-5 w-5" /></span>
              <div>
                <p className="font-serif text-lg font-semibold leading-none text-ink">Work begins</p>
                <p className="mt-1 font-sans text-[10px] text-stone">According to your approved scope</p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-parchment p-3">
                <div className="grid h-8 w-8 place-items-center rounded-full bg-forest/10 text-forest"><Wrench className="h-4 w-4" /></div>
                <p className="mt-2 font-sans text-[10px] font-semibold text-ink">Property care</p>
                <p className="mt-1 font-sans text-[9px] leading-4 text-stone">Visits and upkeep</p>
              </div>
              <div className="rounded-xl bg-parchment p-3">
                <div className="grid h-8 w-8 place-items-center rounded-full bg-gold/15 text-forest"><Scale className="h-4 w-4" /></div>
                <p className="mt-2 font-sans text-[10px] font-semibold text-ink">Legal & legacy</p>
                <p className="mt-1 font-sans text-[9px] leading-4 text-stone">Advocate led work</p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-line px-3 py-2 font-sans text-[10px] text-stone">
              <ShieldCheck className="h-4 w-4 text-forest" /> Decisions sent for your approval
            </div>
          </IllustratedSheet>
        </div>
      )}

      {scene === "report" && (
        <div className="relative w-full max-w-[300px]">
          <IllustratedSheet className="p-4 sm:p-5" reducedMotion={reducedMotion}>
            <div className="flex items-center justify-between border-b border-line pb-3">
              <span className="font-serif text-xl font-semibold text-ink">Your updates</span>
              <span className="rounded-full bg-forest/10 px-2 py-1 font-sans text-[9px] font-semibold text-forest">Latest visit</span>
            </div>
            <div className="mt-4 flex gap-2">
              <div className="grid h-16 flex-1 place-items-center rounded-lg bg-parchment text-forest"><Camera className="h-6 w-6" /></div>
              <div className="grid h-16 flex-1 place-items-center rounded-lg bg-parchment text-forest"><Home className="h-6 w-6" /></div>
              <div className="grid h-16 flex-1 place-items-center rounded-lg bg-parchment text-forest"><ClipboardCheck className="h-6 w-6" /></div>
            </div>
            <div className="mt-4 space-y-2">
              <div className="h-2 w-full rounded-full bg-line" />
              <div className="h-2 w-4/5 rounded-full bg-line" />
            </div>
            <p className="mt-4 flex items-center gap-2 font-sans text-[10px] font-medium text-forest"><CheckCircle2 className="h-4 w-4" /> Visit documented</p>
          </IllustratedSheet>
          <motion.span
            initial={reducedMotion ? false : { opacity: 0, x: 12 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: reducedMotion ? 0 : 0.5, delay: 0.35, ease }}
            className="absolute -bottom-5 -right-3 rounded-full bg-dark-forest px-3 py-2 font-sans text-[10px] font-medium text-white shadow-lg"
          >
            Update ready
          </motion.span>
        </div>
      )}

      {scene === "review" && (
        <div className="relative flex h-56 w-full max-w-[300px] items-center justify-center">
          <motion.div
            animate={reducedMotion ? undefined : { rotate: 360 }}
            transition={reducedMotion ? undefined : { duration: 28, ease: "linear", repeat: Infinity }}
            className="absolute h-52 w-52 rounded-full border-2 border-dashed border-gold/70"
          />
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: reducedMotion ? 0 : 0.7, ease }}
            className="relative grid h-40 w-40 place-items-center rounded-full border border-forest/20 bg-white text-center shadow-[0_20px_45px_-24px_rgba(30,71,53,0.35)]"
          >
            <div>
              <Repeat className="mx-auto h-8 w-8 text-forest" />
              <p className="mt-2 font-serif text-xl font-semibold text-ink">Review</p>
              <p className="font-sans text-[10px] text-stone">Adjust. Continue.</p>
            </div>
          </motion.div>
          <span className="absolute -right-1 top-5 grid h-10 w-10 place-items-center rounded-full bg-forest text-white shadow-md"><Check className="h-5 w-5" /></span>
          <span className="absolute -left-1 bottom-6 grid h-10 w-10 place-items-center rounded-full bg-gold text-white shadow-md"><CalendarCheck className="h-5 w-5" /></span>
        </div>
      )}
    </div>
  );
}

export default function ProcessJourney() {
  const timelineRef = useRef(null);
  const reducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: timelineRef, offset: ["start center", "end center"] });

  return (
    <section data-testid="how-it-works" className="bg-ivory py-16 md:py-20 lg:py-28">
      <div className="container-lux">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <SectionHeader
            eyebrow="The Process"
            lines={["A clear path,", "step by step."]}
            intro="Each stage has a purpose, an action and something tangible for you to review. Follow the line to see how your request becomes an active plan."
          />
          <Reveal className="flex items-center gap-3 font-sans text-xs font-semibold uppercase tracking-[0.16em] text-stone lg:pb-2">
            <span className="h-px w-10 bg-gold" /> Scroll to follow the journey
          </Reveal>
        </div>

        <div ref={timelineRef} className="relative mt-14 md:mt-20">
          <div className="absolute bottom-12 left-5 top-5 w-px bg-line md:left-10" aria-hidden="true" />
          <motion.div
            style={reducedMotion ? undefined : { scaleY: scrollYProgress }}
            className="absolute bottom-12 left-5 top-5 w-px origin-top bg-forest md:left-10"
            aria-hidden="true"
          />
          <ol className="relative space-y-12 md:space-y-20">
            {STEPS.map((step, index) => (
              <motion.li
                key={step.title}
                initial={reducedMotion ? false : { opacity: 0, y: 35 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: reducedMotion ? 0 : 0.75, ease }}
                className="grid grid-cols-[40px_minmax(0,1fr)] gap-x-5 gap-y-6 border-b border-line pb-12 last:border-0 last:pb-0 md:grid-cols-[80px_minmax(0,1fr)_minmax(280px,0.95fr)] md:gap-x-8 md:pb-20"
              >
                <span className="relative z-10 grid h-10 w-10 place-items-center rounded-full border-2 border-forest bg-ivory font-serif text-lg font-semibold text-forest shadow-[0_0_0_6px_#F8F6F2] md:ml-5">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="md:pt-1">
                  <span className="flex items-center gap-2 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">
                    <step.icon aria-hidden="true" className="h-4 w-4" /> Step {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3 className="mt-4 max-w-xl font-serif text-3xl font-semibold leading-tight text-ink sm:text-4xl">{step.title}</h3>
                  <p className="mt-4 max-w-xl font-sans text-sm leading-7 text-stone sm:text-base">{step.desc}</p>
                  <div className="mt-7 max-w-xl space-y-4 border-t border-line pt-5">
                    <div className="grid gap-1 sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-4">
                      <span className="font-sans text-[10px] font-semibold uppercase tracking-[0.16em] text-forest">You</span>
                      <p className="font-sans text-sm leading-6 text-ink/80">{step.yours}</p>
                    </div>
                    <div className="grid gap-1 sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-4">
                      <span className="font-sans text-[10px] font-semibold uppercase tracking-[0.16em] text-forest">Our team</span>
                      <p className="font-sans text-sm leading-6 text-ink/80">{step.ours}</p>
                    </div>
                  </div>
                  <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-gold/35 bg-gold/10 px-4 py-2 font-sans text-xs font-medium text-forest">
                    <CheckCircle2 aria-hidden="true" className="h-4 w-4" /> You receive: {step.outcome}
                  </div>
                </div>
                <div className="col-start-2 md:col-start-3 md:row-start-1">
                  <ProcessIllustration scene={step.scene} reducedMotion={reducedMotion} />
                </div>
              </motion.li>
            ))}
          </ol>
        </div>

        <Reveal className="mt-16 flex flex-col gap-5 rounded-[24px] bg-dark-forest px-7 py-8 text-white md:flex-row md:items-center md:justify-between md:px-10">
          <div>
            <p className="font-serif text-2xl font-semibold md:text-3xl">Ready to start with your own plan?</p>
            <p className="mt-2 max-w-2xl font-sans text-sm leading-6 text-white/70">Tell us what needs attention. We will help identify the next practical step.</p>
          </div>
          <Link to="/book" className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full bg-gold px-6 py-3 font-sans text-sm font-medium text-dark-forest transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
            Book consultation <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
