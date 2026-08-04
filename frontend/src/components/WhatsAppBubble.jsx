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
      viewBox="0 0 36 36"
      className="h-7 w-7"
      fill="none"
    >
      <path
        d="M18 7.25c-5.94 0-10.75 4.63-10.75 10.35 0 1.95.56 3.82 1.62 5.43l-1.32 4.71 4.91-1.28a11.08 11.08 0 0 0 5.54 1.52c5.94 0 10.75-4.63 10.75-10.35S23.94 7.25 18 7.25Z"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M15.9 12.95c-.34-.77-.7-.79-1.02-.8h-.87c-.3 0-.79.11-1.2.56-.42.45-1.6 1.55-1.6 3.75s1.64 4.33 1.87 4.63c.23.3 3.15 4.87 7.78 6.64 3.84 1.47 4.62 1.18 5.45 1.11.83-.08 2.67-1.08 3.04-2.13.38-1.05.38-1.93.27-2.11-.11-.17-.42-.28-.88-.5-.46-.23-2.75-1.37-3.18-1.52-.42-.15-.73-.22-1.03.23-.3.45-1.18 1.52-1.45 1.82-.26.3-.53.34-.99.11-.46-.23-1.91-.67-3.64-2.19-1.34-1.18-2.25-2.62-2.51-3.08-.26-.45-.03-.69.2-.9.2-.2.46-.53.68-.79.23-.26.3-.45.46-.75.15-.3.08-.56-.04-.79-.11-.22-.98-2.37-1.34-3.25Z"
        fill="currentColor"
        transform="translate(2.55 1.95) scale(0.63)"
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
          <span className="relative inline-flex h-[4.7rem] w-[4.7rem] items-center justify-center rounded-full transition-transform duration-300 group-hover:scale-[1.06] group-hover:-translate-y-1">
            <span className="absolute -inset-2 rounded-full bg-[#25D366]/18 blur-xl transition-opacity duration-300 group-hover:opacity-100" />
            <span className="absolute inset-[4px] rounded-full bg-[linear-gradient(180deg,#1fc95c_0%,#18b955_50%,#128c49_100%)] shadow-[0_26px_40px_-18px_rgba(18,140,73,0.9),0_16px_28px_-14px_rgba(0,0,0,0.42),inset_0_2px_0_rgba(255,255,255,0.34),inset_0_-10px_16px_rgba(8,67,34,0.28)]" />
            <span className="absolute bottom-[7px] left-1/2 h-[18px] w-[18px] -translate-x-[135%] rotate-[40deg] rounded-[0_0_4px_0] bg-[#128c49] shadow-[inset_0_-3px_6px_rgba(0,0,0,0.18)]" />
            <span className="absolute inset-[8px] rounded-full border border-white/18 bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.34),rgba(255,255,255,0.06)_34%,rgba(255,255,255,0)_62%)]" />
            <span className="absolute inset-[12px] rounded-full bg-[radial-gradient(circle_at_35%_30%,#3bea7f_0%,#25D366_55%,#16a34a_100%)] shadow-[inset_0_10px_16px_rgba(255,255,255,0.18),inset_0_-12px_18px_rgba(0,0,0,0.16)]" />
            <span className="absolute left-[20%] top-[15%] h-[24%] w-[40%] rounded-full bg-white/24 blur-[2px]" />
            <span className="relative z-[1] grid h-[58px] w-[58px] place-items-center rounded-full text-white drop-shadow-[0_3px_6px_rgba(0,0,0,0.22)]">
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
