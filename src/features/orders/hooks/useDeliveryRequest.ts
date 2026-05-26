/**
 * `DeliveryRequestScreen` driver.
 *
 * Subscribes to the `order:request` socket event and exposes:
 *   • offer        — the most recently received offer
 *   • secondsLeft  — countdown from `expiresIn`
 *   • accept(id)   — POST /orders/:id/accept
 *   • reject(id)   — POST /orders/:id/reject
 *
 * The 45-second window is enforced server-side via the atomic SET NX EX, so
 * even if the FE timer drifts the rider can't claim a stale offer.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

import { orderService, type ActiveOrder, type RejectReason } from '@/services/api/features/orders';
import socketClient, { type OrderRequestPayload } from '@/services/socket/socketClient';
import { useSocketEvent } from '@/services/socket/useSocketEvent';
import { triggerOrderAlert, stopOrderAlert } from '@/services/notifications/orderAlert';
import { 
  getPendingPushOffer, 
  clearPendingPushOffer,
  getPendingSocketOffer,
  clearPendingSocketOffer
} from '@/services/notifications/pushHandler';
import { setActiveOrderHandoff } from '@/features/orders/state/activeOrderHandoff';

interface UseDeliveryRequestResult {
  offer: OrderRequestPayload | null;
  secondsLeft: number;
  accepting: boolean;
  rejecting: boolean;
  error: string | null;
  accept: () => Promise<AcceptResult>;
  reject: (reason?: RejectReason, note?: string) => Promise<void>;
  /** Manually load from the offer payload — used when the screen is opened directly. */
  setOffer: (offer: OrderRequestPayload | null) => void;
}

export interface AcceptResult { ok: boolean; order: ActiveOrder | null; }

export function useDeliveryRequest(): UseDeliveryRequestResult {
  const [offer, setOffer] = useState<OrderRequestPayload | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [accepting, setAccepting] = useState<boolean>(false);
  const [rejecting, setRejecting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Check for pending offers (handoff from global listener or push notification) on mount
  useEffect(() => {
    const socketOffer = getPendingSocketOffer();
    if (socketOffer) {
      console.log('[useDeliveryRequest] Found pending socket offer:', socketOffer.orderId);
      setOffer(socketOffer);
      setSecondsLeft(socketOffer.expiresIn ?? 45);
      clearPendingSocketOffer();
      void triggerOrderAlert();
      return;
    }

    const pushOffer = getPendingPushOffer();
    if (pushOffer) {
      console.log('[useDeliveryRequest] Found pending push offer:', pushOffer.orderId);
      setOffer(pushOffer);
      setSecondsLeft(pushOffer.expiresIn ?? 45);
      clearPendingPushOffer();
      void triggerOrderAlert();
    }
  }, []);

  // Listen for the realtime offer.  Each new offer resets the countdown
  // and fires the device alert (sound + vibration + haptic).  These cues
  // are mandatory — see SettingsContext for the rationale.
  useSocketEvent(
    'order:request',
    useCallback((payload: OrderRequestPayload) => {
      setOffer(payload);
      setSecondsLeft(payload.expiresIn ?? 45);
      setError(null);
      void triggerOrderAlert();
    }, []),
  );

  useEffect(() => {
    if (!offer) return;
    if (tickRef.current) clearInterval(tickRef.current);
    tickRef.current = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          if (tickRef.current) clearInterval(tickRef.current);
          tickRef.current = null;
          return 0;
        }
        return s - 1;
      });
    }, 1_000);
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
      tickRef.current = null;
    };
  }, [offer]);

  const accept = useCallback(async (): Promise<AcceptResult> => {
    if (!offer || accepting) return { ok: false, order: null };
    setAccepting(true);
    setError(null);
    void stopOrderAlert();
    try {
      const order = await orderService.accept(offer.orderId);
      if (order) setActiveOrderHandoff(order);
      return { ok: true, order: order ?? null };
    } catch (e: unknown) {
      const msg = (e as { message?: string } | undefined)?.message ?? 'Could not accept order';
      setError(msg);
      return { ok: false, order: null };
    } finally {
      setAccepting(false);
    }
  }, [offer, accepting]);

  const reject = useCallback(
    async (reason: RejectReason = 'other', note?: string): Promise<void> => {
      if (!offer || rejecting) return;
      setRejecting(true);
      setError(null);
      void stopOrderAlert();
      try {
        await orderService.reject(offer.orderId, reason, note);
        // Optionally let the rider know via the socket — we already informed the server.
        socketClient.emitGoingOnline; // noop reference to avoid tree-shaking
      } catch (e: unknown) {
        const msg = (e as { message?: string } | undefined)?.message ?? 'Rejection failed';
        setError(msg);
      } finally {
        setRejecting(false);
      }
    },
    [offer, rejecting],
  );

  return {
    offer,
    secondsLeft,
    accepting,
    rejecting,
    error,
    accept,
    reject,
    setOffer,
  };
}