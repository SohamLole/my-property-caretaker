import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ShieldCheck } from "lucide-react";
import SiteImage from "@/components/SiteImage";
import { IMAGES } from "@/data/content";

export default function AuthShell({ eyebrow, title, subtitle, children, image = IMAGES.mansion }) {
  return (
    <div data-testid="auth-shell" className="grid min-h-screen lg:grid-cols-2">
      {/* left: form */}
      <div className="flex flex-col justify-center px-6 py-24 md:px-16 lg:px-20 paper-grain">
        <div className="mx-auto w-full max-w-md">
          <Link to="/" className="mb-12 inline-flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-forest text-white"><ShieldCheck className="h-4 w-4" /></span>
            <span className="font-serif text-lg font-semibold text-ink">My Property Caretaker</span>
          </Link>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
            <p className="eyebrow">{eyebrow}</p>
            <h1 className="mt-4 font-serif text-4xl font-semibold text-ink md:text-5xl">{title}</h1>
            {subtitle && <p className="mt-4 font-sans text-base text-stone">{subtitle}</p>}
            <div className="mt-10">{children}</div>
          </motion.div>
        </div>
      </div>

      {/* right: image */}
      <div className="relative hidden overflow-hidden lg:block">
        <motion.div
          initial={{ scale: 1.15 }}
          animate={{ scale: 1 }}
          transition={{ duration: 1.8, ease: [0.22, 1, 0.36, 1] }}
          className="h-full w-full"
        >
          <SiteImage imageKey={image} className="h-full w-full object-cover" />
        </motion.div>
        <div className="absolute inset-0 bg-gradient-to-t from-dark-forest/80 via-dark-forest/20 to-transparent" />
        <div className="absolute bottom-16 left-12 right-12">
          <p className="font-serif text-3xl font-medium leading-snug text-ivory">
            &ldquo;Peace of mind, in writing, every single month.&rdquo;
          </p>
          <p className="mt-4 font-sans text-xs uppercase tracking-[0.2em] text-ivory/70">Property Stewardship, redefined</p>
        </div>
      </div>
    </div>
  );
}
