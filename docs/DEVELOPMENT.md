# Development

## Runtimes

- Python 3.11+ and PostgreSQL for the backend
- Node.js 22+ and npm for web/mobile
- Android Studio or Xcode only when running native builds

## Backend

From `backend/`, create a virtual environment, install `requirements.txt`, copy `.env.example` to `.env`, and set a local PostgreSQL `DATABASE_URL` plus a non-placeholder `JWT_SECRET`.

```powershell
python -m venv venv
venv\Scripts\pip.exe install -r requirements.txt
venv\Scripts\alembic.exe upgrade head
venv\Scripts\python.exe -m uvicorn server:app --reload --port 8000
```

Create schema changes with a new Alembic revision and validate the full migration chain; do not use `db push`, edit historical revisions, or recreate the schema.

ReportLab and openpyxl are installed with the backend requirements. Reporting runs inside FastAPI and needs no separate Python service or office software.

## Web

```powershell
cd frontend
npm install
npm run dev
```

Set `VITE_BACKEND_URL` when the API is not `http://localhost:8000`.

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

Fixture creation is also development-only apart from the explicitly configured administrator. Never add these aliases or fixture passwords to production UI.
