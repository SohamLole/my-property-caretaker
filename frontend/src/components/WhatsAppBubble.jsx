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
import { SITE_IMAGES } from "@/config/siteImages";

function buildWhatsAppUrl(values) {
  const message = [
    "Hello My Property Caretaker, I want to book an initial consultation.",
    "",
    `Full Name: ${values.name}`,
    `Phone: ${values.phone}`,
    `Email: ${values.email}`,
    `Primary Property / Asset Location: ${values.property_location}`,
    `Service / Property Type: ${values.property_type || "Not specified"}`,
    `Message: ${values.message || "Not provided"}`,
  ].join("\n");

  return `https://wa.me/${WHATSAPP_NUMBER_E164}?text=${encodeURIComponent(message)}`;
}

function WhatsAppIcon() {
  return (
    <img
      src={SITE_IMAGES.whatsappButton?.src || ""}
      alt={SITE_IMAGES.whatsappButton?.alt || "WhatsApp button"}
      className="h-[4rem] w-[4rem] object-cover"
      loading="lazy"
    />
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
      description: "We opened WhatsApp with your consultation details prefilled.",
    });
    reset();
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label="Open WhatsApp consultation form"
          className="fixed bottom-5 right-5 z-[80] p-0"
        >
          <span className="inline-flex h-[4rem] w-[4rem] items-center justify-center">
            <WhatsAppIcon />
          </span>
        </button>
      </DialogTrigger>

      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto border-line bg-ivory p-0">
        <div className="rounded-[24px] bg-white p-7 md:p-8">
          <DialogHeader>
            <p className="font-sans text-xs font-medium uppercase tracking-[0.16em] text-forest">WhatsApp Consultation</p>
            <DialogTitle className="font-serif text-3xl font-semibold text-ink">Book a Consultation</DialogTitle>
            <DialogDescription className="font-sans text-sm leading-relaxed text-stone">
              Fill this form and we will open WhatsApp with your consultation request prefilled.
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
                <label className={labelCls}>Primary Property / Asset Location</label>
                <input
                  className={fieldCls}
                  placeholder="City / area"
                  {...register("property_location", { required: "Location is required" })}
                />
                {errors.property_location && <p className="mt-1.5 text-xs text-destructive">{errors.property_location.message}</p>}
              </div>
              <div>
                <label className={labelCls}>Service / Property Type</label>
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
                placeholder="Tell us about your property, family goals or concerns"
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
