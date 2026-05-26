/**
 * Google Directions API client.
 *
 * Fetches a driving route between two coordinates and returns:
 *   - the high-resolution route polyline (assembled from all steps)
 *   - total distance (km) and ETA (minutes)
 *   - the next manoeuvre's instruction + distance
 */
import { decodePolyline, LatLng } from '@/shared/utils/polyline';
import { GOOGLE_MAPS_API_KEY } from '@/shared/config/maps';

export type TravelMode = 'driving' | 'walking' | 'bicycling' | 'two_wheeler';

export interface DirectionsResult {
  coordinates: LatLng[];
  distanceKm: number;
  durationMin: number;
  bounds?: {
    northeast: LatLng;
    southwest: LatLng;
  };
  nextStep?: {
    instruction: string;
    distanceText: string;
  };
}

interface DirectionsArgs {
  origin: LatLng;
  destination: LatLng;
  waypoint?: LatLng | null;
  mode?: TravelMode;
  signal?: AbortSignal;
}

const BASE_URL = 'https://maps.googleapis.com/maps/api/directions/json';

const stripHtml = (html: string): string =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const toLatLngParam = (p: LatLng) => `${p.latitude},${p.longitude}`;

export async function fetchDirections({
  origin,
  destination,
  waypoint,
  mode = 'driving',
  signal,
}: DirectionsArgs): Promise<DirectionsResult | null> {
  if (!GOOGLE_MAPS_API_KEY) return null;

  const params: Record<string, string> = {
    origin: toLatLngParam(origin),
    destination: toLatLngParam(destination),
    mode,
    alternatives: 'false',
    key: GOOGLE_MAPS_API_KEY,
  };
  if (waypoint) params.waypoints = toLatLngParam(waypoint);

  const qs = Object.entries(params)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

  try {
    const res = await fetch(`${BASE_URL}?${qs}`, { signal });
    const json = await res.json();

    if (__DEV__) {
      console.log('[directions] Raw overview string:', json.routes?.[0]?.overview_polyline?.points?.substring(0, 100));
    }

    if (json.status !== 'OK' || !json.routes?.[0]) return null;

    const route = json.routes[0];
    const legs = Array.isArray(route.legs) ? route.legs : [];
    
    // HIGH PRECISION: Extract coordinates from every single step
    const allCoords: LatLng[] = [];
    legs.forEach((leg: any) => {
      leg.steps?.forEach((step: any) => {
        const stepPoints = decodePolyline(step.polyline?.points);
        allCoords.push(...stepPoints);
      });
    });

    const finalCoords = allCoords.length > 0 
      ? allCoords 
      : decodePolyline(route.overview_polyline?.points);

    if (__DEV__) {
      console.log('[directions] High-precision points extracted:', finalCoords.length);
    }

    const distanceMeters = legs.reduce((sum: number, l: any) => sum + (l.distance?.value ?? 0), 0);
    const durationSeconds = legs.reduce((sum: number, l: any) => sum + (l.duration?.value ?? 0), 0);

    const firstStep = legs[0]?.steps?.[0];
    const nextStep = firstStep
      ? {
          instruction: stripHtml(firstStep.html_instructions ?? ''),
          distanceText: firstStep.distance?.text ?? '',
        }
      : undefined;

    return {
      coordinates: finalCoords,
      distanceKm: Math.round((distanceMeters / 1000) * 10) / 10,
      durationMin: Math.round(durationSeconds / 60),
      bounds: route.bounds,
      nextStep,
    };
  } catch (err: any) {
    return null;
  }
}
