/**
 * Location service.
 *
 * Driver-service does NOT expose /api/v1/location/*. Reverse geocoding is
 * handled with `expo-location` (free, on-device). Operating zones and the
 * heatmap return empty arrays so screens render an empty state instead of
 * crashing — when the customer-app or admin endpoints become available
 * behind nginx, swap these in.
 *
 * The exported surface matches the previous version so screens/hooks don't
 * need updates.
 */
import * as ExpoLocation from 'expo-location';
import apiClient from '../client';

export const LOCATION_ENDPOINTS = {
  OPERATING_ZONES: '/api/driver/location/operating-zones',
  HEATMAP: '/api/driver/location/heatmap',
} as const;

export interface Geocode {
  formattedAddress: string;
  city: string | null;
  state: string | null;
  pincode: string | null;
}

export interface OperatingZone {
  id: string;
  name: string;
  city: string;
  demandLevel: 'low' | 'medium' | 'high' | 'very_high';
  activeRiders: number;
  activeOrders: number;
  polygon: [number, number][];
  centerCoords: { latitude: number; longitude: number };
}

export interface HeatmapPoint {
  latitude: number;
  longitude: number;
  weight: number;
}

const EMPTY_GEOCODE: Geocode = {
  formattedAddress: '',
  city: null,
  state: null,
  pincode: null,
};

interface Envelope<T> {
  success: true;
  data: T;
}

export const locationService = {
  async reverseGeocode(lat: number, lng: number): Promise<Geocode> {
    try {
      const results = await ExpoLocation.reverseGeocodeAsync({ latitude: lat, longitude: lng });
      if (Array.isArray(results) && results.length > 0) {
        const r = results[0];
        const parts = [r.name, r.street, r.city, r.region, r.postalCode]
          .filter((p): p is string => typeof p === 'string' && p.length > 0);
        return {
          formattedAddress: parts.join(', '),
          city: r.city ?? null,
          state: r.region ?? null,
          pincode: r.postalCode ?? null,
        };
      }
    } catch {
      /* fall through to empty */
    }
    return EMPTY_GEOCODE;
  },

  async listOperatingZones(city = 'bengaluru'): Promise<OperatingZone[]> {
    try {
      const { data } = await apiClient.get<Envelope<OperatingZone[]>>(LOCATION_ENDPOINTS.OPERATING_ZONES, {
        params: { city },
      });
      return Array.isArray(data?.data) ? data.data : [];
    } catch {
      return [];
    }
  },

  async getHeatmap(args: { city?: string; bounds?: string } = {}): Promise<HeatmapPoint[]> {
    try {
      const { data } = await apiClient.get<Envelope<HeatmapPoint[]>>(LOCATION_ENDPOINTS.HEATMAP, {
        params: { city: args.city ?? 'bengaluru', bounds: args.bounds },
      });
      return Array.isArray(data?.data) ? data.data : [];
    } catch {
      return [];
    }
  },
};
