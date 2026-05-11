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
  refresh: () => Promise<void>;
  setStatus: (next: RiderDrivenStatus, opts?: { failureReason?: string; proofImageUrl?: string }) => Promise<ActiveOrder | null>;
  submitProof: (url: string) => Promise<ActiveOrder | null>;
  initialized: boolean;
  seed: (next: ActiveOrder) => void;
}

export function useActiveOrder(): UseActiveOrderResult {
  const [order, setOrder] = useState<ActiveOrder | null>(() => consumeActiveOrderHandoff());
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [initialized, setInitialized] = useState<boolean>(order !== null);
  const seededFromHandoff = useRef<boolean>(order !== null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let next: ActiveOrder | null = null;
      let attempts = 0;
      
      while (attempts < FETCH_RETRIES) {
        next = await orderService.getActive();
        if (next) break;
        attempts += 1;
        if (attempts < FETCH_RETRIES) {
          await new Promise<void>(r => setTimeout(r, FETCH_RETRY_DELAY_MS));
        }
      }
      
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

  // Server-driven status pings — re-pull the order so the FE never drifts.
  useSocketEvent('order:status_changed', useCallback(() => { void refresh(); }, [refresh]));
  useSocketEvent('order:cancelled', useCallback(() => { void refresh(); }, [refresh]));

  const setStatus = useCallback(
    async (next: RiderDrivenStatus, opts?: { failureReason?: string; proofImageUrl?: string }) => {
      if (!order) return null;
      const updated = await orderService.setStatus({ orderId: order.id, status: next, ...(opts ?? {}) });
      setOrder(updated);
      return updated;
    },
    [order],
  );

  const submitProof = useCallback(
    async (url: string) => {
      if (!order) return null;
      const updated = await orderService.submitProof(order.id, url);
      setOrder(updated);
      return updated;
    },
    [order],
  );

  return { order, loading, error, refresh, setStatus, submitProof, initialized, seed };
}
