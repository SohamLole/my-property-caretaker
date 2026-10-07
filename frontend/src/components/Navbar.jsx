import React, { useEffect, useState } from "react";
import { Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, ShieldCheck } from "lucide-react";
import { NAV_LINKS } from "@/data/content";
import { useAuth } from "@/context/AuthContext";
import { SITE_IMAGES } from "@/config/siteImages";


function Logo({ onClick, top }) {
  // Use a dedicated logo asset path so the real SVG can be dropped in later at /logo.svg
  // Fallback to the existing icon when the asset is not present or fails to load.
  return (
    <Link to="/" onClick={onClick} data-testid="nav-logo" className="flex items-center gap-2.5 group">
      <img
            src={top ? SITE_IMAGES.logo?.src || "" : SITE_IMAGES.logo2?.src || ""}
            alt={SITE_IMAGES.logo?.alt || "My Property Caretaker"}
            className="h-[3rem] w-[5rem] object-cover"
            loading="lazy"
          />

      {/* Fallback icon (kept for accessibility if the svg isn't loaded) */}
      <span className="sr-only">My Property Caretaker</span>

      <span className={`flex flex-col leading-none ${top ? "text-white" : ""}`}>
        <span className={`font-serif text-lg font-semibold ${top ? "text-white" : "text-ink"}`}>
          My Property Caretaker
        </span>
        <span className={`font-sans text-[9px] font-semibold uppercase tracking-[0.32em] ${top ? "text-gold" : "text-gold"}`}>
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

  const accountHref = user && user.role ? (user.role === "admin" ? "/admin" : user.role === "corporate" ? "/corporate" : user.role === "tenant" ? "/tenant" : user.role === "partner" ? "/partner" : user.role === "property_admin" ? "/admin/operations" : "/dashboard") : null;
  const accountLabel = user && user.role ? (user.role === "admin" ? "Admin Console" : user.role === "corporate" ? "Corporate Portal" : user.role === "tenant" ? "Tenant Portal" : user.role === "partner" ? "Partner Requests" : "My Dashboard") : "";

  const location = useLocation();
  const pathname = (location && location.pathname) || "/";
  const trimmed = pathname.replace(/\/+$|^$/g, (m) => (m === "" ? "" : ""));
  const atHome = trimmed === "" || trimmed === "/" || pathname === "/index.html";

  // top = true only when page is at the top AND current route is the home page
  const top = !scrolled && atHome;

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
          <Logo top={top} />

          <nav className="hidden items-center gap-9 lg:flex">
            <NavLink to="/pg" className={`nav-underline font-sans text-xs font-medium uppercase tracking-[0.16em] ${top ? "text-white" : "text-ink/80 hover:text-forest"}`}>Find a PG</NavLink>
            {NAV_LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                data-testid={`nav-link-${l.to.replace("/", "")}`}
                className={({ isActive }) =>
                  `nav-underline font-sans text-xs font-medium uppercase tracking-[0.16em] transition-colors duration-300 ${
                                top
                                  ? isActive
                                    ? "is-active text-white"
                                    : "text-white hover:text-white/90"
                                  : isActive
                                  ? "is-active text-forest"
                                  : "text-ink/80 hover:text-forest"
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
                className={`nav-underline font-sans text-xs font-medium uppercase tracking-[0.16em] transition-colors ${top ? "text-white hover:text-white/90" : "text-ink/80 hover:text-forest"}`}
              >
                {accountLabel}
              </button>
            )}
            <Link to="/book" data-testid="nav-book-cta" className={`btn-primary !py-2.5 !px-6 text-xs uppercase tracking-[0.14em] transition-colors ${top ? "text-white" : ""}`}>
              Book Assessment
            </Link>
          </div>

          <button
            data-testid="nav-mobile-toggle"
            onClick={() => setOpen(true)}
                      className={`grid h-10 w-10 place-items-center rounded-full border transition-colors duration-300 lg:hidden ${top ? "border-white/30 bg-white/5 text-white" : "border-line bg-white/60 text-ink"}`}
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
                            <Logo onClick={() => setOpen(false)} top={top} />
                            <button
                              data-testid="mobile-menu-close"
                              onClick={() => setOpen(false)}
                              className={`grid h-10 w-10 place-items-center rounded-full border transition-colors duration-300 ${top ? "border-white/30 text-white" : "border-line text-ink"}`}
                              aria-label="Close menu"
                            >
                              <X className="h-5 w-5" />
                            </button>
                          </div>
            <nav className="container-lux mt-8 flex flex-col gap-2">
              <Link to="/pg" onClick={() => setOpen(false)} className="block border-b border-line py-4 font-serif text-3xl text-ink">Find a PG</Link>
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
