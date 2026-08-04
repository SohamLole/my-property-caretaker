# PRD — My Property Caretaker

## Original Problem Statement
Award-winning premium corporate website for **My Property Caretaker**, a Property Stewardship
company that protects, monitors, manages and represents property owners who cannot be physically
present. Editorial luxury aesthetic (Apple × Aman × Architectural Digest × Sotheby's × Rolls Royce ×
Vercel dashboard). Must feel handcrafted, trustworthy, and authoritative — "capable of managing a
₹5 Crore property".

## Stack (built)
- Frontend: React 19 + React Router 7, Tailwind, Framer Motion, Lenis (smooth scroll), react-fast-marquee, lucide-react, react-hook-form, sonner.
- Backend: FastAPI + Motor (MongoDB). JWT (bcrypt) auth, client + admin roles.
- Design system: Cormorant Garamond (headings) + Inter (body); palette ivory #F8F6F2, parchment #F2EFE8, forest #2E6F4E, dark-forest #1E4735, gold #C4A962, ink #1F1F1F.

## User Personas
NRIs, senior citizens, builders, banks, corporates, housing societies, trusts, families — owners who
value premium property but cannot always be present.

## Core Requirements (static)
- Editorial multi-page marketing site with signature kinetic hero + interactive dashboard preview.
- Dedicated pages: Services, How It Works, Who We Serve, Why Choose Us (Home carries teasers).
- Book Property Assessment lead form saving to DB.
- Functional Client and Admin logins with dashboards.

## What's Been Implemented (2026-07-23)
- **Home** (13 sections): kinetic hero w/ masked reveal + live software-style Owner Dashboard preview, trust strip w/ editorial marquee + stats, problem, solution (parallax image), services, tech platform (dark forest), how-it-works, who-we-serve, why-choose-us, testimonials carousel, FAQ accordion, final CTA, footer.
- **Dedicated pages**: /services, /how-it-works, /who-we-serve, /why-choose-us with PageHero.
- **/book**: react-hook-form lead form -> POST /api/leads -> success state + toast.
- **Auth**: /login (client, with register toggle), /admin/login. JWT Bearer in localStorage. Protected /dashboard (client) and /admin (admin). Seeded admin + demo client on startup.
- **Client dashboard**: property status, activity timeline, documents, notifications (representative data).
- **Admin dashboard**: live leads list + stats + status update (new/contacted/closed) via API.
- Lenis smooth scroll, Framer Motion reveals/micro-interactions site-wide. SEO meta + title.
- Fully responsive navbar (transparent → blurred ivory on scroll) + mobile menu.

## Testing
- iteration_1: backend 12/12; found id-serialization bug (_id vs id) on admin PATCH.
- iteration_2 (after fix): backend 12/12, frontend 100% on retested flows. No open issues.

## Credentials
- Admin: admin@mypropertycaretaker.com / Admin@2025
- Client: client@mypropertycaretaker.com / Client@2025

## Backlog / Next
- P1: Real client-specific property data (link properties to client accounts; per-property reports/photos).
- P1: Email notifications on new lead (Resend-managed) + admin lead export (CSV).
- P2: Photo/document uploads (object storage) surfaced in dashboards; inspection scheduling.
- P2: Migrate FastAPI on_event -> lifespan; Literal validation on lead status.
- P2: Blog/Insights section for SEO; testimonials from CMS.
