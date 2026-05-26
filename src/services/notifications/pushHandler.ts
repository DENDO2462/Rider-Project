/**
 * pushHandler.ts — FCM / APNs push notification handler for the Rider app.
 *
 * Covers TWO scenarios where the socket channel is unavailable:
 *
 *   A. App is in the BACKGROUND (JS thread paused):
 *      The OS delivers the FCM notification as a system tray item.
 *      When the rider taps it, `addNotificationResponseReceivedListener`
 *      fires with the notification payload.
 *
 *   B. App is KILLED (process does not exist):
 *      Same as (A) but on cold start — expo-notifications provides
 *      `getLastNotificationResponseAsync()` which returns the tapped
 *      notification synchronously at app launch.
 *
 * In both cases we:
 *   1. Parse the `order:request` payload from `notification.data.payload`
 *   2. Write it to the module-level `pendingPushOffer` store
 *   3. Navigate to `/delivery-request`
 *
 * `useDeliveryRequest` reads `pendingPushOffer` on mount and calls
 * `setOffer()` with it so the screen renders exactly as it would for a
 * live socket event.
 *
 * Usage — mount once in app/_layout.tsx:
 *   usePushHandler();   // inside ThemedApp or RootLayout
 */
import { useEffect } from 'react';
import { useRouter } from 'expo-router';

import type { OrderRequestPayload } from '@/services/socket/socketClient';

// ─── Pending-offer store ─────────────────────────────────────────────────────
// Module-level variable — survives re-renders, zero React overhead.
// Written by the push handler before navigation; consumed + cleared by
// useDeliveryRequest on mount.
let _pendingPushOffer: OrderRequestPayload | null = null;

export function getPendingPushOffer(): OrderRequestPayload | null {
  return _pendingPushOffer;
}
export function clearPendingPushOffer(): void {
  _pendingPushOffer = null;
}

// ── SOCKET-driven offer handoff ─────────────────────────────────────────────
// Mirrors the push-offer pattern above but for in-foreground socket events.
// _layout.tsx writes here on `order:request`, useDeliveryRequest consumes
// it on mount of the /delivery-request screen so the UI populates instantly.
let _pendingSocketOffer: OrderRequestPayload | null = null;
export function getPendingSocketOffer(): OrderRequestPayload | null {
  return _pendingSocketOffer;
}
export function setPendingSocketOffer(offer: OrderRequestPayload): void {
  _pendingSocketOffer = offer;
}
export function clearPendingSocketOffer(): void {
  _pendingSocketOffer = null;
}

// ─── Notification parser ─────────────────────────────────────────────────────
function parseOrderPayload(data: Record<string, any>): OrderRequestPayload | null {
  if (data?.type !== 'order:request') return null;
  try {
    // The backend serialises the full payload as a JSON string in data.payload
    const raw = typeof data.payload === 'string'
      ? JSON.parse(data.payload)
      : data.payload;
    if (!raw?.orderId) return null;
    return raw as OrderRequestPayload;
  } catch {
    return null;
  }
}

// ─── Hook ────────────────────────────────────────────────────────────────────
export async function tryRegisterDevice(token: string, platform: 'ios' | 'android'): Promise<void> {
  try {
    const apiClient = (await import('@/services/api/client')).default;
    await apiClient.post('/api/driver/devices', { token, platform });
  } catch {
    // Backend may not yet expose /devices — silent fail.
  }
}

export function usePushHandler(): void {
  const router = useRouter();

  useEffect(() => {
    let Notifications: any = null;
    try {
      Notifications = require('expo-notifications');
    } catch {
      return; // expo-notifications not available — no-op
    }

    // ── Cold-start: app was killed, rider tapped the notification ───────────
    // getLastNotificationResponseAsync() resolves immediately on mount with
    // whatever notification the user tapped to open the app (or null).
    Notifications.getLastNotificationResponseAsync().then((response: any) => {
      if (!response) return;
      const data = response?.notification?.request?.content?.data ?? {};
      const offer = parseOrderPayload(data);
      if (!offer) return;
      _pendingPushOffer = offer;
      // Small delay so the root navigator has fully mounted
      setTimeout(() => router.replace('/(orders)/delivery-request'), 300);
    }).catch(() => {});

    // ── Foreground / background tap: app was running or backgrounded ────────
    const sub = Notifications.addNotificationResponseReceivedListener(
      (response: any) => {
        const data = response?.notification?.request?.content?.data ?? {};
        const offer = parseOrderPayload(data);
        if (!offer) return;
        _pendingPushOffer = offer;
        router.push('/(orders)/delivery-request');
      },
    );

    return () => {
      try { sub.remove(); } catch {}
    };
  }, [router]);
}
