import { useEffect, useState } from 'react';
import { LatLng } from 'react-native-maps';
import { directionsStore } from '@/services/location/directionsStore';
import { DirectionsResult } from '@/services/location/directions';

interface UseDirectionsArgs {
  origin: LatLng | null;
  destination: LatLng | null;
  waypoint?: LatLng | null;
  enabled?: boolean;
}

export function useDirections({
  origin,
  destination,
  waypoint,
  enabled = true,
}: UseDirectionsArgs) {
  const [route, setRoute] = useState<DirectionsResult | null>(directionsStore.getRoute());

  useEffect(() => {
    // Subscribe to global store updates
    const unsubscribe = directionsStore.subscribe((newRoute) => {
      setRoute(newRoute);
    });

    return () => { unsubscribe(); };
  }, []);

  useEffect(() => {
    if (enabled && origin && destination) {
      directionsStore.updateRoute({ origin, destination, waypoint });
    }
  }, [enabled, origin?.latitude, origin?.longitude, destination?.latitude, destination?.longitude, waypoint?.latitude, waypoint?.longitude]);

  return { 
    route, 
    loading: false, // manage via store if needed
    error: null,
    refresh: () => {
      if (origin && destination) {
        directionsStore.clear();
        directionsStore.updateRoute({ origin, destination, waypoint });
      }
    }
  };
}
