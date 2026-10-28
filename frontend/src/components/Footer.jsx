import React from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, Mail, Phone, MapPin } from "lucide-react";
import { NAV_LINKS } from "@/data/content";
import { CONTACT_ADDRESS, CONTACT_EMAIL, CONTACT_PHONE_DISPLAY } from "@/config/site";

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer data-testid="footer" className="bg-dark-forest text-ivory">
      <div className="container-lux py-20 md:py-28">
        <div className="grid gap-14 lg:grid-cols-[1.6fr_1fr_1.15fr]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-gold text-dark-forest">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <span className="font-serif text-xl font-semibold">My Property Caretaker</span>
            </div>
            <p className="mt-6 max-w-sm font-sans text-sm leading-relaxed text-ivory/70">
              Property stewardship for owners who cannot be present. We protect, monitor, manage
              and represent premium properties with the discipline of builders and the rigour of litigators.
            </p>
          </div>

          <div>
            <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.24em] text-gold">Explore</p>
            <ul className="mt-6 space-y-3">
              {NAV_LINKS.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="font-sans text-sm text-ivory/75 transition-colors hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.24em] text-gold">Contact</p>
            <ul className="mt-6 space-y-4">
              <li className="flex items-center gap-3 text-sm text-ivory/75">
                <Phone className="h-4 w-4 text-gold" />
                {CONTACT_PHONE_DISPLAY}
              </li>
              <li className="flex items-center gap-3 text-sm text-ivory/75">
                <Mail className="h-4 w-4 text-gold" />
                {CONTACT_EMAIL}
              </li>
              <li className="flex items-start gap-3 text-sm text-ivory/75">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                {CONTACT_ADDRESS}
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-16 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-8 sm:flex-row sm:items-center">
          <p className="font-sans text-xs text-ivory/50">Copyright {year} My Property Caretaker. All rights reserved.</p>
          <p className="font-sans text-xs uppercase tracking-[0.2em] text-ivory/50">Protect - Monitor - Manage - Represent</p>
        </div>
        <p className="mt-6 max-w-5xl font-sans text-[11px] leading-5 text-ivory/40">
          Builders and lawyers work together on our team to manage property and legacy matters from start
          to finish. My Property Caretaker is not a law firm; enrolled advocates handle legal advice,
          drafting and representation where these are part of your plan.
        </p>
      </div>
    </footer>
  );
}
