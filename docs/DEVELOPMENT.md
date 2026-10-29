# Development

## Runtimes

- Python 3.11.9 (`backend/.python-version`) and PostgreSQL 15+ for the backend
- Node.js 24.13.0 (`.nvmrc`) and npm 11 for web/mobile; Node 22â€“24 is supported
- Android Studio/JDK for Android native builds; macOS plus Xcode is required for iOS

## Backend

From `backend/`, create a virtual environment, install `requirements.txt`, copy `.env.example` to `.env`, and set a local PostgreSQL `DATABASE_URL` plus a non-placeholder `JWT_SECRET`.

```powershell
python -m venv venv
venv\Scripts\pip.exe install -r requirements-dev.txt
venv\Scripts\alembic.exe upgrade head
venv\Scripts\python.exe -m uvicorn server:app --reload --port 8000
```

Create schema changes with a new Alembic revision and validate the full migration chain; do not use `db push`, edit historical revisions, or recreate the schema.

The configured PostgreSQL role can validate the entire chain without touching the development database when it has `CREATE DATABASE` permission:

```powershell
venv\Scripts\python.exe scripts\validate_migrations.py
venv\Scripts\python.exe scripts\run_integration.py
```

Both commands create a uniquely named disposable database and drop it in a `finally` block.

ReportLab and openpyxl are installed with the backend requirements. Reporting runs inside FastAPI and needs no separate Python service or office software.

## Web

```powershell
cd frontend
npm install
npm run dev
```

Set `VITE_BACKEND_URL` when the local API is not `http://localhost:8000`. Production browser builds use the site's own `/api` proxy and do not read this setting.

## Mobile

From the repository root:

```powershell
npm install
npm run mobile:typecheck
npm run mobile:tenant
npm run mobile:admin
```

Set `EXPO_PUBLIC_API_URL` for physical devices or nonstandard endpoints. The shared API package supplies safe simulator defaults in development. Production builds must set the production URL. Native Razorpay checkout requires a development/native build rather than Expo Go.

## Development identities

Numeric aliases are accepted only when `APP_ENV` is not `production`:

- `1 / 1` — Super Admin
- `2 / 2` — Property Admin
- `3 / 3` — Tenant
- `4 / 4` — Partner Owner
- `5 / 5` — Corporate Finance

Fixture and default-account creation is development-only. Never add these aliases or fixture passwords to production UI.

Set `SEED_DEVELOPMENT_FIXTURES=false` to run development without fixtures. Production rejects any attempt to enable this switch and never seeds accounts at startup. Provision the first Super Admin through a controlled database/operations procedure before deployment; do not use the development seed.
