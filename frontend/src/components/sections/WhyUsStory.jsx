import React from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";
import SiteImage from "@/components/SiteImage";
import SectionHeader from "@/components/sections/SectionHeader";
import { Reveal } from "@/components/Reveal";
import { IMAGES, WHY_US } from "@/data/content";

const pillars = [
  {
    item: WHY_US[0],
    image: IMAGES.engineer,
    label: "Property knowledge",
    headline: "See the building as a whole.",
    meaning: "Condition, construction and upkeep inform the plan from the start.",
    note: "Condition understood",
    to: "/services",
    link: "Explore property services",
  },
  {
    item: WHY_US[1],
    image: IMAGES.legal,
    label: "Legal coordination",
    headline: "Legal thinking, part of the plan.",
    meaning: "Our lawyers work with the property team from the outset. Enrolled advocates handle legal advice, drafting and representation when needed.",
    note: "Legal work handled",
    to: "/services",
    link: "Explore legal support",
  },
  {
    item: WHY_US[3],
    image: IMAGES.drone,
    label: "Visible work",
    headline: "Follow the work from wherever you are.",
    meaning: "Visits, images and updates help you see what has happened and what needs a decision.",
    note: "Actions documented",
    to: "/how-it-works",
    link: "See the process",
  },
];

const support = [WHY_US[2], WHY_US[4], WHY_US[5]];

function StoryPillar({ pillar, index, reducedMotion }) {
  const imageOnRight = index % 2 === 1;
  return (
    <article className="grid items-center gap-8 border-t border-line py-12 md:gap-12 md:py-16 lg:grid-cols-2 lg:gap-20">
      <motion.figure
        initial={reducedMotion ? false : { opacity: 0, x: imageOnRight ? 40 : -40, scale: 0.96 }}
        whileInView={{ opacity: 1, x: 0, scale: 1 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: reducedMotion ? 0 : 0.85, ease: [0.22, 1, 0.36, 1] }}
        className={`group relative min-h-[340px] overflow-hidden rounded-[26px] bg-dark-forest sm:min-h-[440px] ${imageOnRight ? "lg:order-2" : ""}`}
      >
        <SiteImage imageKey={pillar.image} alt="" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 motion-safe:group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-dark-forest/70 via-transparent to-dark-forest/15" />
        <span className="absolute left-6 top-4 font-serif text-[7rem] leading-none text-white/20 sm:left-8 sm:text-[9rem]">0{index + 1}</span>
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: reducedMotion ? 0 : 0.55, delay: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="absolute bottom-6 left-6 flex items-center gap-3 rounded-2xl border border-white/30 bg-white/90 px-4 py-3 text-forest shadow-lg backdrop-blur-sm sm:bottom-8 sm:left-8"
        >
          <CheckCircle2 aria-hidden="true" className="h-5 w-5 shrink-0" />
          <span className="font-sans text-xs font-semibold">{pillar.note}</span>
        </motion.div>
      </motion.figure>

      <motion.div
        initial={reducedMotion ? false : { opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: reducedMotion ? 0 : 0.75, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        className={imageOnRight ? "lg:order-1" : ""}
      >
        <span className="flex items-center gap-3 font-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-forest/10 text-forest"><pillar.item.icon aria-hidden="true" className="h-5 w-5" /></span>
          {pillar.label}
        </span>
        <h3 className="mt-6 max-w-xl font-serif text-4xl font-semibold leading-[1.05] text-ink sm:text-5xl">{pillar.headline}</h3>
        <p className="mt-6 max-w-xl font-sans text-base leading-8 text-stone">{pillar.item.desc}</p>
        <div className="mt-7 max-w-xl border-l-2 border-gold pl-5">
          <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.18em] text-forest">What this means for you</p>
          <p className="mt-2 font-sans text-sm leading-7 text-ink/80">{pillar.meaning}</p>
        </div>
        <Link to={pillar.to} className="mt-8 inline-flex items-center gap-2 border-b border-forest pb-2 font-sans text-sm font-medium text-forest transition-colors hover:border-gold hover:text-dark-forest focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-forest">
          {pillar.link} <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </motion.div>
    </article>
  );
}

export default function WhyUsStory() {
  const reducedMotion = useReducedMotion();

  return (
    <section data-testid="why-choose-us" className="bg-ivory py-16 md:py-20 lg:py-28">
      <div className="container-lux">
        <SectionHeader
          eyebrow="Our Approach"
          lines={["Knowledge on the ground.", "Clarity in your hands."]}
          intro="Our builders, lawyers and property specialists work together, giving you one team and a clear record of what happens next."
        />

        <div className="mt-12 md:mt-16">
          {pillars.map((pillar, index) => (
            <StoryPillar key={pillar.label} pillar={pillar} index={index} reducedMotion={reducedMotion} />
          ))}
        </div>

        <div className="mt-8 overflow-hidden rounded-[26px] bg-dark-forest px-7 py-9 text-white sm:px-10 md:mt-12 md:py-12">
          <Reveal>
            <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">The everyday difference</p>
            <h3 className="mt-3 max-w-2xl font-serif text-3xl font-semibold leading-tight sm:text-4xl">One relationship. Clear actions at every step.</h3>
          </Reveal>
          <div className="relative mt-9 grid gap-8 border-t border-white/15 pt-8 md:grid-cols-3 md:gap-10">
            <motion.div
              initial={reducedMotion ? false : { scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true }}
              transition={{ duration: reducedMotion ? 0 : 1, ease: [0.22, 1, 0.36, 1] }}
              className="absolute left-5 right-5 top-[3.75rem] hidden h-px origin-left bg-gold/50 md:block"
              aria-hidden="true"
            />
            {support.map((item, index) => (
              <motion.div
                key={item.title}
                initial={reducedMotion ? false : { opacity: 0, y: 22 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: reducedMotion ? 0 : 0.65, delay: index * 0.12, ease: [0.22, 1, 0.36, 1] }}
                className="relative"
              >
                <span className="grid h-11 w-11 place-items-center rounded-full border border-gold/40 bg-dark-forest text-gold"><item.icon aria-hidden="true" className="h-5 w-5" /></span>
                <h4 className="mt-5 font-serif text-2xl font-semibold">{item.title}</h4>
                <p className="mt-3 max-w-sm font-sans text-sm leading-7 text-white/70">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
