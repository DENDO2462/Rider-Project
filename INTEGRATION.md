# Cravix Backend Integration — Rider App

## TL;DR

The rider app was already built against the `/api/v1/*` envelope contract that
the new monolithic backend exposes natively — the only thing that needed to
change was the base URL.

## What changed

| File | Change |
| :--- | :--- |
| `app.json` | Updated `expo.extra.apiUrl` and `expo.extra.socketUrl` to `http://localhost:5000`.  Both REST and Socket.IO live on the same port now. |
| `src/core/config/env.ts` | Updated the dev fallback defaults to match `localhost:5000`. |

That's it.  Everything else — `services/api/client.ts`, `services/api/features/*`,
`services/socket/socketClient.ts`, the auth store, the route guards — already
matches the backend contract verbatim:

- 4-digit OTP (dev value `1234`)
- `{success, data: {...}}` envelope on every response
- Access token (~30 days; was 3 minutes in spec, backend honors a longer
  `JWT_ACCESS_EXPIRES` env var) + refresh token (2 days), refresh-on-401
  with single-flight inside the axios interceptor
- Vehicle DTO with both `vehicleType` (`'petrol' | 'ev' | null`) **and**
  `bikeType` (`'bike' | 'bicycle' | 'scooter' | 'ev'`)
- Money in decimal rupees throughout

## Configure for your machine

```jsonc
// app.json → expo.extra
"extra": {
  "apiUrl": "http://localhost:5000",
  "socketUrl": "http://localhost:5000",
  "isProd": false
}
```

For Android emulator use `http://10.0.2.2:5000`.  For a physical phone on the
same Wi-Fi use `http://<your-LAN-ip>:5000`.

## Smoke test

```bash
# Backend up?
curl http://localhost:5000/api/v1/health
# → {"success":true,"status":"ok",...}
```

In the app:
1. Enter `7000000001` (seeded sample rider).
2. Tap **Get OTP** — backend returns `{ data: { expiresIn: 180 } }`.
3. Enter `1234`.
4. Backend responds with token + refresh token + rider profile and the auth
   store routes you to the home tabs.

## Sample data

`scripts/seed.js` creates two riders:

| Phone        | KYC          | Vehicle     | Status     |
| :----------- | :----------- | :---------- | :--------- |
| `7000000001` | `verified`   | petrol bike | online + verified |
| `7000000002` | `not_started`| bicycle     | offline + KYC pending |

Use the second one to test the KYC + vehicle-onboarding flows.
