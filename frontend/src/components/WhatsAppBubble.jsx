import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { PROPERTY_TYPES } from "@/data/content";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { WHATSAPP_NUMBER_E164 } from "@/config/site";

function buildWhatsAppUrl(values) {
  const message = [
    "Hello My Property Caretaker, I want to book a property assessment.",
    "",
    `Full Name: ${values.name}`,
    `Phone: ${values.phone}`,
    `Email: ${values.email}`,
    `Property Location: ${values.property_location}`,
    `Property Type: ${values.property_type || "Not specified"}`,
    `Message: ${values.message || "Not provided"}`,
  ].join("\n");

  return `https://wa.me/${WHATSAPP_NUMBER_E164}?text=${encodeURIComponent(message)}`;
}

function WhatsAppIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 40 40"
      className="h-[1.7rem] w-[1.7rem]"
      fill="none"
    >
      <path
        d="M20 7.5c-6.9 0-12.5 5.45-12.5 12.16 0 2.26.64 4.37 1.84 6.19l-1.51 5.4 5.61-1.46a12.94 12.94 0 0 0 6.56 1.77c6.9 0 12.5-5.45 12.5-12.16C32.5 12.95 26.9 7.5 20 7.5Z"
        stroke="currentColor"
        strokeWidth="3.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16.64 14.2c-.27-.6-.55-.62-.81-.63h-.67c-.24 0-.64.09-.97.45-.34.36-1.29 1.24-1.29 3.03 0 1.8 1.32 3.55 1.5 3.79.19.25 2.54 3.93 6.28 5.36 3.11 1.19 3.74.96 4.42.9.68-.06 2.17-.88 2.47-1.73.3-.84.3-1.56.21-1.7-.09-.13-.34-.23-.72-.41-.37-.17-2.22-1.1-2.57-1.22-.34-.12-.58-.17-.83.18-.24.36-.95 1.21-1.17 1.45-.21.25-.43.28-.8.09-.37-.18-1.54-.54-2.94-1.75-1.08-.95-1.82-2.12-2.03-2.49-.22-.36-.03-.56.16-.74.16-.16.37-.43.56-.63.18-.21.24-.36.37-.61.12-.24.06-.45-.03-.63-.09-.18-.79-1.92-1.08-2.64Z"
        fill="currentColor"
      />
    </svg>
  );
}

export default function WhatsAppBubble() {
  const [open, setOpen] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm();

  const fieldCls =
    "w-full rounded-xl border border-line bg-white px-4 py-3 font-sans text-sm text-ink outline-none transition-colors placeholder:text-stone/60 focus:border-forest";
  const labelCls = "mb-2 block font-sans text-xs font-medium uppercase tracking-[0.12em] text-ink/70";

  const onSubmit = async (values) => {
    window.open(buildWhatsAppUrl(values), "_blank", "noopener,noreferrer");
    toast.success("WhatsApp enquiry prepared", {
      description: "We opened WhatsApp with your assessment details prefilled.",
    });
    reset();
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label="Open WhatsApp assessment form"
          className="group fixed bottom-5 right-5 z-[80]"
        >
          <span className="relative inline-flex h-[4rem] w-[4rem] items-center justify-center transition-transform duration-300 group-hover:scale-[1.04] group-hover:-translate-y-0.5">
            <span className="absolute -inset-2 rounded-full bg-[#25D366]/20 blur-xl transition-opacity duration-300 group-hover:opacity-100" />
            <span className="absolute inset-0 rounded-full bg-[linear-gradient(180deg,#27de67_0%,#25D366_58%,#1eb655_100%)] shadow-[0_18px_30px_-16px_rgba(15,77,38,0.8),0_10px_16px_-12px_rgba(0,0,0,0.4)]" />
            <span className="absolute inset-[1.5px] rounded-full border border-white/35" />
            <span className="absolute inset-[4px] rounded-full bg-[radial-gradient(circle_at_30%_24%,rgba(255,255,255,0.28),rgba(255,255,255,0.06)_32%,rgba(255,255,255,0)_55%)]" />
            <span className="absolute inset-[6px] rounded-full border border-black/8 shadow-[inset_0_2px_0_rgba(255,255,255,0.26),inset_0_-8px_12px_rgba(0,0,0,0.12)]" />
            <span className="relative z-[1] grid h-[2.65rem] w-[2.65rem] place-items-center rounded-full text-white">
              <WhatsAppIcon />
            </span>
          </span>
        </button>
      </DialogTrigger>

      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto border-line bg-ivory p-0">
        <div className="rounded-[24px] bg-white p-7 md:p-8">
          <DialogHeader>
            <p className="font-sans text-xs font-medium uppercase tracking-[0.16em] text-forest">WhatsApp Assessment</p>
            <DialogTitle className="font-serif text-3xl font-semibold text-ink">Book Property Assessment</DialogTitle>
            <DialogDescription className="font-sans text-sm leading-relaxed text-stone">
              Fill this form and we will open WhatsApp with your assessment request prefilled.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Full Name</label>
                <input
                  className={fieldCls}
                  placeholder="Your name"
                  {...register("name", { required: "Name is required" })}
                />
                {errors.name && <p className="mt-1.5 text-xs text-destructive">{errors.name.message}</p>}
              </div>
              <div>
                <label className={labelCls}>Phone</label>
                <input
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
                <label className={labelCls}>Property Location</label>
                <input
                  className={fieldCls}
                  placeholder="City / area"
                  {...register("property_location", { required: "Location is required" })}
                />
                {errors.property_location && <p className="mt-1.5 text-xs text-destructive">{errors.property_location.message}</p>}
              </div>
              <div>
                <label className={labelCls}>Property Type</label>
                <select className={fieldCls} defaultValue="" {...register("property_type")}>
                  <option value="" disabled>Select type</option>
                  {PROPERTY_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className={labelCls}>Message <span className="text-stone/60">(optional)</span></label>
              <textarea
                rows={4}
                className={`${fieldCls} resize-none`}
                placeholder="Tell us about your property and concerns"
                {...register("message")}
              />
            </div>

            <button type="submit" disabled={isSubmitting} className="btn-primary group w-full disabled:opacity-60">
              {isSubmitting ? "Opening WhatsApp..." : "Continue to WhatsApp"}
              {!isSubmitting && <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />}
            </button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
