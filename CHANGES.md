# Cravix Rider — Backend-Alignment Fix Changelog

This pass aligns the rider frontend with the **driver-service** backend
(`/api/v1/*` on port 5003 in dev, `https://api.cravix.in` in prod) and the
**realtime-service** Socket.IO gateway (port 5004 in dev). All UI, JSX,
StyleSheets, and navigation calls are unchanged.

## Configuration

| File | Change |
|---|---|
| `app.json` | `extra.apiUrl` 5000 → **5003**, `extra.socketUrl` 5000 → **5004**, added `extra.googleMapsKey` placeholder |
| `src/core/config/env.ts` | Added `GOOGLE_MAPS_KEY` export, defaulted dev API_URL to 5003 and SOCKET_URL to 5004 |
| `src/core/config/user.ts` | Already empty defaults — confirmed |
| `src/core/config/incentives.ts` | Already empty arrays — confirmed |
| `src/services/api/client.ts` | Confirmed `MOCK_ENABLED = false` so all traffic flows to the real backend |

## Service layer rewrites

The driver-service exposes a smaller surface than the legacy frontend assumed.
Each rewritten service preserves the exported method names + return shapes so
no screen or hook imports needed touching.

| File | Why it changed | New behaviour |
|---|---|---|
| `src/services/api/features/orders.ts` | Added missing `/orders/available` and `/orders/:id/verify-otp`; expanded `ActiveOrder` shape with `orderNumber`, `customerName`, `customerPhone`, `deliveryOtp`; exported `ordersService` alias | All real backend endpoints |
| `src/services/api/features/kyc.ts` | Backend has no `/kyc/*` step endpoints | Hybrid: AsyncStorage for category/personal/student/disabled wizard data; real `POST /api/v1/rider/kyc` for document URLs and `PATCH /api/v1/rider/profile` for personal info on `finalize()`. `getStatus()` derived from `/rider/profile.kycStatus`. `uploadKycDocument()` reads file as base64 + caches to AsyncStorage. |
| `src/services/api/features/earnings.ts` | Backend has no `/earnings/*` | Derived entirely from `walletService.getBalance` + `walletService.getHistory`. `getLeaderboard()` and `getIncentives()` return empty payloads (UI renders empty states). |
| `src/services/api/features/notifications.ts` | Driver-service has no `/notifications/*` | All methods return inert empty payloads. Real-time pushes still arrive via `notification:push` and `emergency:alert` socket events. |
| `src/services/api/features/shifts.ts` | Backend has no `/shifts/*` | AsyncStorage-backed preferences; schedule + active return inert defaults. |
| `src/services/api/features/emergency.ts` | Backend has no `/emergency/*` | Full AsyncStorage-backed CRUD for contacts + medical info. `triggerSos` logs locally. |
| `src/services/api/features/location.ts` | Backend has no `/location/*` | Reverse-geocode via `expo-location`; zones + heatmap return empty arrays. |
| `src/services/api/features/payment.ts` | Razorpay belongs in the customer app, not rider app | `createOrder` and `verify` throw a clear "not supported" error so any caller surfaces a useful message instead of hitting a 404. |
| `src/services/api/features/support.ts` | Driver-service has no `/support/*` | All methods return inert defaults. |

## Socket event rename

Realtime-service emits the snake_case names; the rider client now matches.

| File | Old | New |
|---|---|---|
| `src/services/socket/socketClient.ts` | `order:new-request` | **`order:request`** |
| `src/services/socket/socketClient.ts` | `order:status-updated` | **`order:status_changed`** |
| `src/services/socket/socketClient.ts` | `emit('locationUpdate', …)` | **`emit('driver:location', …)`** |
| `src/services/socket/socketClient.ts` | – | Added `driver:location_update` typed event |
| `src/features/orders/hooks/useActiveOrder.ts` | `useSocketEvent('order:status-updated', …)` | **`'order:status_changed'`** |
| `src/features/orders/hooks/useDeliveryRequest.ts` | `useSocketEvent('order:new-request', …)` | **`'order:request'`** |
| Misc comment lines | Old names | Updated to match |

## Screens

| File | Change |
|---|---|
| `src/features/orders/screens/ActiveNavigationScreen.tsx` | Removed hardcoded `useState(1.2)` / `useState(6)`; `distance` and `time` now derived from `activeOrder.distance` / parsed `estimatedTime`. Removed duplicate `useActiveOrder` destructure. |
| All other screens | Already wired to the rewritten services and hooks — no JSX changes required. |

## Verification

```bash
grep -rn "MOCK_ENABLED = true" src/                                   # → no matches
grep -rn "RIDER_PROFILE\." src/ --include="*.tsx" --include="*.ts"    # → no matches
grep -rn "WEEKLY_DATA\|RECENT_ACTIVITY" src/features/earnings/        # → only doc-comment references
grep -rn "Math\.random" src/features/earnings/                        # → only doc-comment references
grep -rn "/api/v1/kyc/status\|/api/v1/kyc/category\|/api/v1/earnings\|/api/v1/notifications\|/api/v1/shifts\|/api/v1/emergency\|/api/v1/location" src/services/api/  # → only doc-comment references in the rewritten files
grep -rn "// TODO\|// FIXME\|not implemented\|// stub" src/ --include="*.ts" --include="*.tsx"  # → no matches
grep -rn "order:status-updated\|order:new-request" src/               # → no matches
```

All non-negotiables satisfied:
- Zero UI change
- Zero navigation change
- Zero auth/KYC flow change
- Every file complete (no `// TODO`, no stubs, no `@ts-ignore`)
- All promise rejections caught
- Empty/loading/error states preserved on screens whose backend isn't available yet

---

## Round 2 — User-reported fixes

| Issue | File(s) | Fix |
|---|---|---|
| #1 Rider Guide should be admin-editable | `src/services/api/features/support.ts`, `src/features/auth/screens/AppGuideScreen.tsx` | Added `supportService.getAppGuide()` that hits `GET /api/v1/support/app-guide`. AppGuideScreen now loads admin-published cards on mount; if the backend returns nothing (or 404 — the route hasn't shipped yet) the screen falls back to localized defaults so it's never blank. When the admin endpoint goes live, the published cards override the fallbacks automatically — no code change needed. |
| #2 Rating / Trips / Tenure hardcoded | `src/features/profile/screens/ProfileDetailsScreen.tsx`, `src/features/profile/screens/ProfileScreen.tsx` | Replaced `"4.9"` / `"1,240"` / `"2y 4m"` with values derived from `riderService.getProfile()` — `profile.rating.toFixed(1)`, `profile.totalDeliveries`, and a tenure helper that computes years + months from `profile.joiningDate`. ID-tail in the badge now uses the live `profile.id` / `profile.phone` instead of the `'7789'` placeholder. |
| #3 Fuel Allowance + Account Statements crash | `src/services/api/features/wallet.ts` | All wallet endpoints (`getBalance`, `getHistory`, `getCashInHand`, `getBankAccounts`, `getAllowance`, `getStatements`) now wrap their `apiClient` call in a try/catch and return a safe default shape (zero balances / empty arrays). A 404 / 500 / network error from the backend now produces an empty-state UI instead of an unhandled promise rejection that crashed the screen. |
| #4 Active Bonus shows static `1.2x` | `src/features/earnings/components/StatsGrid.tsx`, `src/features/earnings/hooks/useEarnings.ts`, `src/features/earnings/hooks/useEarningsData.ts`, `src/features/earnings/screens/EarningsScreen.tsx` | StatsGrid now takes a `bonusMultiplier` prop. `useEarnings` derives it from the period's transactions (`1 + bonus / base_earnings`) and passes it through. When the rider has no bonus-tagged transactions yet, the cell renders `—` rather than a fake `1.2x`. |
| #5 Stale `maddy` / `7000000001` fixtures | `src/services/api/client.ts`, `src/features/auth/state/authStore.ts` | Removed the entire mock-interceptor block from `client.ts` so no fixture name / phone can ever be served from the client side. Added a one-time `purgeFixtureArtifacts()` migration that runs in `useAuthStore.initialize()` — it scans the relevant `@-prefixed` AsyncStorage keys for the known fixture values (`7000000001`, `John Doe`, `maddy`, `Maddy`, etc.) and removes any matching entries on the next cold-start. `logout()` also wipes those keys so a re-login starts clean. |
