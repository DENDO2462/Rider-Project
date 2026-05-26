/**
 * Active-order hook — single source of truth for OrdersScreen and
 * ActiveNavigationScreen.  Polls on mount; re-syncs on `order:status_changed`
 * from the socket.
 */
import { useCallback, useEffect, useState, useRef } from 'react';

import { orderService, type ActiveOrder, type RiderDrivenStatus } from '@/services/api/features/orders';
import { useSocketEvent } from '@/services/socket/useSocketEvent';
import {
  consumeActiveOrderHandoff,
  setActiveOrderHandoff,
} from '@/features/orders/state/activeOrderHandoff';

const FETCH_RETRIES = 4;
const FETCH_RETRY_DELAY_MS = 600;

interface UseActiveOrderResult {
  order: ActiveOrder | null;
  loading: boolean;
  error: string | null;
  /**
   * Set when the backend returned a transient warning (e.g.
   * `mission_data_unavailable`) instead of a hard failure. The UI should
   * keep the rider on the "syncing" state rather than the "no mission" state.
   */
  warning: string | null;
  refresh: () => Promise<void>;
  setStatus: (next: RiderDrivenStatus, opts?: { failureReason?: string; proofImageUrl?: string }) => Promise<ActiveOrder | null>;
  submitProof: (url: string) => Promise<ActiveOrder | null>;
  /**
   * Verify the customer-entered 4-digit OTP for the active order's
   * delivery handoff. Throws on mismatch; resolves on success.
   */
  verifyDeliveryOtp: (otp: string) => Promise<void>;
  initialized: boolean;
  seed: (next: ActiveOrder) => void;
}

export function useActiveOrder(): UseActiveOrderResult {
  const [order, setOrder] = useState<ActiveOrder | null>(() => consumeActiveOrderHandoff());
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [initialized, setInitialized] = useState<boolean>(order !== null);
  const seededFromHandoff = useRef<boolean>(order !== null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let next: ActiveOrder | null = null;
      let lastWarning: string | null = null;
      let attempts = 0;

      while (attempts < FETCH_RETRIES) {
        // `getActiveDetailed` exposes the backend's optional
        // `warning:'mission_data_unavailable'` flag — we keep retrying as
        // long as we see that warning so the UI can stay on "Syncing".
        const detailed = await orderService.getActiveDetailed();
        next = detailed.order;
        lastWarning = detailed.warning;
        if (next) break;
        attempts += 1;
        if (attempts < FETCH_RETRIES) {
          await new Promise<void>(r => setTimeout(r, FETCH_RETRY_DELAY_MS));
        }
      }

      setWarning(lastWarning);
      if (next || !seededFromHandoff.current) {
        setOrder(next);
      }
      seededFromHandoff.current = false;
    } catch (e: unknown) {
      const msg = (e as { message?: string } | undefined)?.message ?? 'Failed to load active order';
      setError(msg);
    } finally {
      setLoading(false);
      setInitialized(true);
    }
  }, []);

  const seed = useCallback((next: ActiveOrder) => {
    setOrder(next);
    setActiveOrderHandoff(next);
    seededFromHandoff.current = true;
    setInitialized(true);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Server-driven status pings — re-pull the order 
  useSocketEvent(
    'order:status_changed',
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const setStatus = useCallback(
    async (next: RiderDrivenStatus) => {
      if (!order) return null;
      setLoading(true);
      setError(null);
      try {
        const updated = await orderService.updateStatus(order.id, next);
        setOrder(updated);
        return updated;
      } catch (e: unknown) {
        const msg = (e as { message?: string } | undefined)?.message ?? 'Failed to update status';
        setError(msg);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [order],
  );

  const submitProof = useCallback(
    async (imageUri: string) => {
      if (!order) return null;
      setLoading(true);
      setError(null);
      try {
        await orderService.uploadProof(order.id, imageUri);
        // After proof upload, we re-fetch to get the updated proofImageUrl and potentially status.
        return await refresh().then(() => order);
      } catch (e: unknown) {
        const msg = (e as { message?: string } | undefined)?.message ?? 'Failed to upload proof';
        setError(msg);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [order, refresh],
  );

  const verifyDeliveryOtp = useCallback(
    async (otp: string) => {
      if (!order) return;
      setError(null);
      try {
        const result = await orderService.verifyOtp(order.id, otp);
        if (result.success) {
          setOrder(result.order);
        }
      } catch (e: unknown) {
        const msg = (e as { message?: string } | undefined)?.message ?? 'Invalid OTP';
        setError(msg);
        throw e;
      }
    },
    [order],
  );

  return {
    order,
    loading,
    error,
    warning,
    refresh,
    setStatus,
    submitProof,
    verifyDeliveryOtp,
    initialized,
    seed,
  };
}