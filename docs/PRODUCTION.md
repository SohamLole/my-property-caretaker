# Production operations

## Configuration and fail-closed rules

Production requires `APP_ENV=production`, PostgreSQL, an HTTPS `FRONTEND_URL`, HTTPS-only `CORS_ORIGINS`, a random `JWT_SECRET` of at least 32 bytes, and `SEED_DEVELOPMENT_FIXTURES=false`. The Netlify web build sends browser API requests to its own `/api` path, which `_redirects` proxies to Render; `VITE_BACKEND_URL` is only used by local development. Both mobile release builds require an HTTPS `EXPO_PUBLIC_API_URL`. Development aliases and fixture seeding are unavailable in production.

Browser sessions use an HttpOnly, Secure, SameSite cookie in production. Cookie-authenticated mutations require a trusted `Origin`; native apps continue to use bearer tokens stored by Expo SecureStore. Netlify's `/api/*` rewrite makes browser API calls first-party so the session cookie works even though Render hosts the backend. Keep that rule before the SPA fallback, and preserve the backend's `Cache-Control: no-store` responses for private data. TLS termination must preserve the original HTTPS scheme.

Razorpay credentials must be all-or-nothing. If production checkout is enabled, use live-mode key ID/secret plus a webhook secret. SMTP username/password are also all-or-nothing. Missing providers remain unavailable; the application does not simulate delivery or payment success.

## Deployment

Run `python -m alembic upgrade head` as a release command before starting Uvicorn. Do not use ORM table creation or schema push. `/health/live` checks the process; `/health/ready` checks database readiness. External provider outages deliberately do not fail readiness.

Serve the Vite output behind HTTPS and preserve `frontend/public/_headers` (or translate it into equivalent CDN headers). The CSP permits no inline scripts. React style attributes are explicitly allowed by `style-src-attr`; do not broaden `script-src` with `unsafe-inline` or `unsafe-eval`.

The My Property Caretaker admin console uses the `0006_lead_outbound_messages` migration. Sending a client email from a consultation request requires working SMTP credentials; the API returns an error when delivery fails and records the attempt as failed. WhatsApp opens a prepared message for an admin to send manually.

The consultation form uses `0007_consultation_form_fields`. It adds separate JSON arrays for requested services and priorities plus columns for stage, timing, and contact preference. Existing formatted consultation briefs are backfilled into those fields while their original message text is retained. Apply this migration before serving the updated API; the free-text `message` field now contains only additional details for new submissions.

Use structured application logs at the platform boundary and connect an error reporter through the hosting environment. Alert on readiness failures, 5xx rate, Razorpay webhook/verification failures, SMTP failure, and payment reconciliation states. Never log access tokens, invitation tokens, provider secrets, payment signatures, or future identity/document payloads.

## Provider status

| Provider/domain | Current status |
|---|---|
| Razorpay | Implemented; needs live credentials, webhook registration, and live test-mode acceptance evidence before launch |
| SMTP | Implemented; needs credentials and delivery/DKIM/SPF validation |
| Python reports | Implemented in-process; ReportLab/openpyxl are pinned |
| DigiLocker | Blocked: no implementation |
| UIDAI Offline e-KYC | Blocked: no implementation or certificate/legal setup |
| PAN provider | Blocked: no implementation |
| Private object storage | Blocked: document domain/upload pipeline does not exist |
| Malware scanner | Blocked: upload/scanner pipeline does not exist |

## Backup and restore

Back up PostgreSQL with the managed provider or `pg_dump --format=custom --no-owner`. Encrypt backups in transit and at rest, keep retention as an explicit deployment setting, and restrict restore credentials. Restore into a new disposable database with `pg_restore --clean --if-exists --no-owner`, run `alembic current`, compare critical row counts/totals, and execute smoke tests before promoting it. A schedule such as daily backup plus point-in-time recovery is an operational recommendation, not a tested guarantee.

Private object storage must eventually have versioning, encryption, lifecycle/retention, and restore testing in the same disaster-recovery plan. No object-store restore can be tested today because the document domain is absent.

## Privacy and retention inventory

Stored sensitive data currently includes user email/password hashes, applicant contact details, tenant/stay records, corporate billing/tax identifiers, invoices/payments/receipts, gateway event hashes/status, and audit metadata. The schema does not store Aadhaar, identity documents, provider tokens, or e-KYC packages. Financial and audit records are append-oriented; gateway refunds are flagged for reconciliation.

Retention periods for financial history, audit events, inactive stays, rejected booking applications, and gateway events require Indian legal/accounting/privacy counsel. Configure policy before launch; default to collecting less data and restricting exports. Identity/document retention must be designed before those domains are added.

## Release prerequisites

- Provision the first Super Admin through an approved one-time operations process.
- Configure TLS, production origins/URLs, live provider credentials, alerts, backup/PITR, and a shared rate-limit store for multi-instance deployment.
- Require MFA for Super Admin and Property Admin before a serious production launch.
- Complete the missing document, identity, maintenance/complaint/request/notice, staff, and operational-finance domains or formally reduce the promised product scope.
- Complete Android release/device QA and macOS/Xcode iOS release/device QA.
