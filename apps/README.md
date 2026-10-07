# APNASTAY mobile

The repository contains two independent Expo applications backed by shared API,
authentication and UI packages:

- `tenant-mobile` for tenant stay, ledger and payment tasks
- `admin-mobile` for one-property operational tasks

Set `EXPO_PUBLIC_API_URL` to the deployed HTTPS backend origin (with or without
`/api`) for production builds. Development defaults to `10.0.2.2:8000/api` on
the Android emulator and `127.0.0.1:8000/api` on iOS/web. A physical device
must use an explicitly reachable development URL.

Run `npm run mobile:tenant` or `npm run mobile:admin` from the repository root.
Razorpay uses its native React Native module, so payment checkout requires a
development/native build rather than Expo Go. Orders and successful payment
state remain server-created and server-verified.

With the existing development-only backend guard enabled, Tenant can sign in
with `3 / 3` and Property Admin with `2 / 2`. The apps do not prefill or expose
these aliases in production UI.

Only the session token is persisted, using Expo SecureStore. Query data stays
in memory and is discarded with the app process or logout. Invoice and receipt
PDFs are downloaded with an authenticated request into the device cache,
opened through the system share/save sheet, and then deleted.
