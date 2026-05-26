import React, { useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import { View, StyleSheet, Dimensions, ActivityIndicator } from 'react-native';
import { MapView, Circle, PROVIDER_GOOGLE } from '@/shared/components/map/MapView';
import * as Location from 'expo-location';
import { useLocation } from '@/features/map/hooks/useLocation';
import { useDemandData, DemandPoint } from '@/features/home/hooks/useDemandData';

const { width } = Dimensions.get('window');

export interface DemandHeatmapRef {
  locateUser: () => void;
}

export const DemandHeatmap = forwardRef<DemandHeatmapRef, { isFullScreen?: boolean }>(
  ({ isFullScreen = false }, ref) => {
    const { location } = useLocation();
    const { demandPoints, loading } = useDemandData();
    const mapRef = useRef<MapView>(null);

    const locateUser = async () => {
      let target = location;
      if (!target) {
        try {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status === 'granted') {
            const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
            target = {
              latitude: current.coords.latitude,
              longitude: current.coords.longitude,
              heading: current.coords.heading,
              speed: current.coords.speed,
            };
          }
        } catch (e) {
          if (__DEV__) console.warn('Failed to get one-time location:', e);
        }
      }

      if (mapRef.current && target) {
        mapRef.current.animateToRegion({
          latitude: target.latitude,
          longitude: target.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        }, 1000);
      }
    };

    useImperativeHandle(ref, () => ({
      locateUser
    }));

    // Only auto-locate on the very first valid location we get
    const hasAutoLocated = useRef(false);
    useEffect(() => {
      if (location && !hasAutoLocated.current) {
        locateUser();
        hasAutoLocated.current = true;
      }
    }, [location]);

    return (
      <View style={styles.container}>
        <MapView
          ref={mapRef as any}
          provider={PROVIDER_GOOGLE}
          style={styles.map}
          initialRegion={{
            latitude: location?.latitude || 12.9716,
            longitude: location?.longitude || 77.5946,
            latitudeDelta: 0.05,
            longitudeDelta: 0.05,
          }}
          showsUserLocation={true}
          showsMyLocationButton={false}
          scrollEnabled={true}
          zoomEnabled={true}
          rotateEnabled={false}
          pitchEnabled={false}
        >
          {demandPoints.map((point: DemandPoint) => {
            const KeyedFragment = React.Fragment as any;
            return (
              <KeyedFragment key={point.id}>
                <Circle
                  center={{ latitude: point.latitude, longitude: point.longitude }}
                  radius={1200}
                  fillColor={point.weight > 0.7 
                    ? 'rgba(239, 68, 68, 0.4)' 
                    : point.weight > 0.4 
                    ? 'rgba(245, 158, 11, 0.4)' 
                    : 'rgba(16, 185, 129, 0.3)'}
                  strokeColor="transparent"
                />
                <Circle
                  center={{ latitude: point.latitude, longitude: point.longitude }}
                  radius={600}
                  fillColor={point.weight > 0.7 
                    ? 'rgba(239, 68, 68, 0.8)' 
                    : point.weight > 0.4 
                    ? 'rgba(245, 158, 11, 0.8)' 
                    : 'rgba(16, 185, 129, 0.8)'}
                  strokeColor="transparent"
                />
              </KeyedFragment>
            );
          })}
        </MapView>
        {loading && demandPoints.length === 0 && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="small" color="#1800ad" />
          </View>
        )}
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: '100%',
    borderRadius: 25,
    overflow: 'hidden',
    backgroundColor: '#F1F5F9',
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
