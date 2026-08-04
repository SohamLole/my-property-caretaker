import React, { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, ShieldCheck } from "lucide-react";
import { NAV_LINKS } from "@/data/content";
import { useAuth } from "@/context/AuthContext";

function Logo({ onClick }) {
  return (
    <Link to="/" onClick={onClick} data-testid="nav-logo" className="flex items-center gap-2.5 group">
      <span className="grid h-9 w-9 place-items-center rounded-full bg-forest text-white transition-transform duration-500 group-hover:rotate-[8deg]">
        <ShieldCheck className="h-4 w-4" />
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-serif text-lg font-semibold text-ink">My Property Caretaker</span>
        <span className="font-sans text-[9px] font-semibold uppercase tracking-[0.32em] text-gold">
          Property Stewardship
        </span>
      </span>
    </Link>
  );
}

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const accountHref = user && user.role ? (user.role === "admin" ? "/admin" : "/dashboard") : null;
  const accountLabel = user && user.role ? (user.role === "admin" ? "Admin Console" : "My Dashboard") : "";

  return (
    <>
      <header
        data-testid="navbar"
        className={`fixed inset-x-0 top-0 z-50 transition-[background-color,backdrop-filter,border-color,padding] duration-500 ${
          scrolled
            ? "bg-ivory/85 backdrop-blur-xl border-b border-line py-3"
            : "bg-transparent border-b border-transparent py-5"
        }`}
      >
        <div className="container-lux flex items-center justify-between">
          <Logo />

          <nav className="hidden items-center gap-9 lg:flex">
            {NAV_LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                data-testid={`nav-link-${l.to.replace("/", "")}`}
                className={({ isActive }) =>
                  `nav-underline font-sans text-xs font-medium uppercase tracking-[0.16em] transition-colors duration-300 ${
                    isActive ? "is-active text-forest" : "text-ink/80 hover:text-forest"
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-5 lg:flex">
            {accountHref && (
              <button
                data-testid="nav-client-login"
                onClick={() => navigate(accountHref)}
                className="nav-underline font-sans text-xs font-medium uppercase tracking-[0.16em] text-ink/80 transition-colors hover:text-forest"
              >
                {accountLabel}
              </button>
            )}
            <Link to="/book" data-testid="nav-book-cta" className="btn-primary !py-2.5 !px-6 text-xs uppercase tracking-[0.14em]">
              Book Assessment
            </Link>
          </div>

          <button
            data-testid="nav-mobile-toggle"
            onClick={() => setOpen(true)}
            className="grid h-10 w-10 place-items-center rounded-full border border-line bg-white/60 text-ink lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-[60] bg-ivory lg:hidden"
            data-testid="mobile-menu"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="container-lux flex items-center justify-between py-5">
              <Logo onClick={() => setOpen(false)} />
              <button
                data-testid="mobile-menu-close"
                onClick={() => setOpen(false)}
                className="grid h-10 w-10 place-items-center rounded-full border border-line text-ink"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="container-lux mt-8 flex flex-col gap-2">
              {NAV_LINKS.map((l, i) => (
                <motion.div
                  key={l.to}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.08 * i + 0.1 }}
                >
                  <Link
                    to={l.to}
                    onClick={() => setOpen(false)}
                    className="block border-b border-line py-4 font-serif text-3xl text-ink"
                  >
                    {l.label}
                  </Link>
                </motion.div>
              ))}
              <div className="mt-8 flex flex-col gap-4">
                {accountHref && (
                  <button
                    onClick={() => { setOpen(false); navigate(accountHref); }}
                    className="btn-ghost w-full"
                    data-testid="mobile-client-login"
                  >
                    {accountLabel}
                  </button>
                )}
                <Link to="/book" onClick={() => setOpen(false)} className="btn-primary w-full" data-testid="mobile-book-cta">
                  Book Property Assessment
                </Link>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
