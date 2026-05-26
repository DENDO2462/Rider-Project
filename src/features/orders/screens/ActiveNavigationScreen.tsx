import { useSettings } from "@/core/providers/SettingsContext";
import { useLocation } from "@/features/map/hooks/useLocation";
import { useActiveOrder } from "@/features/orders/hooks/useActiveOrder";
import { useDirections } from "@/features/orders/hooks/useDirections";
import { useUser } from "@/core/providers/UserContext";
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
import {
  ActivityIndicator,
  Alert as RNAlert,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Image,
} from "react-native";
import { useKeepAwake } from "expo-keep-awake";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

const PRIMARY_BLUE = '#1800ad';

// Premium Dark Map Style (Google Maps format)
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
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#1e293b" }]
  },
  {
    featureType: "road",
    elementType: "geometry.stroke",
    stylers: [{ color: "#334155" }]
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#1e1b4b" }]
  },
];

export default function ActiveNavigation() {
  useKeepAwake();
  const router = useRouter();
  const { t } = useTranslation();
  const { profileImage } = useUser();
  
  const {
    order: activeOrder,
    setStatus,
    loading: orderLoading,
    initialized,
    refresh,
    warning,
    verifyDeliveryOtp,
  } = useActiveOrder();

  const { location, setActiveOrderId } = useLocation();
  const { darkMode } = useSettings();
  const isDark = darkMode;

  const [otpModalVisible, setOtpModalVisible] = useState(false);
  const [deliveryOtpInput, setDeliveryOtpInput] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [graceExpired, setGraceExpired] = useState(false);
  
  const mapRef = useRef<MapView>(null);
  const mapInitialized = useRef(false);

  // Theme support
  const bgColor = useThemeColor({}, "background");
  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "subtext");
  const cardColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");
  const cardAltColor = useThemeColor({}, "cardSecondary");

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

  // Socket sync for customer tracking
  useEffect(() => {
    if (activeOrder?.id) {
      setActiveOrderId(activeOrder.id);
    }
    return () => {
      setActiveOrderId(null);
    };
  }, [activeOrder?.id, setActiveOrderId]);

  // Grace period timer
  useEffect(() => {
    const handle = setTimeout(() => setGraceExpired(true), 3000);
    return () => clearTimeout(handle);
  }, []);

  // Direction Coords Calculation
  const hubCoords = activeOrder?.hubCoords ?? null;
  const destCoords = activeOrder?.destCoords ?? null;
  const beforePickup = activeOrder?.status === "accepted" || activeOrder?.status === "assigned";
  const destination = destCoords;
  const waypoint = beforePickup ? hubCoords : null;

  const origin = useMemo(() => {
    if (!location) return null;
    return { latitude: location.latitude, longitude: location.longitude };
  }, [location?.latitude, location?.longitude]);

  // Google Directions Hook
  const { route } = useDirections({
    origin,
    destination,
    waypoint,
    enabled: !!origin && !!destination,
  });

  // Polyline coordinates (Road-aligned with Straight fallback)
  const polylineCoords = useMemo(() => {
    // 1. High-precision road path
    if (route?.coordinates && route.coordinates.length > 1) {
      return route.coordinates;
    }

    // 2. Straight line fallback only if GPS is ready
    if (hubCoords && destCoords) {
      const segments = origin
        ? [origin, hubCoords, destCoords]
        : [hubCoords, destCoords];
      return segments.map((s) => ({ latitude: s.latitude, longitude: s.longitude }));
    }
    return [];
  }, [route, origin, hubCoords, destCoords]);

  // Initial map region center
  const initialMapRegion = useMemo(() => {
    const base = location ?? hubCoords ?? destCoords ?? { latitude: 12.9716, longitude: 77.5946 };
    return {
      latitude: base.latitude,
      longitude: base.longitude,
      latitudeDelta: 0.015,
      longitudeDelta: 0.015,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hubCoords?.latitude, hubCoords?.longitude]);

  // Map fitting logic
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
        /* fitToCoordinates is native-only */
      }
    }, 1000);
    return () => clearTimeout(handle);
  }, [polylineCoords]);

  if (!initialized || (orderLoading && !activeOrder) || (!activeOrder && !graceExpired) || (!activeOrder && warning === 'mission_data_unavailable')) {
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
        <TouchableOpacity style={{ marginTop: 10, padding: 10 }} onPress={() => router.replace('/orders')}>
          <Text style={{ color: textColor, opacity: 0.6 }}>{t('nav_live.go_back')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const distance = route?.distanceKm ?? activeOrder?.distance ?? 0;
  const time = route?.durationMin ?? (() => {
    const raw = activeOrder?.estimatedTime;
    if (!raw) return 0;
    const m = raw.match(/(\d+)/);
    return m ? parseInt(m[1], 10) : 0;
  })();

  const nextStepInstruction = route?.nextStep?.instruction || t("nav_live.turn_instruction");
  const nextStepDistance = route?.nextStep?.distanceText || "";

  const handleComplete = async () => {
    if (!activeOrder) return router.replace("/orders");
    try {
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
          setDeliveryOtpInput('');
          setOtpModalVisible(true);
          break;
        default: 
          router.replace("/orders");
          break;
      }
    } catch (e) {
      console.warn("Status transition failed:", (e as Error).message);
    }
  };

  const handleConfirmDeliveryOtp = async () => {
    if (!/^\d{4}$/.test(deliveryOtpInput)) {
      RNAlert.alert(t('nav_live.invalid_otp_title'), t('nav_live.invalid_otp_msg'));
      return;
    }
    try {
      setVerifyingOtp(true);
      await verifyDeliveryOtp(deliveryOtpInput);
      await setStatus('delivered');
      setOtpModalVisible(false);
      const totalRupees = activeOrder?.totalEarnings ?? (activeOrder ? activeOrder.baseEarnings + (activeOrder.longDistanceBonus || 0) : 0);
      router.replace({
        pathname: '/delivery-success',
        params: { earnings: totalRupees.toFixed(2) }
      });
    } catch (e) {
      RNAlert.alert(t('nav_live.otp_failed'), (e as Error).message);
    } finally {
      setVerifyingOtp(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: bgColor }]}>
      <View style={styles.mapContainer}>
        <MapView
          ref={mapRef as any}
          provider={PROVIDER_GOOGLE}
          style={styles.map}
          customMapStyle={isDark ? mapStyle : []}
          initialRegion={initialMapRegion}
          showsUserLocation={false} // Disable default dot since we use avatar
          showsMyLocationButton={false}
        >
          {polylineCoords.length > 1 && (
            <Polyline
              coordinates={polylineCoords}
              strokeColor={PRIMARY_BLUE}
              strokeWidth={6}
              lineJoin="round"
              lineCap="round"
            />
          )}

          {hubCoords && (
            <Marker coordinate={hubCoords} anchor={{ x: 0.5, y: 1 }}>
              <View style={styles.uniqueMarker}>
                <LinearGradient
                  colors={['#f59e0b', '#d97706']}
                  style={styles.uniqueMarkerBox}
                >
                  <MaterialCommunityIcons name="storefront" size={18} color="#FFF" />
                </LinearGradient>
                <View style={styles.markerStem} />
                <View style={styles.markerShadow} />
              </View>
            </Marker>
          )}

          {destCoords && (
            <Marker coordinate={destCoords} anchor={{ x: 0.5, y: 1 }}>
              <View style={styles.uniqueMarker}>
                <LinearGradient
                  colors={['#10b981', '#047857']}
                  style={styles.uniqueMarkerBox}
                >
                  <MaterialCommunityIcons name="home-map-marker" size={20} color="#FFF" />
                </LinearGradient>
                <View style={styles.markerStem} />
                <View style={styles.markerShadow} />
              </View>
            </Marker>
          )}

          {location && (
            <Marker 
              coordinate={{ latitude: location.latitude, longitude: location.longitude }} 
              anchor={{ x: 0.5, y: 0.85 }}
              flat={false}
              rotation={location.heading ?? 0}
              zIndex={9999}
            >
              <View style={styles.neonRiderWrapper}>
                {/* 1. Directional Heading Cone (The "Light Beam") */}
                <View style={styles.headingConeContainer}>
                  <LinearGradient
                    colors={['rgba(0, 242, 255, 0.4)', 'transparent']}
                    style={styles.headingCone}
                  />
                </View>

                {/* 2. Outer Holographic Pulse */}
                <Animated.View style={[
                  styles.pulseCircle, 
                  pulseStyle,
                  { transform: [{ scale: 1.2 + (location.speed ?? 0) * 0.1 }] }
                ]} />

                {/* 3. Hexagon Glow Frame + Scooter */}
                <View style={styles.hexagonRiderFrame}>
                  <View style={styles.hexagonRiderInner}>
                    <MaterialCommunityIcons name="motorbike" size={28} color="#00f2ff" />
                  </View>
                </View>

                {/* 4. Soft Moving Shadow */}
                <View style={styles.riderShadow3D} />
              </View>
            </Marker>
          )}
        </MapView>
        <LinearGradient
          colors={[isDark ? "rgba(15, 23, 42, 0.4)" : "rgba(255,255,255,0.3)", "transparent", isDark ? "rgba(15, 23, 42, 0.5)" : "rgba(255,255,255,0.4)"]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      </View>

      <SafeAreaView edges={["top"]} style={styles.topOverlay}>
        <View style={styles.navCard}>
          <View style={styles.navIconBox}><MaterialCommunityIcons name="arrow-right-top-bold" size={32} color="#fff" /></View>
          <View style={styles.navTextContainer}>
            {!!nextStepDistance && <Text style={styles.turnDist}>{nextStepDistance}</Text>}
            <Text style={styles.turnTitle}>{nextStepInstruction}</Text>
          </View>
        </View>
      </SafeAreaView>

      <View style={[styles.bottomSheet, { backgroundColor: cardColor, borderColor: borderColor, borderTopWidth: isDark ? 1 : 0 }]}>
        <View style={[styles.sheetHandle, { backgroundColor: borderColor }]} />
        <View style={styles.missionDetails}>
          <View style={styles.infoGroup}>
            <Text style={[styles.infoLabel, { color: subtextColor }]}>{t("nav_live.time_left")}</Text>
            <Text style={[styles.infoValue, { color: textColor }]}>{t("nav_live.min", { count: time })}</Text>
          </View>
          <View style={[styles.dividerVertical, { backgroundColor: borderColor }]} />
          <View style={styles.infoGroup}>
            <Text style={[styles.infoLabel, { color: subtextColor }]}>{t("nav_live.distance")}</Text>
            <Text style={[styles.infoValue, { color: textColor }]}>{t("nav_live.km", { count: distance })}</Text>
          </View>
        </View>

        <View style={[styles.addressBox, { backgroundColor: cardAltColor, borderColor: borderColor }]}>
          <View style={[styles.addressIcon, { backgroundColor: isDark ? "#1e1b4b" : "#EEF2FF" }]}>
            <Ionicons name={beforePickup ? "storefront" : "pin"} size={20} color={PRIMARY_BLUE} />
          </View>
          <View style={styles.addressTextContent}>
            <Text style={[styles.addressTitle, { color: textColor }]}>{beforePickup ? activeOrder?.hubName : activeOrder?.customerName || "Destination"}</Text>
            <Text style={[styles.addressSub, { color: subtextColor }]}>{beforePickup ? activeOrder?.hubAddress : activeOrder?.deliveryAddress}</Text>
          </View>
        </View>

        <TouchableOpacity 
          style={[styles.completeBtn, { backgroundColor: activeOrder?.status === 'arrived' ? '#059669' : PRIMARY_BLUE }]} 
          onPress={handleComplete}
        >
          <Text style={styles.completeBtnText}>
            {activeOrder?.status === 'accepted' && t('ops.arrived')}
            {activeOrder?.status === 'picked_up' && t('ops.picked')}
            {activeOrder?.status === 'en_route' && t('nav_live.arrived')}
            {activeOrder?.status === 'arrived' && t('ops.delivered')}
          </Text>
        </TouchableOpacity>
      </View>

      <Modal visible={otpModalVisible} animationType="fade" transparent>
        <View style={styles.otpModalRoot}>
          <View style={[styles.otpModalCard, { backgroundColor: cardColor }]}>
            <View style={styles.otpModalHeader}>
              <MaterialCommunityIcons name="shield-key-outline" size={32} color={PRIMARY_BLUE} />
              <Text style={[styles.otpModalTitle, { color: textColor }]}>{t('nav_live.delivery_otp_title')}</Text>
              <Text style={[styles.otpModalSubtitle, { color: subtextColor }]}>{t('nav_live.delivery_otp_msg')}</Text>
            </View>
            <TextInput
              style={[styles.otpInput, { color: textColor, borderColor: borderColor }]}
              value={deliveryOtpInput}
              onChangeText={(v) => setDeliveryOtpInput(v.replace(/\D/g, '').slice(0, 4))}
              keyboardType="number-pad"
              maxLength={4}
              autoFocus
              textAlign="center"
            />
            <View style={styles.otpModalActions}>
              <TouchableOpacity style={[styles.otpCancelBtn, { borderColor }]} onPress={() => setOtpModalVisible(false)}>
                <Text style={[styles.otpCancelText, { color: textColor }]}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.otpConfirmBtn, { backgroundColor: PRIMARY_BLUE }]} onPress={handleConfirmDeliveryOtp} disabled={verifyingOtp}>
                {verifyingOtp ? <ActivityIndicator color="#fff" /> : <Text style={styles.otpConfirmText}>{t('common.confirm')}</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  mapContainer: { flex: 1, overflow: 'hidden' },
  map: { ...StyleSheet.absoluteFillObject },
  markerWrapper: { alignItems: 'center', justifyContent: 'center' },
  // Neon Navigation Rider (Premium GPS Style)
  neonRiderWrapper: { width: 80, height: 100, alignItems: 'center', justifyContent: 'center' },
  headingConeContainer: { position: 'absolute', top: -10, width: 40, height: 60, alignItems: 'center' },
  headingCone: { width: 40, height: 60, borderTopLeftRadius: 20, borderTopRightRadius: 20, opacity: 0.8 },
  
  hexagonRiderFrame: { 
    width: 44, 
    height: 44, 
    backgroundColor: 'rgba(0, 242, 255, 0.2)', 
    borderRadius: 10, 
    borderWidth: 2, 
    borderColor: '#00f2ff', 
    transform: [{ rotate: '45deg' }],
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#00f2ff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
  },
  hexagonRiderInner: { transform: [{ rotate: '-45deg' }] },
  
  riderShadow3D: { 
    position: 'absolute', 
    bottom: 20, 
    width: 30, 
    height: 10, 
    borderRadius: 15, 
    backgroundColor: 'rgba(0,0,0,0.4)', 
    transform: [{ scaleX: 1.5 }] 
  },

  pulseCircle: { 
    position: 'absolute', 
    width: 50, 
    height: 50, 
    borderRadius: 25, 
    backgroundColor: 'rgba(0, 242, 255, 0.3)'
  },

  // Unique Floating Pin (Stem Style)
  uniqueMarker: { alignItems: 'center', justifyContent: 'center' },
  uniqueMarkerBox: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFF', elevation: 8, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 4 },
  markerStem: { width: 3, height: 10, backgroundColor: '#FFF', elevation: 5 },
  markerShadow: { width: 12, height: 4, borderRadius: 2, backgroundColor: 'rgba(0,0,0,0.2)', marginTop: -2 },

  topOverlay: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 16, paddingTop: 8 },
  navCard: { flexDirection: 'row', backgroundColor: '#1e293b', borderRadius: 12, padding: 16, alignItems: 'center', elevation: 8 },
  navIconBox: { width: 48, height: 48, borderRadius: 12, backgroundColor: PRIMARY_BLUE, alignItems: 'center', justifyContent: 'center', marginRight: 16 },
  navTextContainer: { flex: 1 },
  turnDist: { color: '#fff', fontSize: 20, fontWeight: '900', marginBottom: 2 },
  turnTitle: { color: '#fff', fontSize: 16, opacity: 0.9 },
  bottomSheet: { position: 'absolute', bottom: 0, left: 0, right: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 40, elevation: 20 },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 20, opacity: 0.5 },
  missionDetails: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 20 },
  infoGroup: { alignItems: 'center' },
  infoLabel: { fontSize: 12, fontWeight: '600', marginBottom: 4, textTransform: 'uppercase' },
  infoValue: { fontSize: 18, fontWeight: '800' },
  dividerVertical: { width: 1, height: '80%' },
  addressBox: { flexDirection: 'row', padding: 16, borderRadius: 16, borderWidth: 1, marginBottom: 20 },
  addressIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  addressTextContent: { flex: 1 },
  addressTitle: { fontSize: 16, fontWeight: '700', marginBottom: 2 },
  addressSub: { fontSize: 13, lineHeight: 18 },
  completeBtn: { height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', elevation: 4 },
  completeBtnText: { color: '#fff', fontSize: 18, fontWeight: '900' },
  otpModalRoot: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
  otpModalCard: { borderRadius: 24, padding: 24 },
  otpModalHeader: { alignItems: 'center', marginBottom: 24 },
  otpModalTitle: { fontSize: 20, fontWeight: '800', marginTop: 12, marginBottom: 8 },
  otpModalSubtitle: { textAlign: 'center', fontSize: 14, lineHeight: 20 },
  otpInput: { height: 64, borderWidth: 1, borderRadius: 12, fontSize: 32, fontWeight: '800', letterSpacing: 8, marginBottom: 24 },
  otpModalActions: { flexDirection: 'row', gap: 12 },
  otpCancelBtn: { flex: 1, height: 50, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  otpCancelText: { fontWeight: '700' },
  otpConfirmBtn: { flex: 2, height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  otpConfirmText: { color: '#fff', fontWeight: '800' },
});