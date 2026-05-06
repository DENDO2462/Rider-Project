import { Ionicons } from "@expo/vector-icons";
import { Stack, useRouter, useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { locationService, type OperatingZone } from "@/services/api/features/location";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, { Circle, Marker, PROVIDER_GOOGLE } from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";

// Providers & Hooks
import { useLocation } from "@/features/map/hooks/useLocation";
import { useTourStore } from '@/shared/store/tourStore';
import { useSpotlightTour } from '@/shared/hooks/useSpotlightTour';
import { useSettings } from "@/core/providers/SettingsContext";
import { useThemeColor } from "@/shared/hooks/use-theme-color";

// Feature Components & Constants
import { darkMapStyle } from "../constants/mapStyles";
import { ZoneCard } from "../components/ZoneCard";

const PRIMARY_BLUE = "#1800ad";

export default function OperatingZonesScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ showTour?: string }>();
  const { t } = useTranslation();
  const { location } = useLocation();
  const { darkMode } = useSettings();
  const mapRef = React.useRef<MapView>(null);
  const scrollRef = useRef<ScrollView>(null);
  const [isChanging, setIsChanging] = React.useState(false);
  const [zones, setZones] = useState<OperatingZone[]>([]);

  useEffect(() => {
    let cancelled = false;
    locationService
      .listOperatingZones()
      .then((list) => { if (!cancelled) setZones(list); })
      .catch(() => { /* silent fallback */ });
    return () => { cancelled = true; };
  }, []);

  // Precision Refs
  const refs = {
    map: useRef<View>(null),
    card: useRef<View>(null),
  };

  const { showWelcome } = useTourStore();
  const { onLayoutTarget } = useSpotlightTour();
  const [tourVisible, setTourVisible] = React.useState(params.showTour === 'true');

  React.useEffect(() => {
    if (!tourVisible) return;
    setTourVisible(false);
    showWelcome('zones', [
      { id: 'map', title: "Delivery Zone", desc: "Your current operating radius is shown on the map. You will only receive orders within this zone.", icon: "map-outline", iconType: "Ionicons", targetRef: refs.map },
      { id: 'card', title: "Change Zone", desc: "Moving to a new area? Request a zone change to start receiving missions in your new location.", icon: "swap-horizontal-outline", iconType: "Ionicons", targetRef: refs.card },
    ]);
  }, [tourVisible]);

  // Theme support
  const bgColor = useThemeColor({}, "background");
  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "subtext");
  const cardColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");

  const handleRequestChange = () => {
    setIsChanging(true);
    
    // Showcase location: Animate map to current location
    if (mapRef.current && location) {
      mapRef.current.animateToRegion({
        latitude: location.latitude,
        longitude: location.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      }, 1500);
    }

    // Delay navigation to allow showcase
    setTimeout(() => {
      router.push('/zone-change-success');
      setIsChanging(false);
    }, 2000);
  };

  return (
    <View style={[styles.container, { backgroundColor: bgColor }]}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* 🔴 PREMIUM MAP HEADER */}
      <View style={styles.mapHeader}>
        <MapView
          ref={mapRef}
          provider={PROVIDER_GOOGLE}
          style={styles.map}
          initialRegion={{
            latitude: location?.latitude || 12.9716,
            longitude: location?.longitude || 77.5946,
            latitudeDelta: 0.05,
            longitudeDelta: 0.05,
          }}
          customMapStyle={darkMode ? darkMapStyle : []}
        >
          <Circle
            center={{
              latitude: location?.latitude || 12.9716,
              longitude: location?.longitude || 77.5946,
            }}
            radius={3000}
            fillColor={
              darkMode ? "rgba(24, 0, 173, 0.1)" : "rgba(24, 0, 173, 0.05)"
            }
            strokeColor={PRIMARY_BLUE}
            strokeWidth={1}
          />
        </MapView>

        <SafeAreaView edges={["top"]} style={styles.headerOverlay}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={[styles.backBtn, { backgroundColor: cardColor }]}
            ref={refs.map}
            onLayout={onLayoutTarget('map')}
          >
            <Ionicons name="arrow-back" size={24} color={darkMode ? "#FFF" : PRIMARY_BLUE} />
          </TouchableOpacity>
        </SafeAreaView>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.cardOverlap}>
          <View ref={refs.card} onLayout={onLayoutTarget('card')}>
            <ZoneCard
              cardColor={cardColor}
              borderColor={borderColor}
              textColor={textColor}
              subtextColor={subtextColor}
              darkMode={darkMode}
              onRequestChange={handleRequestChange}
              zone={zones[0]}
            />
          </View>

          <View style={styles.noteBox}>
            <Ionicons name="time-outline" size={16} color={subtextColor} />
            <Text style={[styles.noteText, { color: subtextColor }]}>
              {t("zones.footer_note")}
            </Text>
          </View>
        </View>
      </ScrollView>

      {isChanging && (
        <View style={styles.loadingOverlay}>
          <View style={styles.loadingCard}>
             <Text style={styles.loadingText}>{t('zones.validating_location', 'Validating Location...')}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  mapHeader: {
    height: 350,
    width: "100%",
    overflow: "hidden",
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  headerOverlay: {
    position: "absolute",
    top: 0,
    left: 20,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.8)",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  cardOverlap: {
    marginTop: -60,
    paddingHorizontal: 20,
  },
  noteBox: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
    marginTop: 25,
    paddingHorizontal: 20,
  },
  noteText: {
    fontSize: 11,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 16,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 100,
  },
  loadingCard: {
    backgroundColor: "#FFF",
    paddingHorizontal: 25,
    paddingVertical: 15,
    borderRadius: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: "700",
    color: PRIMARY_BLUE,
  },
});