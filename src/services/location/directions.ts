/**
 * Google Directions API client.
 *
 * Fetches a driving route between two coordinates and returns:
 *   - the decoded route polyline (for `<Polyline coordinates={...} />`)
 *   - total distance (km) and ETA (minutes)
 *   - the next manoeuvre's instruction + distance (for the live nav card)
 *
 * Required:
 *   - GOOGLE_MAPS_API_KEY in `src/shared/config/maps.ts` (loaded from .env or
 *     app.json `expo.extra.googleMapsKey`).
 *   - "Directions API" enabled in the same Google Cloud project as the SDK key.
 *
 * Notes / caveats:
 *   - Calls the **client-side** Directions endpoint with the same key used by
 *     the maps SDK. Restrict that key by bundle id / package name in the
 *     Cloud console — never reuse a server-only key here.
 *   - We pass `alternatives=false` and a single waypoint to keep the response
 *     small; switch to `alternatives=true` if you need multiple route choices.
 *   - All errors are swallowed and `null` is returned. Callers fall back to
 *     the straight-line polyline they already render today.
 */
import { decodePolyline, LatLng } from '@/shared/utils/polyline';
import { GOOGLE_MAPS_API_KEY } from '@/shared/config/maps';

export type TravelMode = 'driving' | 'walking' | 'bicycling' | 'two_wheeler';

export interface DirectionsResult {
  /** Decoded polyline coordinates ready for `<Polyline />`. */
  coordinates: LatLng[];
  /** Total distance in kilometres (1 d.p.). */
  distanceKm: number;
  /** Total duration in minutes (rounded). */
  durationMin: number;
  /** Map-fit bounds returned by Directions API (for `fitToCoordinates`). */
  bounds?: {
    northeast: LatLng;
    southwest: LatLng;
  };
  /** Next-step manoeuvre, useful for the top nav card. */
  nextStep?: {
    /** HTML-stripped instruction, e.g. "Turn right onto MG Rd". */
    instruction: string;
    /** Distance to the next manoeuvre, e.g. "450 m". */
    distanceText: string;
  };
}

interface DirectionsArgs {
  origin: LatLng;
  destination: LatLng;
  /** Optional intermediate stop — used to insert the pickup hub between rider and customer. */
  waypoint?: LatLng | null;
  mode?: TravelMode;
  /** AbortSignal so React can cancel stale requests on re-render. */
  signal?: AbortSignal;
}

const BASE_URL = 'https://maps.googleapis.com/maps/api/directions/json';

const stripHtml = (html: string): string =>
  html
    .replace(/<[^>]+>/g, ' ')   // drop HTML tags
    .replace(/\s+/g, ' ')       // collapse whitespace
    .trim();

const toLatLngParam = (p: LatLng) => `${p.latitude},${p.longitude}`;

/**
 * Fetch a driving route from Google Directions API.
 * Returns `null` if the key is missing or the API errors — the caller should
 * fall back to a straight-line polyline.
 */
export async function fetchDirections({
  origin,
  destination,
  waypoint,
  mode = 'driving',
  signal,
}: DirectionsArgs): Promise<DirectionsResult | null> {
  if (!GOOGLE_MAPS_API_KEY) {
    if (__DEV__) {
      console.warn(
        '[directions] GOOGLE_MAPS_API_KEY is empty — set EXPO_PUBLIC_GOOGLE_MAPS_KEY in .env or expo.extra.googleMapsKey in app.json.',
      );
    }
    return null;
  }

  // Build query string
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

    if (json.status !== 'OK' || !Array.isArray(json.routes) || json.routes.length === 0) {
      if (__DEV__) {
        console.warn('[directions] non-OK response:', json.status, json.error_message);
      }
      return null;
    }

    const route = json.routes[0];
    const overview = route.overview_polyline?.points as string | undefined;
    const coordinates = decodePolyline(overview);

    // Sum legs (single waypoint = up to 2 legs)
    const legs: any[] = Array.isArray(route.legs) ? route.legs : [];
    const distanceMeters = legs.reduce((sum, l) => sum + (l.distance?.value ?? 0), 0);
    const durationSeconds = legs.reduce((sum, l) => sum + (l.duration?.value ?? 0), 0);

    // First step of the first leg = "next manoeuvre" for the rider.
    const firstStep = legs[0]?.steps?.[0];
    const nextStep = firstStep
      ? {
          instruction: stripHtml(firstStep.html_instructions ?? ''),
          distanceText: firstStep.distance?.text ?? '',
        }
      : undefined;

    return {
      coordinates,
      distanceKm: Math.round((distanceMeters / 1000) * 10) / 10,
      durationMin: Math.round(durationSeconds / 60),
      bounds: route.bounds,
      nextStep,
    };
  } catch (err: any) {
    // AbortError on unmount / re-render is expected — stay quiet.
    if (err?.name === 'AbortError') return null;
    if (__DEV__) console.warn('[directions] fetch failed:', err?.message ?? err);
    return null;
  }
}
