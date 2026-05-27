/**
 * Location service — DUMMY MODE.
 * Operating zones and heatmap return Bengaluru fixture data.
 * Reverse geocoding still uses expo-location (on-device, free).
 */
import * as ExpoLocation from 'expo-location';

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

const DUMMY_ZONES: OperatingZone[] = [
  {
    id: 'zone-01',
    name: 'Koramangala',
    city: 'bengaluru',
    demandLevel: 'very_high',
    activeRiders: 14,
    activeOrders: 32,
    centerCoords: { latitude: 12.9352, longitude: 77.6245 },
    polygon: [
      [12.9289, 77.6172], [12.9289, 77.6318], [12.9415, 77.6318], [12.9415, 77.6172],
    ],
  },
  {
    id: 'zone-02',
    name: 'Indiranagar',
    city: 'bengaluru',
    demandLevel: 'high',
    activeRiders: 9,
    activeOrders: 21,
    centerCoords: { latitude: 12.9784, longitude: 77.6408 },
    polygon: [
      [12.9721, 77.6335], [12.9721, 77.6481], [12.9847, 77.6481], [12.9847, 77.6335],
    ],
  },
  {
    id: 'zone-03',
    name: 'HSR Layout',
    city: 'bengaluru',
    demandLevel: 'medium',
    activeRiders: 6,
    activeOrders: 12,
    centerCoords: { latitude: 12.9116, longitude: 77.6389 },
    polygon: [
      [12.9053, 77.6316], [12.9053, 77.6462], [12.9179, 77.6462], [12.9179, 77.6316],
    ],
  },
  {
    id: 'zone-04',
    name: 'Whitefield',
    city: 'bengaluru',
    demandLevel: 'high',
    activeRiders: 11,
    activeOrders: 27,
    centerCoords: { latitude: 12.9698, longitude: 77.7500 },
    polygon: [
      [12.9635, 77.7427], [12.9635, 77.7573], [12.9761, 77.7573], [12.9761, 77.7427],
    ],
  },
];

const DUMMY_HEATMAP: HeatmapPoint[] = [
  { latitude: 12.9352, longitude: 77.6245, weight: 1.0 },
  { latitude: 12.9300, longitude: 77.6200, weight: 0.85 },
  { latitude: 12.9400, longitude: 77.6280, weight: 0.75 },
  { latitude: 12.9784, longitude: 77.6408, weight: 0.9 },
  { latitude: 12.9750, longitude: 77.6360, weight: 0.7 },
  { latitude: 12.9820, longitude: 77.6450, weight: 0.65 },
  { latitude: 12.9116, longitude: 77.6389, weight: 0.6 },
  { latitude: 12.9080, longitude: 77.6340, weight: 0.55 },
  { latitude: 12.9150, longitude: 77.6420, weight: 0.5 },
  { latitude: 12.9698, longitude: 77.7500, weight: 0.8 },
  { latitude: 12.9660, longitude: 77.7460, weight: 0.7 },
  { latitude: 12.9730, longitude: 77.7540, weight: 0.65 },
];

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

  async listOperatingZones(_city = 'bengaluru'): Promise<OperatingZone[]> {
    return DUMMY_ZONES;
  },

  async getHeatmap(_args: { city?: string; bounds?: string } = {}): Promise<HeatmapPoint[]> {
    return DUMMY_HEATMAP;
  },
};
