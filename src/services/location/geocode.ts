/**
 * Geocoding service.
 *
 * Strategy:
 *   1. Prefer **Google Geocoding API** when a key is configured — gives us
 *      consistent international results and the canonical `formatted_address`
 *      Google shows on the map.
 *   2. Fall back to `expo-location`'s on-device geocoder when Google is
 *      unavailable (no key, offline, or quota exceeded). expo-location works
 *      well in most regions but is patchy for parts of South Asia, which is
 *      why Google is the default when a key is set.
 *
 * Required Google Cloud APIs:
 *   - Geocoding API
 *
 * Returns plain strings to keep the existing call-sites unchanged.
 */
import * as Location from 'expo-location';
import { GOOGLE_MAPS_API_KEY } from '@/shared/config/maps';

const GEOCODE_BASE = 'https://maps.googleapis.com/maps/api/geocode/json';

/* ------------------------------------------------------------------ */
/*  Internal helpers                                                  */
/* ------------------------------------------------------------------ */

async function googleReverse(lat: number, lng: number): Promise<string | null> {
  if (!GOOGLE_MAPS_API_KEY) return null;
  try {
    const url = `${GEOCODE_BASE}?latlng=${lat},${lng}&key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}`;
    const res = await fetch(url);
    const json = await res.json();
    if (json.status === 'OK' && Array.isArray(json.results) && json.results.length > 0) {
      return json.results[0].formatted_address as string;
    }
    if (__DEV__ && json.status && json.status !== 'OK') {
      console.warn('[geocode] reverse non-OK:', json.status, json.error_message);
    }
  } catch (e) {
    if (__DEV__) console.warn('[geocode] reverse fetch failed:', (e as Error).message);
  }
  return null;
}

async function googleForward(address: string): Promise<{ latitude: number; longitude: number }[] | null> {
  if (!GOOGLE_MAPS_API_KEY) return null;
  try {
    const url = `${GEOCODE_BASE}?address=${encodeURIComponent(address)}&key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}`;
    const res = await fetch(url);
    const json = await res.json();
    if (json.status === 'OK' && Array.isArray(json.results)) {
      return json.results.map((r: any) => ({
        latitude: r.geometry.location.lat,
        longitude: r.geometry.location.lng,
      }));
    }
    if (__DEV__ && json.status && json.status !== 'OK') {
      console.warn('[geocode] forward non-OK:', json.status, json.error_message);
    }
  } catch (e) {
    if (__DEV__) console.warn('[geocode] forward fetch failed:', (e as Error).message);
  }
  return null;
}

/* ------------------------------------------------------------------ */
/*  Public surface                                                    */
/* ------------------------------------------------------------------ */

export const geocodeService = {
  /**
   * Reverse geocode a coordinate to a human-readable address.
   * Tries Google first, falls back to on-device, returns "Unknown Location"
   * if both fail.
   */
  reverseGeocode: async (latitude: number, longitude: number): Promise<string> => {
    // 1) Google Geocoding API (preferred)
    const fromGoogle = await googleReverse(latitude, longitude);
    if (fromGoogle) return fromGoogle;

    // 2) Fallback: on-device
    try {
      const results = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (results.length > 0) {
        const { street, city, region, postalCode } = results[0];
        return `${street ? street + ', ' : ''}${city ?? ''}, ${region ?? ''} ${postalCode ?? ''}`.trim();
      }
    } catch (e) {
      if (__DEV__) console.warn('[geocode] expo reverse failed:', (e as Error).message);
    }

    return 'Unknown Location';
  },

  /**
   * Forward geocode an address string to a list of candidate coordinates.
   * Tries Google first, falls back to on-device.
   */
  geocode: async (address: string): Promise<{ latitude: number; longitude: number }[]> => {
    const fromGoogle = await googleForward(address);
    if (fromGoogle && fromGoogle.length > 0) return fromGoogle;

    try {
      const results = await Location.geocodeAsync(address);
      return results.map((r) => ({ latitude: r.latitude, longitude: r.longitude }));
    } catch (e) {
      if (__DEV__) console.warn('[geocode] expo geocode failed:', (e as Error).message);
      return [];
    }
  },
};
