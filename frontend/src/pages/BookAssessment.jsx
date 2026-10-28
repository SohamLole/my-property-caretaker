import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { motion } from "framer-motion";
import { CheckCircle2, ShieldCheck, Clock, Phone, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import PageHero from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import api, { formatApiError } from "@/lib/api";
import { PROPERTY_TYPES } from "@/data/content";
import { CONTACT_EMAIL, WHATSAPP_NUMBER_E164 } from "@/config/site";

const PROMISES = [
  { icon: Clock, text: "We respond within one business day" },
  { icon: ShieldCheck, text: "No obligation, complete transparency" },
  { icon: Phone, text: "A tailored next-step plan after our review" },
];

function buildConsultationWhatsAppUrl(values) {
  const message = [
    "New consultation request for My Property Caretaker",
    "",
    `Name: ${values.name}`,
    `Phone: ${values.phone}`,
    `Email: ${values.email}`,
    `Primary Property / Asset Location: ${values.property_location}`,
    `Service / Property Type: ${values.property_type || "Not specified"}`,
    `Message: ${values.message || "Not provided"}`,
  ].join("\n");

  return `https://wa.me/${WHATSAPP_NUMBER_E164}?text=${encodeURIComponent(message)}`;
}

export default function BookAssessment() {
  const [done, setDone] = useState(false);
  const [whatsAppUrl, setWhatsAppUrl] = useState("");
  const {
    register, handleSubmit, reset, formState: { errors, isSubmitting },
  } = useForm();

  const onSubmit = async (values) => {
    const nextWhatsAppUrl = buildConsultationWhatsAppUrl(values);
    try {
      await api.post("/leads", values);
      setWhatsAppUrl(nextWhatsAppUrl);
      setDone(true);
      reset();
      const whatsappWindow = window.open(nextWhatsAppUrl, "_blank", "noopener,noreferrer");
      toast.success("Consultation request received", {
        description: whatsappWindow
          ? "The email notification was submitted and WhatsApp is ready for you to tap Send."
          : "The email notification was submitted. Use the WhatsApp button to send the same details.",
      });
    } catch (e) {
      toast.error("Something went wrong", { description: formatApiError(e.response?.data?.detail) });
    }
  };

  const fieldCls =
    "w-full rounded-xl border border-line bg-white px-4 py-3 font-sans text-sm text-ink outline-none transition-colors placeholder:text-stone/60 focus:border-forest";
  const labelCls = "mb-2 block font-sans text-xs font-medium uppercase tracking-[0.12em] text-ink/70";

  return (
    <div data-testid="book-page">
      <PageHero
        eyebrow="Book a Consultation"
        lines={["Protect the present", "and plan what comes next"]}
        intro="Tell us about your property, will or private-trust needs. We'll understand your concerns and prepare a clear next-step plan."
      />

      <section className="bg-parchment py-20 md:py-28">
        <div className="container-lux grid gap-14 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <Reveal>
              <h2 className="font-serif text-3xl font-semibold text-ink">What happens next</h2>
              <p className="mt-4 font-sans text-base leading-relaxed text-stone">
                A dedicated steward reviews your request personally. There is never any pressure —
                only a clear understanding of how we can protect what matters to you.
              </p>
            </Reveal>
            <div className="mt-10 space-y-5">
              {PROMISES.map((p, i) => (
                <Reveal key={i} delay={i * 0.08} className="flex items-center gap-4">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-white text-forest shadow-[0_6px_18px_rgba(0,0,0,0.05)]">
                    <p.icon className="h-5 w-5" />
                  </span>
                  <span className="font-sans text-base text-ink/85">{p.text}</span>
                </Reveal>
              ))}
            </div>
          </div>

          <Reveal delay={0.1}>
            <div className="card-lux p-7 md:p-10">
              {done ? (
                <motion.div
                  data-testid="book-success"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col items-center py-16 text-center"
                >
                  <span className="grid h-16 w-16 place-items-center rounded-full bg-forest/10 text-forest">
                    <CheckCircle2 className="h-8 w-8" />
                  </span>
                  <h3 className="mt-6 font-serif text-3xl font-semibold text-ink">Thank you</h3>
                  <p className="mt-3 max-w-sm font-sans text-base text-stone">
                    Your consultation request has been recorded and an email notification has been queued
                    for {CONTACT_EMAIL}. WhatsApp has been prepared with the same details; please tap Send
                    there to complete delivery.
                  </p>
                  <div className="mt-8 flex flex-wrap justify-center gap-3">
                    {whatsAppUrl && (
                      <a
                        href={whatsAppUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-primary"
                        data-testid="book-send-whatsapp"
                      >
                        Send on WhatsApp
                        <ArrowRight className="h-4 w-4" />
                      </a>
                    )}
                    <button onClick={() => setDone(false)} className="btn-ghost" data-testid="book-another">
                      Submit another request
                    </button>
                  </div>
                </motion.div>
              ) : (
                <form onSubmit={handleSubmit(onSubmit)} data-testid="book-form" className="space-y-5">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label className={labelCls}>Full Name</label>
                      <input
                        data-testid="book-name"
                        className={fieldCls}
                        placeholder="Your name"
                        {...register("name", { required: "Name is required" })}
                      />
                      {errors.name && <p className="mt-1.5 text-xs text-destructive">{errors.name.message}</p>}
                    </div>
                    <div>
                      <label className={labelCls}>Phone</label>
                      <input
                        data-testid="book-phone"
                        className={fieldCls}
                        placeholder="+91 ..."
                        {...register("phone", { required: "Phone is required" })}
                      />
                      {errors.phone && <p className="mt-1.5 text-xs text-destructive">{errors.phone.message}</p>}
                    </div>
                  </div>

                  <div>
                    <label className={labelCls}>Email</label>
                    <input
                      data-testid="book-email"
                      type="email"
                      className={fieldCls}
                      placeholder="you@email.com"
                      {...register("email", {
                        required: "Email is required",
                        pattern: { value: /^[^@\s]+@[^@\s]+\.[^@\s]+$/, message: "Enter a valid email" },
                      })}
                    />
                    {errors.email && <p className="mt-1.5 text-xs text-destructive">{errors.email.message}</p>}
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label className={labelCls}>Primary Property / Asset Location</label>
                      <input
                        data-testid="book-location"
                        className={fieldCls}
                        placeholder="City / area"
                        {...register("property_location", { required: "Location is required" })}
                      />
                      {errors.property_location && <p className="mt-1.5 text-xs text-destructive">{errors.property_location.message}</p>}
                    </div>
                    <div>
                      <label className={labelCls}>Service / Property Type</label>
                      <select data-testid="book-type" className={fieldCls} defaultValue="" {...register("property_type")}>
                        <option value="" disabled>Select type</option>
                        {PROPERTY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className={labelCls}>Message <span className="text-stone/60">(optional)</span></label>
                    <textarea
                      data-testid="book-message"
                      rows={4}
                      className={`${fieldCls} resize-none`}
                      placeholder="Tell us about your property, family goals or concerns"
                      {...register("message")}
                    />
                  </div>

                  <button type="submit" disabled={isSubmitting} data-testid="book-submit" className="btn-primary group w-full disabled:opacity-60">
                    {isSubmitting ? "Sending…" : "Submit Consultation"}
                    {!isSubmitting && <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />}
                  </button>
                </form>
              )}
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
