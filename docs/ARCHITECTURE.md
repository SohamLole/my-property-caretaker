# APNASTAY architecture

APNASTAY is a modular monolith with one authoritative backend. The deployed backend is FastAPI + SQLAlchemy + PostgreSQL; the web client is Vite + React; the two native clients are Expo + React Native. Prisma, Better Auth, Next.js, and separate domain services are not part of this repository.

## Applications

- `frontend/` — public site plus authenticated Tenant, Property Admin, Super Admin, Partner, Corporate, and legacy client web experiences. `src/routes/AppRoutes.jsx` owns the route map; `src/pages/` owns role screens; `src/components/ui/` contains shared primitives.
- `apps/tenant-mobile/` — Tenant-native navigation and screens.
- `apps/admin-mobile/` — Property Admin-native navigation and screens.
- `packages/mobile-api/` — typed transport, DTOs, pagination/error normalization, money/date decoding, and API environment resolution.
- `packages/mobile-auth/` — SecureStore-backed session lifecycle shared by both mobile apps.
- `packages/mobile-ui/` — shared native visual primitives. The two apps remain separate products.
- `backend/server.py` — FastAPI composition root: middleware, lifecycle, health, and router registration.

## Backend boundaries

Requests flow in one direction:

`route / client contract -> authorization and application workflow -> SQLAlchemy repository access or provider interface -> PostgreSQL or external provider`

- `app/auth.py` owns login, access-token validation, and the current-user dependency.
- `app/authorization.py` derives Tenant, APNASTAY property, Partner organization, and Corporate account scope from authenticated membership records. A browser-supplied identifier never grants access.
- `app/marketplace.py` owns the existing property, inventory, booking, tenant invoice/payment, and review workflows.
- `app/corporate.py` owns Corporate stays, billing, statements, membership administration, and payment initiation.
- `app/reporting.py` builds bounded, authorized report projections; it does not render files.
- `app/leads.py` owns public assessment leads and Super Admin lead operations.
- `app/services.py` is retained as the historical path for centralized development fixture seeding; it creates demo data only outside production.
- `app/models.py` is the current authoritative ORM model/repository boundary. Additive schema changes belong in `backend/alembic/versions/`; do not use schema push or rewrite migration history.
- `app/money.py`, `app/time.py`, `app/statuses.py`, `app/audit.py`, and `app/authorization.py` contain shared server rules. Money persists as exact PostgreSQL numeric values; gateway subunits are converted with `Decimal`, never floats.
- `app/integrations/` owns Razorpay, SMTP, and report rendering adapters. Provider secrets and private rendering stay server-only.
- `app/*_schemas.py` and `packages/mobile-api/` are client-safe DTO boundaries. ORM models are not API contracts.

New behavior should enter through an existing domain route/application workflow, use centralized scope helpers, and call an adapter for external I/O. React and React Native components should display server decisions rather than reproduce finance, occupancy, booking, or authorization rules.

## Domain ownership and intentional distinctions

- `Property` is the single physical property concept. `PartnerProperty` is only the Partner-organization ownership association, not a second property.
- `User` is an authenticated identity; `Tenant` is its optional stay-domain profile.
- `Reservation` is inventory allocation; `Tenancy` is the authoritative stay.
- `GatewayOrder`, `GatewayPaymentAttempt`, and `GatewayEvent` record Razorpay workflow state. `Payment`, `PaymentAllocation`, and `Receipt` are accounting ledger concepts and remain separate.
- `CorporateAccount`, `CorporateMembership`, and `BillingAccount` represent organization, authorization membership, and payer ledger respectively.
- `PropertyAdminMembership`, `PartnerMembership`, and `CorporateMembership` are deliberately separate scope grants.
- `AuditEvent` is platform-wide. `CorporateAuditEvent` retains Corporate account/member context.
- Identity verification, authentication verification, and private documents are separate concepts. No document or identity models currently exist in this schema; add them as explicit domains rather than overloading Tenant or User.

## API convention and authorization

Current routes remain under `/api` to avoid a breaking pre-QA migration. Resource families use `/api/auth`, `/api/leads`, `/api/public`, `/api/tenant`, `/api/operations`, `/api/corporate`, `/api/admin`, and `/api/reports`. Extend the relevant family consistently; introduce a version only with a planned compatibility migration.

- Tenant scope comes from the authenticated user's linked Tenant.
- Property Admin scope comes from exactly one active APNASTAY `PropertyAdminMembership`; there is no client-side property switcher.
- Partner scope comes from active Partner membership and `PartnerProperty` associations.
- Corporate scope comes from active Corporate membership and its BillingAccount.
- Super Admin access requires the server-side `admin` role.

## Reporting runtime

`app/reporting.py` queries authorized, bounded projections. `app/integrations/reporting.py` is the one in-process renderer for PDF, XLSX, CSV, and print HTML. ReportLab and openpyxl are pinned in `backend/requirements.txt`; there is no subprocess, shell command, public artifact directory, or permanent report URL. Routes return private `no-store` downloads and write audit metadata without report contents.

## Mobile relationship

Mobile apps are clients of the same `/api` backend and retain tokens only in OS-backed SecureStore through `mobile-auth`. `mobile-api` centralizes base URL selection, transport, session expiry, errors, and shared projections. Server confirmation remains authoritative for bookings and Razorpay payments. Sensitive persistent offline caching is intentionally absent.

The schema currently has no maintenance, complaint, other-request, notice, document, identity-verification, leaving-notice, staff, check-in/checkout, or manual-payment workflow. Do not create thin routes that pretend these domains exist; add the server domain and authorization rules first, then expose web and mobile adapters to the same service.
