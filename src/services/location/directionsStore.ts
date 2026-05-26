import { LatLng } from 'react-native-maps';
import { DirectionsResult, fetchDirections } from '@/services/location/directions';

// GLOBAL STORE - This survives EVERY re-render, unmount, and flicker.
// It is completely decoupled from the React component lifecycle.
class DirectionsStore {
  private static instance: DirectionsStore;
  private route: DirectionsResult | null = null;
  private listeners: Set<(route: DirectionsResult | null) => void> = new Set();
  private lastParams: string = '';
  private loading: boolean = false;

  private constructor() {}

  static getInstance() {
    if (!DirectionsStore.instance) {
      DirectionsStore.instance = new DirectionsStore();
    }
    return DirectionsStore.instance;
  }

  subscribe(listener: (route: DirectionsResult | null) => void) {
    this.listeners.add(listener);
    listener(this.route); // send current state
    return () => this.listeners.delete(listener);
  }

  async updateRoute(params: { origin: LatLng, destination: LatLng, waypoint?: LatLng | null }) {
    const key = JSON.stringify(params);
    if (key === this.lastParams || this.loading) return;

    this.loading = true;
    this.lastParams = key;

    try {
      const result = await fetchDirections({
        origin: params.origin,
        destination: params.destination,
        waypoint: params.waypoint ?? null,
        mode: 'driving',
      });

      if (result) {
        this.route = result;
        this.listeners.forEach(l => l(this.route));
      }
    } catch (e) {
      console.warn('[DirectionsStore] Error:', e);
    } finally {
      this.loading = false;
    }
  }

  getRoute() { return this.route; }
  clear() { 
    this.route = null;
    this.lastParams = '';
    this.listeners.forEach(l => l(null));
  }
}

export const directionsStore = DirectionsStore.getInstance();
