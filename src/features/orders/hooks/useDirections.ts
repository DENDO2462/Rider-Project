/**
 * useDirections — fetches a Google Directions route between rider/origin and
 * destination, optionally via a hub waypoint. Re-fetches when any of the
 * coordinates change (only when they move enough to matter — see
 * SIGNIFICANT_MOVE_M) so we don't burn quota on every GPS tick.
 *
 * Returns:
 *   - `route`         — DirectionsResult or null while loading / on failure
 *   - `loading`       — boolean
 *   - `error`         — string | null
 *   - `refresh()`     — manually force a re-fetch
 *
 * Failure mode: returns `null` for `route` so the screen falls back to the
 * straight-line polyline it already renders.
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import { fetchDirections, type DirectionsResult } from '@/services/location/directions';
import type { LatLng } from '@/shared/utils/polyline';

interface UseDirectionsArgs {
  origin: LatLng | null | undefined;
  destination: LatLng | null | undefined;
  /** Optional intermediate stop (e.g. the pickup hub between rider and customer). */
  waypoint?: LatLng | null | undefined;
  /** Auto-fetch on mount and when coordinates change. Default: true. */
  enabled?: boolean;
}

// Don't re-fetch the route for tiny GPS jitter (≤ 30 m) — saves API calls and
// keeps the polyline visually stable. Only matters for the `origin` (rider).
const SIGNIFICANT_MOVE_M = 30;

const distMeters = (a: LatLng, b: LatLng): number => {
  const dLat = (b.latitude - a.latitude) * 111_111;
  const dLng = (b.longitude - a.longitude) * 111_111 * Math.cos((a.latitude * Math.PI) / 180);
  return Math.sqrt(dLat * dLat + dLng * dLng);
};

export function useDirections({
  origin,
  destination,
  waypoint,
  enabled = true,
}: UseDirectionsArgs) {
  const [route, setRoute] = useState<DirectionsResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lastOriginRef = useRef<LatLng | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const run = useCallback(
    async (force = false) => {
      if (!enabled || !origin || !destination) return;

      // Skip if rider barely moved and we already have a route — saves quota.
      const last = lastOriginRef.current;
      if (
        !force &&
        last &&
        route &&
        distMeters(last, origin) < SIGNIFICANT_MOVE_M
      ) {
        return;
      }

      // Cancel any in-flight request.
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError(null);

      const result = await fetchDirections({
        origin,
        destination,
        waypoint: waypoint ?? null,
        mode: 'driving',
        signal: controller.signal,
      });

      // The request was superseded — bail without touching state.
      if (controller.signal.aborted) return;

      if (result) {
        setRoute(result);
        lastOriginRef.current = origin;
      } else {
        setError('Unable to fetch directions');
      }
      setLoading(false);
    },
    // We intentionally exclude `route` from the deps so we don't re-run on
    // our own state update — the rider-position check is just an early-exit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      enabled,
      origin?.latitude,
      origin?.longitude,
      destination?.latitude,
      destination?.longitude,
      waypoint?.latitude,
      waypoint?.longitude,
    ],
  );

  useEffect(() => {
    run();
    return () => abortRef.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);

  const refresh = useCallback(() => run(true), [run]);

  return { route, loading, error, refresh };
}
