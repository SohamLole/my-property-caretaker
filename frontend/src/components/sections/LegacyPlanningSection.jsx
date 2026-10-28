import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, FileSignature, Landmark } from "lucide-react";
import { Reveal, stagger, staggerItem } from "@/components/Reveal";
import SiteImage from "@/components/SiteImage";
import { IMAGES } from "@/data/content";

const LEGACY_SERVICES = [
  {
    icon: FileSignature,
    image: IMAGES.serviceWillPlanning,
    eyebrow: "Will Planning",
    title: "Create a clear will. Carry it through with care.",
    intro: "A confidential, lawyer-led process designed to turn your intentions into a properly documented and executable plan.",
    points: [
      "Family, asset and succession-planning consultation",
      "Advocate-led drafting, review and revisions",
      "Signing, witness and registration coordination where applicable",
      "Secure records and future probate or estate-administration support",
    ],
  },
  {
    icon: Landmark,
    image: IMAGES.servicePrivateTrusts,
    eyebrow: "Private Trusts",
    title: "Structure lasting support for the people who matter.",
    intro: "We bring the legal, administrative and property workstreams together so a private trust can operate as intended.",
    points: [
      "Purpose, beneficiary, trustee and asset-mapping support",
      "Advocate-led trust deed and execution formalities",
      "Coordination of property and asset settlement into the trust",
      "Documented execution of approved beneficiary benefits",
    ],
  },
];

export default function LegacyPlanningSection() {
  return (
    <section className="bg-ivory pt-16 pb-10 md:pt-20 md:pb-12 lg:pt-28 lg:pb-14" data-testid="legacy-planning-section">
      <div className="container-lux">
        <div className="grid items-end gap-8 lg:grid-cols-[1fr_0.8fr]">
          <div>
            <Reveal className="mb-5"><span className="eyebrow">Legacy & Succession</span></Reveal>
            <Reveal>
              <h2 className="h-display max-w-3xl text-4xl md:text-5xl lg:text-[3.2rem]">
                Your property plan should protect more than the present.
              </h2>
            </Reveal>
          </div>
          <Reveal delay={0.1}>
            <p className="max-w-xl font-sans text-base leading-relaxed text-stone md:text-lg">
              From the first family conversation to the execution of a will or private trust benefits,
              our property and legal team handles each agreed step with you.
            </p>
          </Reveal>
        </div>

        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-60px" }}
          className="mt-12 grid gap-6 lg:grid-cols-2"
        >
          {LEGACY_SERVICES.map((service, index) => (
            <motion.article
              key={service.eyebrow}
              variants={staggerItem}
              className="group overflow-hidden rounded-[24px] border border-line bg-white transition-shadow duration-500 hover:shadow-[0_28px_60px_-28px_rgba(30,71,53,0.35)]"
            >
              <div className="relative h-56 overflow-hidden sm:h-64">
                <SiteImage imageKey={service.image} alt="" className="h-full w-full object-cover transition-transform duration-700 motion-safe:group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-dark-forest/35 to-transparent" />
                <span className="absolute bottom-5 left-7 grid h-12 w-12 place-items-center rounded-full border border-white/30 bg-white/90 text-forest backdrop-blur-sm"><service.icon className="h-5 w-5" /></span>
                <span className="absolute right-6 top-5 font-serif text-2xl italic text-white/90">0{index + 1}</span>
              </div>
              <div className="p-7 md:p-10">
                <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">{service.eyebrow}</p>
                <h3 className="mt-3 max-w-xl font-serif text-3xl font-semibold leading-tight text-ink">{service.title}</h3>
                <p className="mt-4 font-sans text-sm leading-relaxed text-stone">{service.intro}</p>
                <ul className="mt-7 space-y-4">
                  {service.points.map((point) => (
                    <li key={point} className="flex items-start gap-3 font-sans text-sm leading-relaxed text-ink/80">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </motion.article>
          ))}
        </motion.div>

        <Reveal className="mt-10 flex flex-col items-start justify-between gap-5 rounded-[22px] bg-dark-forest px-7 py-7 text-white md:flex-row md:items-center md:px-10">
          <div>
            <p className="font-serif text-2xl font-semibold">Start with a private, no-obligation conversation.</p>
            <p className="mt-1 font-sans text-sm leading-relaxed text-white/65">Tell us what you want to protect and who you want to provide for.</p>
          </div>
          <Link to="/book" className="inline-flex shrink-0 items-center gap-2 rounded-full bg-gold px-6 py-3 font-sans text-sm font-medium text-dark-forest transition-transform hover:-translate-y-0.5">
            Discuss your plan <ArrowRight className="h-4 w-4" />
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
