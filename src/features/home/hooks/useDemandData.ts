/**
 * Demand-heatmap hook.
 *
 * Strategy (in order):
 *   1. Try the dedicated `/api/driver/location/heatmap` endpoint (Redis-cached
 *      60 s server-side, plus a 30 s client poll).  This is the real
 *      city-wide demand signal — when the backend ships it, this is the
 *      preferred source.
 *
 *   2. Fall-back: derive demand points from `/api/driver/orders/available`.
 *      Every available pickup is a real, current piece of customer demand
 *      that needs a rider, so clustering those gives an accurate "where the
 *      orders are right now" picture without needing a new endpoint.
 *
 *   3. Last resort: empty array — UI renders an empty state, no crash.
 */
import { useEffect, useState } from 'react';

import { useLocation } from '@/features/map/hooks/useLocation';
import { locationService } from '@/services/api/features/location';
import { orderService } from '@/services/api/features/orders';

export interface DemandPoint {
  id: string;
  latitude: number;
  longitude: number;
  weight: number; // 0 → 1 intensity
}

const REFRESH_MS = 30_000;
const BOX_HALF_DEG = 0.01;     // ~1.1 km
const CLUSTER_DEG  = 0.0025;   // ~275 m grid bucket

const aggregateAvailableToHeatmap = (
  available: Array<{ hubCoords: { latitude: number; longitude: number } | null | undefined }>,
): DemandPoint[] => {
  const buckets = new Map<string, { lat: number; lng: number; count: number }>();
  for (const o of available) {
    const lat = Number(o.hubCoords?.latitude);
    const lng = Number(o.hubCoords?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat === 0 || lng === 0) continue;

    const key = `${Math.round(lat / CLUSTER_DEG)}:${Math.round(lng / CLUSTER_DEG)}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.lat = (existing.lat * existing.count + lat) / (existing.count + 1);
      existing.lng = (existing.lng * existing.count + lng) / (existing.count + 1);
      existing.count += 1;
    } else {
      buckets.set(key, { lat, lng, count: 1 });
    }
  }

  const max = Math.max(1, ...Array.from(buckets.values()).map((b) => b.count));
  let i = 0;
  return Array.from(buckets.values()).map((b) => ({
    id: `available-${i++}`,
    latitude: b.lat,
    longitude: b.lng,
    weight: Math.max(0.25, Math.min(1, b.count / max)),
  }));
};

export const useDemandData = () => {
  const { location } = useLocation();
  const [demandPoints, setDemandPoints] = useState<DemandPoint[]>([]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const bounds = location
          ? `${location.latitude - BOX_HALF_DEG},${location.longitude - BOX_HALF_DEG},${location.latitude + BOX_HALF_DEG},${location.longitude + BOX_HALF_DEG}`
          : undefined;
        const points = await locationService.getHeatmap(
          bounds ? { city: 'bengaluru', bounds } : { city: 'bengaluru' },
        );

        if (cancelled) return;

        if (points.length > 0) {
          setDemandPoints(
            points.map((p, i) => ({
              id: `demand-${i}`,
              latitude: p.latitude,
              longitude: p.longitude,
              weight: p.weight,
            })),
          );
          return;
        }

        try {
          const available = await orderService.getAvailable();
          if (cancelled) return;
          setDemandPoints(aggregateAvailableToHeatmap(available));
        } catch (e) {
          if (__DEV__) console.warn('[heatmap] fallback fetch failed', (e as Error).message);
          if (!cancelled) setDemandPoints([]);
        }
      } catch (e) {
        if (__DEV__) console.warn('[heatmap] fetch failed', (e as Error).message);
      }
    };

    void load();
    const interval = setInterval(() => void load(), REFRESH_MS);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [location?.latitude, location?.longitude]);

  return { demandPoints };
};
