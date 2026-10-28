# Validation

## Reproducible checks

From `backend/`:

```powershell
venv\Scripts\python.exe scripts\validate_migrations.py
venv\Scripts\python.exe scripts\run_integration.py
venv\Scripts\python.exe -m compileall -q app server.py scripts
```

From the repository root and `frontend/` respectively:

```powershell
npm run mobile:typecheck
$env:VITE_BACKEND_URL='https://api.example.com'; npm run build
npm audit --omit=dev
```

The migration validator applies every Alembic revision to a new PostgreSQL database, runs the schema-drift check, seeds guarded fictional fixtures, and drops the database. The integration runner applies the same chain, starts the real FastAPI app, runs the complete configured pytest suite, and tears everything down.

## Environment limits

This Windows environment has no Java/Android SDK and cannot perform an Android release build or emulator smoke test. iOS builds require macOS/Xcode and cannot run here. No Playwright/browser suite is present in the repository, so a full browser regression, automated accessibility scan, responsive screenshot pass, and retry/teardown evidence remain release work rather than passing checks.

Live Razorpay, SMTP, DigiLocker, UIDAI, PAN, object-storage, and malware-scanner tests require provider credentials or implementations. Provider-mocked cryptographic tests cover Razorpay signature binding and raw webhook integrity without claiming a live transaction.

## Current domain limits

The authoritative backend currently has no maintenance, complaint, general request, notice, document, identity-verification, leaving-notice, staff, check-in/out, manual-payment, expense, bill-payment, salary/payroll, or subscription domain. Mobile screens label these workflows unavailable instead of simulating success. Reports cannot export domains that have no authoritative records; ROI remains unavailable without investment-basis data.
