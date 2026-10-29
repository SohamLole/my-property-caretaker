import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Clock, LockKeyhole, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import PageHero from "@/components/PageHero";
import SiteImage from "@/components/SiteImage";
import api, { formatApiError } from "@/lib/api";
import { IMAGES, PROPERTY_TYPES, SERVICES } from "@/data/content";
import { CONTACT_EMAIL, WHATSAPP_NUMBER_E164 } from "@/config/site";

const STAGES = ["Just exploring", "I have a plan in mind", "Ready to begin", "Something needs attention now"];
const TIMELINES = ["As soon as possible", "Within a month", "Within 3 months", "No fixed date"];
const PRIORITIES = [
  "I live away from the property", "The property is vacant", "Tenant or rental matters",
  "Repairs or upkeep", "Documents or a legal matter", "Family succession",
  "Boundary or encroachment", "I am still figuring it out",
];
const CONTACT_METHODS = ["WhatsApp", "Phone call", "Email"];
const STEPS = ["Your services", "Your situation", "Your details"];

function buildConsultationWhatsAppUrl(values) {
  const message = [
    "New consultation request for My Property Caretaker", "",
    `Name: ${values.name}`, `Phone: ${values.phone}`, `Email: ${values.email}`,
    `Primary Property / Asset Location: ${values.property_location}`,
    `Property / Asset Type: ${values.property_type || "Not specified"}`,
    `Services requested: ${values.services_requested.join(", ")}`,
    `Current stage: ${values.current_stage || "Not specified"}`,
    `Preferred timing: ${values.preferred_timing || "Not specified"}`,
    `Priorities: ${values.priorities.length ? values.priorities.join(", ") : "Not specified"}`,
    `Preferred contact: ${values.preferred_contact}`,
    values.message ? `Additional details: ${values.message}` : "",
  ].join("\n");
  return `https://wa.me/${WHATSAPP_NUMBER_E164}?text=${encodeURIComponent(message)}`;
}

function ChoiceGroup({ label, choices, selected, onChange, multiple = false }) {
  return (
    <fieldset>
      <legend className="mb-3 font-sans text-sm font-semibold text-ink">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {choices.map((choice) => {
          const active = multiple ? selected.includes(choice) : selected === choice;
          return (
            <button
              key={choice}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(choice)}
              className={`rounded-full border px-4 py-2.5 text-left font-sans text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest ${
                active ? "border-forest bg-forest text-white" : "border-line bg-white text-ink/75 hover:border-forest/50 hover:text-forest"
              }`}
            >
              {choice}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function StepHeading({ number, eyebrow, title, description }) {
  return (
    <div className="mb-8">
      <p className="font-sans text-xs font-semibold uppercase tracking-[0.2em] text-gold">{number} / {eyebrow}</p>
      <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight text-ink sm:text-4xl">{title}</h2>
      <p className="mt-3 max-w-2xl font-sans text-sm leading-7 text-stone sm:text-base">{description}</p>
    </div>
  );
}

export default function BookAssessment() {
  const reducedMotion = useReducedMotion();
  const [step, setStep] = useState(1);
  const [done, setDone] = useState(false);
  const [whatsAppUrl, setWhatsAppUrl] = useState("");
  const [selectedServices, setSelectedServices] = useState([]);
  const [stage, setStage] = useState("");
  const [timeline, setTimeline] = useState("");
  const [priorities, setPriorities] = useState([]);
  const [contactMethod, setContactMethod] = useState("WhatsApp");
  const [stepError, setStepError] = useState("");
  const {
    register, handleSubmit, reset, trigger, watch,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { name: "", phone: "", email: "", property_location: "", property_type: "", message: "" } });

  const propertyType = watch("property_type");
  const propertyLocation = watch("property_location");
  const fieldCls = "w-full rounded-xl border border-line bg-white px-4 py-3.5 font-sans text-sm text-ink outline-none transition-colors placeholder:text-stone/60 focus:border-forest focus:ring-2 focus:ring-forest/10";
  const labelCls = "mb-2 block font-sans text-sm font-semibold text-ink";

  const toggleService = (title) => {
    setSelectedServices((current) => current.includes(title) ? current.filter((item) => item !== title) : [...current, title]);
    setStepError("");
  };

  const togglePriority = (choice) => {
    setPriorities((current) => current.includes(choice) ? current.filter((item) => item !== choice) : [...current, choice]);
  };

  const advanceStep = async () => {
    if (step === 1) {
      if (!selectedServices.length) {
        setStepError("Choose at least one service so we can prepare the right conversation.");
        return;
      }
      setStepError("");
      setStep(2);
      return;
    }
    if (step === 2 && await trigger(["property_location", "property_type"])) setStep(3);
  };

  const onSubmit = async (values) => {
    const payload = {
      ...values,
      message: values.message?.trim() || null,
      services_requested: selectedServices,
      current_stage: stage || null,
      preferred_timing: timeline || null,
      priorities,
      preferred_contact: contactMethod,
    };
    const nextWhatsAppUrl = buildConsultationWhatsAppUrl(payload);
    try {
      await api.post("/leads", payload);
      setWhatsAppUrl(nextWhatsAppUrl);
      setDone(true);
      setStep(1);
      reset();
      setSelectedServices([]);
      setStage("");
      setTimeline("");
      setPriorities([]);
      setContactMethod("WhatsApp");
      const whatsappWindow = window.open(nextWhatsAppUrl, "_blank", "noopener,noreferrer");
      toast.success("Consultation request received", {
        description: whatsappWindow
          ? "Your request was recorded. WhatsApp is ready for you to tap Send."
          : "Your request was recorded. Use the WhatsApp button to send the same details.",
      });
    } catch (error) {
      toast.error("We could not send your request", { description: formatApiError(error.response?.data?.detail) });
    }
  };

  return (
    <div data-testid="book-page">
      <PageHero
        eyebrow="Book a Consultation"
        lines={["Tell us what matters.", "We'll take it from there."]}
        intro="Choose the support you need and share a few details. Our team will prepare a clear next step for your property, family or legacy plan."
        image={IMAGES.mansion}
      />

      <section className="bg-parchment py-16 md:py-24">
        <div className="container-lux">
          <div className="mb-9 max-w-3xl">
            <p className="eyebrow">A more considered first conversation</p>
            <h2 className="mt-3 font-serif text-4xl font-semibold leading-tight text-ink md:text-5xl">Your needs shape the plan.</h2>
            <p className="mt-4 font-sans text-base leading-7 text-stone">Choose what applies. You can select several services, and leave the finer details for our conversation.</p>
          </div>

          <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_300px] xl:gap-10">
            <div className="overflow-hidden rounded-[28px] border border-line bg-white shadow-[0_24px_70px_-45px_rgba(20,55,38,0.3)]">
              {done ? (
                <motion.div
                  data-testid="book-success"
                  initial={reducedMotion ? false : { opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex min-h-[520px] flex-col items-center justify-center px-7 py-16 text-center sm:px-12"
                >
                  <span className="grid h-20 w-20 place-items-center rounded-full bg-forest/10 text-forest"><CheckCircle2 className="h-10 w-10" /></span>
                  <p className="mt-7 font-sans text-xs font-semibold uppercase tracking-[0.2em] text-gold">Request received</p>
                  <h3 className="mt-3 font-serif text-4xl font-semibold text-ink">We'll be in touch.</h3>
                  <p className="mt-4 max-w-md font-sans text-base leading-7 text-stone">
                    Your request has been recorded and an email notification has been queued for {CONTACT_EMAIL}. Your WhatsApp message is ready; tap Send there to share the same brief directly.
                  </p>
                  <div className="mt-8 flex flex-wrap justify-center gap-3">
                    {whatsAppUrl && <a href={whatsAppUrl} target="_blank" rel="noreferrer" className="btn-primary" data-testid="book-send-whatsapp">Send on WhatsApp <ArrowRight className="h-4 w-4" /></a>}
                    <button type="button" onClick={() => setDone(false)} className="btn-ghost" data-testid="book-another">Start another request</button>
                  </div>
                </motion.div>
              ) : (
                <form
                  data-testid="book-form"
                  onSubmit={(event) => {
                    if (step < 3) {
                      event.preventDefault();
                      advanceStep();
                    } else {
                      handleSubmit(onSubmit)(event);
                    }
                  }}
                >
                  <div className="border-b border-line bg-ivory/70 px-6 py-6 sm:px-10">
                    <div className="flex items-center justify-between gap-3">
                      {STEPS.map((label, index) => (
                        <div key={label} className="flex min-w-0 flex-1 items-center gap-3" aria-current={step === index + 1 ? "step" : undefined}>
                          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full font-sans text-sm font-semibold transition-colors ${step >= index + 1 ? "bg-forest text-white" : "border border-line bg-white text-stone"}`}>
                            {step > index + 1 ? <Check className="h-4 w-4" /> : `0${index + 1}`}
                          </span>
                          <span className={`hidden font-sans text-xs font-semibold sm:block ${step === index + 1 ? "text-forest" : "text-stone"}`}>{label}</span>
                          {index < STEPS.length - 1 && <span className="ml-auto h-px flex-1 bg-line sm:mx-2" />}
                        </div>
                      ))}
                    </div>
                    <div className="mt-5 h-1 overflow-hidden rounded-full bg-forest/10"><motion.div className="h-full rounded-full bg-gold" animate={{ width: `${(step / 3) * 100}%` }} transition={{ duration: reducedMotion ? 0 : 0.4 }} /></div>
                  </div>

                  <div className="px-6 pb-8 pt-9 sm:px-10 sm:pb-10 sm:pt-11">
                    <AnimatePresence mode="wait" initial={false}>
                      {step === 1 && (
                        <motion.div key="services" initial={reducedMotion ? false : { opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={reducedMotion ? undefined : { opacity: 0, x: -18 }} transition={{ duration: 0.25 }}>
                          <StepHeading number="01" eyebrow="Your services" title="Where should we begin?" description="Select every service that feels relevant. We will bring the right people and a joined-up plan to your first conversation." />
                          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Choose services">
                            {SERVICES.map((service) => {
                              const selected = selectedServices.includes(service.title);
                              return (
                                <motion.button
                                  key={service.title}
                                  type="button"
                                  whileHover={reducedMotion ? undefined : { y: -3 }}
                                  whileTap={reducedMotion ? undefined : { scale: 0.985 }}
                                  aria-pressed={selected}
                                  onClick={() => toggleService(service.title)}
                                  className={`group relative isolate min-h-[170px] overflow-hidden rounded-2xl border-2 text-left transition-[border-color,box-shadow] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest sm:min-h-[185px] ${selected ? "border-gold shadow-[0_12px_28px_-14px_rgba(20,55,38,0.65)]" : "border-transparent hover:border-forest/40"}`}
                                >
                                  <SiteImage imageKey={service.image} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105" />
                                  <span className="absolute inset-0 bg-gradient-to-t from-dark-forest via-dark-forest/35 to-black/10" />
                                  <span className={`absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full border transition-colors ${selected ? "border-gold bg-gold text-dark-forest" : "border-white/60 bg-black/20 text-white"}`}>{selected && <Check className="h-4 w-4" />}</span>
                                  <span className="absolute inset-x-4 bottom-4">
                                    <span className="mb-2 grid h-8 w-8 place-items-center rounded-full border border-white/30 bg-white/15 text-white backdrop-blur-sm"><service.icon className="h-4 w-4" /></span>
                                    <span className="block font-serif text-xl font-semibold leading-tight text-white">{service.title}</span>
                                  </span>
                                </motion.button>
                              );
                            })}
                          </div>
                          <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                            <p className="font-sans text-sm text-stone">Select as many as you need.</p>
                            <p className="font-sans text-sm font-semibold text-forest" aria-live="polite">{selectedServices.length} selected</p>
                          </div>
                          {stepError && <p role="alert" className="mt-3 font-sans text-sm text-destructive">{stepError}</p>}
                        </motion.div>
                      )}

                      {step === 2 && (
                        <motion.div key="context" initial={reducedMotion ? false : { opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={reducedMotion ? undefined : { opacity: 0, x: -18 }} transition={{ duration: 0.25 }} className="space-y-8">
                          <StepHeading number="02" eyebrow="Your situation" title="Give us the context." description="A few quick choices help us prepare. Only the property or asset type and location are required." />
                          <div className="grid gap-5 sm:grid-cols-2">
                            <div>
                              <label htmlFor="book-type" className={labelCls}>Property or asset type</label>
                              <select id="book-type" data-testid="book-type" className={fieldCls} {...register("property_type", { required: "Choose the closest option" })}>
                                <option value="">Choose the closest option</option>
                                {PROPERTY_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                              </select>
                              {errors.property_type && <p role="alert" className="mt-1.5 text-xs text-destructive">{errors.property_type.message}</p>}
                            </div>
                            <div>
                              <label htmlFor="book-location" className={labelCls}>Property or asset location</label>
                              <input id="book-location" data-testid="book-location" className={fieldCls} placeholder="City and area, if known" {...register("property_location", { required: "Tell us the city or area" })} />
                              {errors.property_location && <p role="alert" className="mt-1.5 text-xs text-destructive">{errors.property_location.message}</p>}
                            </div>
                          </div>
                          <ChoiceGroup label="Where are you in the process?" choices={STAGES} selected={stage} onChange={setStage} />
                          <ChoiceGroup label="When would you like to begin?" choices={TIMELINES} selected={timeline} onChange={setTimeline} />
                          <ChoiceGroup label="What is on your mind?" choices={PRIORITIES} selected={priorities} onChange={togglePriority} multiple />
                          <div>
                            <label htmlFor="book-message" className={labelCls}>Anything else we should know? <span className="font-normal text-stone">(optional)</span></label>
                            <textarea id="book-message" data-testid="book-message" rows={4} maxLength={3000} className={`${fieldCls} resize-y`} placeholder="Share your goals, concerns or a question for our team." {...register("message")} />
                          </div>
                        </motion.div>
                      )}

                      {step === 3 && (
                        <motion.div key="contact" initial={reducedMotion ? false : { opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={reducedMotion ? undefined : { opacity: 0, x: -18 }} transition={{ duration: 0.25 }} className="space-y-7">
                          <StepHeading number="03" eyebrow="Your details" title="How can we reach you?" description="We will use these details to respond to your request and arrange your first conversation." />
                          <div className="grid gap-5 sm:grid-cols-2">
                            <div>
                              <label htmlFor="book-name" className={labelCls}>Full name</label>
                              <input id="book-name" data-testid="book-name" autoComplete="name" className={fieldCls} placeholder="Your name" {...register("name", { required: "Name is required" })} />
                              {errors.name && <p role="alert" className="mt-1.5 text-xs text-destructive">{errors.name.message}</p>}
                            </div>
                            <div>
                              <label htmlFor="book-phone" className={labelCls}>Phone number</label>
                              <input id="book-phone" data-testid="book-phone" type="tel" autoComplete="tel" className={fieldCls} placeholder="Include country code if abroad" {...register("phone", { required: "Phone number is required", minLength: { value: 4, message: "Enter a valid phone number" } })} />
                              {errors.phone && <p role="alert" className="mt-1.5 text-xs text-destructive">{errors.phone.message}</p>}
                            </div>
                          </div>
                          <div>
                            <label htmlFor="book-email" className={labelCls}>Email address</label>
                            <input id="book-email" data-testid="book-email" type="email" autoComplete="email" className={fieldCls} placeholder="you@example.com" {...register("email", { required: "Email is required", pattern: { value: /^[^@\s]+@[^@\s]+\.[^@\s]+$/, message: "Enter a valid email" } })} />
                            {errors.email && <p role="alert" className="mt-1.5 text-xs text-destructive">{errors.email.message}</p>}
                          </div>
                          <ChoiceGroup label="How would you prefer we contact you?" choices={CONTACT_METHODS} selected={contactMethod} onChange={setContactMethod} />
                          <div className="rounded-2xl border border-line bg-parchment p-5 sm:p-6">
                            <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">Your brief at a glance</p>
                            <p className="mt-3 font-serif text-xl font-semibold text-ink">{selectedServices.join(" · ")}</p>
                            <p className="mt-2 font-sans text-sm leading-6 text-stone">{propertyType || "Property details pending"}{propertyLocation ? ` in ${propertyLocation}` : ""}{timeline ? ` · ${timeline}` : ""}</p>
                          </div>
                          <p className="flex items-start gap-2 font-sans text-xs leading-5 text-stone"><LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-forest" /> Your details are used to respond to this consultation request.</p>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <div className="mt-9 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-7">
                      {step > 1 ? <button type="button" onClick={() => setStep(step - 1)} className="inline-flex items-center gap-2 rounded-full px-3 py-2 font-sans text-sm font-medium text-stone transition-colors hover:text-forest"><ArrowLeft className="h-4 w-4" /> Back</button> : <p className="font-sans text-xs text-stone">Step 1 of 3</p>}
                      {step < 3 ? (
                        <button type="button" onClick={advanceStep} className="btn-primary group">Continue <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></button>
                      ) : (
                        <button type="submit" disabled={isSubmitting} data-testid="book-submit" className="btn-primary group disabled:opacity-60">{isSubmitting ? "Sending..." : "Send consultation request"}{!isSubmitting && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />}</button>
                      )}
                    </div>
                  </div>
                </form>
              )}
            </div>

            <aside className="space-y-5 lg:sticky lg:top-28">
              <div className="relative isolate min-h-[310px] overflow-hidden rounded-[26px] bg-dark-forest">
                <SiteImage imageKey={IMAGES.engineer} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-dark-forest via-dark-forest/55 to-transparent" />
                <div className="absolute inset-x-6 bottom-7 text-white">
                  <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">People behind the plan</span>
                  <p className="mt-3 font-serif text-3xl font-semibold leading-tight">Care you can see. A team you can reach.</p>
                </div>
              </div>
              <div className="rounded-[24px] border border-line bg-white p-6">
                <p className="font-serif text-2xl font-semibold text-ink">What happens next</p>
                <div className="mt-5 space-y-5">
                  <div className="flex gap-3"><Clock className="mt-0.5 h-5 w-5 shrink-0 text-forest" /><p className="font-sans text-sm leading-6 text-stone">We review your brief and respond within one business day.</p></div>
                  <div className="flex gap-3"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-forest" /><p className="font-sans text-sm leading-6 text-stone">Our property and legal team shape the right scope for your needs.</p></div>
                  <div className="flex gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-forest" /><p className="font-sans text-sm leading-6 text-stone">You receive a clear next step before any work begins.</p></div>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
