import { useSettings } from "@/core/providers/SettingsContext";
import { useLocation } from "@/features/map/hooks/useLocation";
import { useActiveOrder } from "@/features/orders/hooks/useActiveOrder";
import { useDirections } from "@/features/orders/hooks/useDirections";
import {
  MapView,
  Marker,
  Polyline,
  PROVIDER_GOOGLE,
} from "@/shared/components/map/MapView";
import { useThemeColor } from "@/shared/hooks/use-theme-color";
import { ms, vs } from "@/shared/utils/responsive";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

// Premium Dark Map Style -- passed to Google Maps via `customMapStyle`.
// This is Google's "JSON style" format (the same one you'd export from
// https://mapstyle.withgoogle.com/). It is NOT a Mapbox style -- the visual
// look is just inspired by a similar dark theme.
const mapStyle = [
  { elementType: "geometry", stylers: [{ color: "#0f172a" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#94a3b8" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#1e293b" }] },
  {
    featureType: "administrative.locality",
    elementType: "labels.text.fill",
    stylers: [{ color: "#cbd5e1" }],
  },
  {
    featureType: "poi",
    elementType: "labels.text.fill",
    stylers: [{ color: "#cbd5e1" }],
  },
  {
    featureType: "poi.park",
    elementType: "geometry",
    stylers: [{ color: "#064e3b" }],
  },
  {
    featureType: "poi.park",
    elementType: "labels.text.fill",
    stylers: [{ color: "#10b981" }],
  },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#1e293b" }],
  },
  {
    featureType: "road",
    elementType: "geometry.stroke",
    stylers: [{ color: "#334155" }],
  },
  {
    featureType: "road",
    elementType: "labels.text.fill",
    stylers: [{ color: "#94a3b8" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry",
    stylers: [{ color: "#334155" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry.stroke",
    stylers: [{ color: "#1e293b" }],
  },
  {
    featureType: "road.highway",
    elementType: "labels.text.fill",
    stylers: [{ color: "#facc15" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#1e1b4b" }],
  },
  {
    featureType: "water",
    elementType: "labels.text.fill",
    stylers: [{ color: "#4f46e5" }],
  },
];

const PRIMARY_BLUE = '#1800ad';

export default function ActiveNavigation() {
  const router = useRouter();
  const { t } = useTranslation();
  const { order: activeOrder, setStatus, loading: orderLoading, initialized, refresh } = useActiveOrder();
  const { location } = useLocation();
  const mapRef = useRef<MapView>(null);
  const mapInitialized = useRef(false);

  // Theme support
  const bgColor = useThemeColor({}, "background");
  const textColor = useThemeColor({}, "text");

  // 3-second grace window to allow retries to land before showing "No active mission"
  const [graceExpired, setGraceExpired] = useState(false);
  useEffect(() => {
    const handle = setTimeout(() => setGraceExpired(true), 3000);
    return () => clearTimeout(handle);
  }, []);

  if (!initialized || (orderLoading && !activeOrder) || (!activeOrder && !graceExpired)) {
    return (
      <View style={[styles.container, { backgroundColor: bgColor, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={PRIMARY_BLUE} />
        <Text style={{ marginTop: 20, color: textColor, fontWeight: '700' }}>{t('nav_live.syncing')}</Text>
      </View>
    );
  }

  if (!activeOrder && !orderLoading) {
    return (
      <View style={[styles.container, { backgroundColor: bgColor, justifyContent: 'center', alignItems: 'center' }]}>
        <MaterialCommunityIcons name="alert-circle-outline" size={48} color={textColor} />
        <Text style={{ marginTop: 20, color: textColor, fontWeight: '700' }}>{t('nav_live.no_active_mission')}</Text>
        <TouchableOpacity 
          style={{ marginTop: 20, padding: 15, backgroundColor: PRIMARY_BLUE, borderRadius: 10 }}
          onPress={() => refresh()}
        >
          <Text style={{ color: '#FFF', fontWeight: '900' }}>{t('nav_live.retry')}</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={{ marginTop: 10, padding: 10 }}
          onPress={() => router.replace('/orders')}
        >
          <Text style={{ color: textColor, opacity: 0.6 }}>{t('nav_live.go_back')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const subtextColor = useThemeColor({}, "subtext");
  const cardColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");
  const cardAltColor = useThemeColor({}, "cardSecondary");

  const { darkMode } = useSettings();
  const isDark = darkMode;

  // Animation for the rider pulse
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(1.8, { duration: 1500, easing: Easing.out(Easing.quad) }),
      -1,
      true,
    );
  }, []);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
    opacity: 0.15 + (1.8 - pulse.value) * 0.5,
  }));

  // Real coords from /orders/active
  const hubCoords = activeOrder?.hubCoords ?? null;
  const destCoords = activeOrder?.destCoords ?? null;

  /**
   * Pick the next leg the rider should drive based on order status:
   *   - before pickup  -> rider -> hub
   *   - after pickup   -> rider -> destination
   *
   * Once we've picked the active leg we ask Google Directions for the real
   * road geometry. Falls back to a straight-line polyline if the API errors
   * or the key isn't configured.
   */
  const beforePickup =
    activeOrder?.status === "accepted" || activeOrder?.status === "assigned";

  // To show the full routing from Vendor to Destination as requested:
  // We set Customer as the final destination and Hub as the waypoint if we haven't picked up yet.
  const destination = destCoords;
  const waypoint = beforePickup ? hubCoords : null;

  const origin = useMemo(() => {
    if (!location) return null;
    return { latitude: location.latitude, longitude: location.longitude };
  }, [location?.latitude, location?.longitude]);

  // SMART FALLBACK: if GPS isn't ready yet, centre on the Hub so the rider
  // immediately sees the mission markers instead of a generic Bangalore tile.
  // Memoised on hubCoords only so the map doesn't keep snapping back to the
  // hub once the rider's GPS arrives.
  const initialMapRegion = useMemo(() => {
    const base =
      location ??
      hubCoords ??
      destCoords ??
      { latitude: 12.9716, longitude: 77.5946 };
    return {
      latitude: base.latitude,
      longitude: base.longitude,
      latitudeDelta: 0.015,
      longitudeDelta: 0.015,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hubCoords?.latitude, hubCoords?.longitude]);

  const { route } = useDirections({
    origin,
    destination,
    waypoint,
    enabled: !!origin && !!destination,
  });

  // Use the API route if we got one; otherwise fall back to a straight-line
  // multi-segment polyline so the screen still renders something useful when
  // Directions is unavailable OR while we're still waiting on GPS for `origin`.
  const polylineCoords = useMemo(() => {
    if (route?.coordinates && route.coordinates.length > 1)
      return route.coordinates;
    if (hubCoords && destCoords) {
      const segments = origin
        ? [origin, hubCoords, destCoords]
        : [hubCoords, destCoords];
      return segments.map((s) => ({ latitude: s.latitude, longitude: s.longitude }));
    }
    return [];
  }, [route, origin, hubCoords, destCoords]);

  // ETA / distance -- prefer Directions, fall back to backend pre-baked values.
  const distance = route?.distanceKm ?? activeOrder?.distance ?? 0;
  const time =
    route?.durationMin ??
    (() => {
      const raw = activeOrder?.estimatedTime;
      if (!raw) return 0;
      const m = raw.match(/(\d+)/);
      return m ? parseInt(m[1], 10) : 0;
    })();

  // Top nav card -- real next manoeuvre when we have one, otherwise use the
  // i18n placeholder that was there before.
  const nextStepInstruction =
    route?.nextStep?.instruction || t("nav_live.turn_instruction");
  const nextStepDistance = route?.nextStep?.distanceText || "";

  // Auto-fit the map to the full route once it's available so the rider can
  // see hub + destination in one frame.
  // Auto-fit the map to the full route (or the straight-line fallback) once
  // any markers/polyline are available. The 1 s delay lets the native map
  // finish layout — fitting earlier on Android can no-op silently.
  useEffect(() => {
    if (!mapRef.current || polylineCoords.length < 2) return;
    const handle = setTimeout(() => {
      try {
        mapRef.current?.fitToCoordinates(polylineCoords, {
          edgePadding: { top: 100, right: 50, bottom: 300, left: 50 },
          animated: true,
        });
        mapInitialized.current = true;
      } catch {
        /* fitToCoordinates is native-only; web stub will throw */
      }
    }, 1000);
    return () => clearTimeout(handle);
  }, [polylineCoords]);

  const handleComplete = async () => {
    if (!activeOrder) {
      router.replace("/orders");
      return;
    }
    try {
      // Walk through the next valid transition.
      switch (activeOrder.status) {
        case "accepted":
          await setStatus("picked_up");
          break;
        case "picked_up":
          await setStatus("en_route");
          break;
        case "en_route":
          await setStatus("arrived");
          break;
        case "arrived":
          // Delivery proof + final transition belongs in a dedicated capture
          // screen -- for now route there. Until that screen ships, the
          // backend will reject DELIVERED without `proofImageUrl` so we leave
          // the rider on the arrived state.
          router.replace("/orders");
          return;
        default:
          break;
      }
    } catch (e) {
      if (__DEV__)
        console.warn("Status transition failed:", (e as Error).message);
    }
    router.replace("/orders");
  };

  return (
    <View style={[styles.container, { backgroundColor: bgColor }]}>
      {/* REAL-TIME GOOGLE MAP -- provider={PROVIDER_GOOGLE} forces the native
          Google Maps SDK on both iOS and Android. The dark "mapStyle" array
          above is Google's customMapStyle JSON format. */}
      <View style={styles.mapContainer}>
        <MapView
          ref={mapRef}
          provider={PROVIDER_GOOGLE}
          style={styles.map}
          customMapStyle={isDark ? mapStyle : []}
          // Uncontrolled: only set the *initial* region so fitToCoordinates
          // and the rider's pinch/pan gestures don't fight a controlled
          // `region` prop that keeps yanking the camera back.
          initialRegion={initialMapRegion}
          showsUserLocation
          showsMyLocationButton={false}
          loadingEnabled
        >
          {location && (
            <Marker
              coordinate={{
                latitude: location.latitude,
                longitude: location.longitude,
              }}
              anchor={{ x: 0.5, y: 0.5 }}
            >
              <View style={styles.markerWrapper}>
                <Animated.View style={[styles.pulseCircle, pulseStyle]} />
                <View style={styles.solidMarker}>
                  <MaterialCommunityIcons
                    name="motorbike"
                    size={20}
                    color="#fff"
                  />
                </View>
              </View>
            </Marker>
          )}

          {/* ROUTE POLYLINE -- Google Directions API result (or straight-line fallback) */}
          {polylineCoords.length > 1 && (
            <Polyline
              coordinates={polylineCoords}
              strokeColor={isDark ? "#818cf8" : "#1800ad"}
              strokeWidth={4}
              lineDashPattern={[0]}
            />
          )}

          {/* PICKUP -- hub coords from /orders/active */}
          {hubCoords && (
            <Marker coordinate={hubCoords}>
              <View style={styles.destPin}>
                <View style={styles.destLabel}>
                  <Text style={styles.destLabelText}>PICKUP</Text>
                </View>
                <Ionicons name="location" size={40} color="#EF4444" />
              </View>
            </Marker>
          )}

          {/* DROP -- destination coords from /orders/active */}
          {destCoords && (
            <Marker coordinate={destCoords}>
              <View style={styles.destPin}>
                <View
                  style={[styles.destLabel, { backgroundColor: "#10B981" }]}
                >
                  <Text style={styles.destLabelText}>DROP</Text>
                </View>
                <Ionicons name="location" size={40} color="#10B981" />
              </View>
            </Marker>
          )}
        </MapView>

        <LinearGradient
          colors={[
            isDark ? "rgba(15, 23, 42, 0.4)" : "rgba(255,255,255,0.3)",
            "transparent",
            isDark ? "rgba(15, 23, 42, 0.5)" : "rgba(255,255,255,0.4)",
          ]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      </View>

      {/* TOP NAVIGATION CARD */}
      <SafeAreaView edges={["top"]} style={styles.topOverlay}>
        <View style={styles.navCard}>
          <View style={styles.navIconBox}>
            <MaterialCommunityIcons
              name="arrow-right-top-bold"
              size={32}
              color="#fff"
            />
          </View>
          <View style={styles.navTextContainer}>
            {/* Distance to next manoeuvre -- pulled from Directions API; the
                "450m" hardcoded string has been removed. */}
            {!!nextStepDistance && (
              <Text style={styles.turnDist}>{nextStepDistance}</Text>
            )}
            <Text style={styles.turnTitle}>{nextStepInstruction}</Text>
          </View>
        </View>
      </SafeAreaView>

      {/* BOTTOM ACTION SHEET */}
      <View
        style={[
          styles.bottomSheet,
          {
            backgroundColor: cardColor,
            borderColor: borderColor,
            borderTopWidth: isDark ? 1 : 0,
          },
        ]}
      >
        <View style={[styles.sheetHandle, { backgroundColor: borderColor }]} />
        <View style={styles.missionDetails}>
          <View style={styles.infoGroup}>
            <Text style={[styles.infoLabel, { color: subtextColor }]}>
              {t("nav_live.time_left")}
            </Text>
            <Text style={[styles.infoValue, { color: textColor }]}>
              {t("nav_live.min", { count: time })}
            </Text>
          </View>
          <View
            style={[styles.dividerVertical, { backgroundColor: borderColor }]}
          />
          <View style={styles.infoGroup}>
            <Text style={[styles.infoLabel, { color: subtextColor }]}>
              {t("nav_live.distance")}
            </Text>
            <Text style={[styles.infoValue, { color: textColor }]}>
              {t("nav_live.km", { count: distance })}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.addressBox,
            { backgroundColor: cardAltColor, borderColor: borderColor },
          ]}
        >
          <View
            style={[
              styles.addressIcon,
              { backgroundColor: isDark ? "#1e1b4b" : "#EEF2FF" },
            ]}
          >
            <Ionicons
              name={beforePickup ? "storefront" : "pin"}
              size={20}
              color={isDark ? "#818cf8" : "#1800ad"}
            />
          </View>
          <View style={styles.addressTextContent}>
            <Text style={[styles.addressTitle, { color: textColor }]}>
              {beforePickup
                ? activeOrder?.hubName
                : activeOrder?.customerName || "Destination"}
            </Text>
            <Text style={[styles.addressSub, { color: subtextColor }]}>
              {beforePickup
                ? activeOrder?.hubAddress
                : activeOrder?.deliveryAddress}
            </Text>
          </View>
        </View>

        <TouchableOpacity style={styles.completeBtn} onPress={handleComplete}>
          <Text style={styles.completeBtnText}>{t("nav_live.arrived")}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  mapContainer: {
    flex: 1,
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  markerWrapper: {
    width: ms(60),
    height: ms(60),
    justifyContent: "center",
    alignItems: "center",
  },
  pulseCircle: {
    width: ms(40),
    height: ms(40),
    borderRadius: ms(20),
    backgroundColor: "#1800ad",
    position: "absolute",
  },
  solidMarker: {
    width: ms(28),
    height: ms(28),
    borderRadius: ms(14),
    backgroundColor: "#1800ad",
    borderWidth: 2,
    borderColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
  },
  destPin: {
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 10,
  },
  destLabel: {
    backgroundColor: "#EF4444",
    paddingHorizontal: ms(10),
    paddingVertical: ms(4),
    borderRadius: ms(8),
    marginBottom: -ms(5),
    zIndex: 10,
  },
  destLabelText: {
    color: "#FFF",
    fontSize: ms(10),
    fontWeight: "900",
  },
  topOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: ms(20),
    paddingTop: vs(10),
  },
  navCard: {
    backgroundColor: "#22C55E",
    borderRadius: ms(20),
    padding: ms(20),
    flexDirection: "row",
    alignItems: "center",
    shadowColor: "#22C55E",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 15,
    elevation: 8,
  },
  navIconBox: {
    width: ms(50),
    height: ms(50),
    borderRadius: ms(12),
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: ms(20),
  },
  navTextContainer: {
    flex: 1,
  },
  turnDist: {
    fontSize: ms(24),
    fontWeight: "900",
    color: "#fff",
  },
  turnTitle: {
    fontSize: ms(14),
    color: "rgba(255,255,255,0.8)",
    fontWeight: "600",
  },
  bottomSheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: ms(35),
    borderTopRightRadius: ms(35),
    padding: ms(25),
    paddingTop: vs(15),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 20,
  },
  sheetHandle: {
    width: ms(40),
    height: ms(5),
    borderRadius: ms(5),
    alignSelf: "center",
    marginBottom: vs(25),
  },
  missionDetails: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginBottom: vs(30),
  },
  infoGroup: {
    alignItems: "center",
  },
  infoLabel: {
    fontSize: ms(11),
    textTransform: "uppercase",
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: vs(5),
  },
  infoValue: {
    fontSize: ms(20),
    fontWeight: "900",
  },
  dividerVertical: {
    width: 1,
    height: "100%",
  },
  addressBox: {
    flexDirection: "row",
    alignItems: "center",
    padding: ms(18),
    borderRadius: ms(20),
    borderWidth: 1,
    marginBottom: vs(25),
  },
  addressIcon: {
    width: ms(44),
    height: ms(44),
    borderRadius: ms(12),
    justifyContent: "center",
    alignItems: "center",
    marginRight: ms(15),
  },
  addressTextContent: {
    flex: 1,
  },
  addressTitle: {
    fontSize: ms(16),
    fontWeight: "800",
  },
  addressSub: {
    fontSize: ms(12),
    marginTop: 2,
  },
  completeBtn: {
    width: "100%",
    height: vs(65),
    backgroundColor: "#1800ad",
    borderRadius: ms(20),
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#1800ad",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 8,
  },
  completeBtnText: {
    color: "#fff",
    fontSize: ms(15),
    fontWeight: "900",
    letterSpacing: 1,
  },
});
