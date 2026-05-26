import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView, 
  Dimensions,
  Image,
  ActivityIndicator
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons, FontAwesome5 } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { riderService, type VehicleInfo } from '@/services/api/features/rider';
import { useThemeColor } from '@/shared/hooks/use-theme-color';
import { useSettings } from '@/core/providers/SettingsContext';
import { useTranslation } from 'react-i18next';
import Animated, { 
  FadeInDown, 
  FadeInRight,
  Layout,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  Easing
} from 'react-native-reanimated';

const { width } = Dimensions.get('window');
const PRIMARY_BLUE = '#1800ad';

export default function VehicleInformation() {
  const router = useRouter();
  const { t } = useTranslation();
  const [vehicle, setVehicle] = useState<VehicleInfo | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Theme support
  const bgColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'subtext');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const { darkMode } = useSettings();
  const isDark = darkMode;

  // Animation for scanner
  const scanAnim = useSharedValue(0);

  useEffect(() => {
    scanAnim.value = withRepeat(
      withTiming(1, { duration: 3000, easing: Easing.inOut(Easing.quad) }),
      -1,
      true
    );

    const loadData = async () => {
      try {
        // Source of truth — GET /rider/vehicle. Replaces the legacy reads of
        // @license_data / @kyc_license_image / @vehicle_data / @kyc_rc_image
        // that were never written by any screen.
        const v = await riderService.getVehicle();
        setVehicle(v);
      } catch (e: unknown) {
        const msg = (e as { message?: string } | undefined)?.message ?? 'Failed to load vehicle';
        setLoadError(msg);
      } finally {
        // Small delay to avoid a flash of the loading state on fast networks.
        setTimeout(() => setLoading(false), 400);
      }
    };
    void loadData();
  }, []);

  const animatedScanStyle = useAnimatedStyle(() => ({
    top: scanAnim.value * 220,
    opacity: 1 - Math.abs(scanAnim.value - 0.5) * 2,
  }));

  const EliteVehicleCard = ({ label, image, number, icon, type, onEdit }: any) => (
    <Animated.View entering={FadeInDown.delay(200)} layout={Layout} style={[styles.eliteVehicleCard, { backgroundColor: cardColor, borderColor: borderColor }]}>
       <View style={styles.vCardHeader}>
          <View style={styles.vCardTitleRow}>
             <View style={[styles.vCardIcon, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)' }]}>
                <MaterialCommunityIcons name={icon} size={22} color={PRIMARY_BLUE} />
             </View>
             <View>
                <Text style={[styles.vCardSubtitle, { color: subtextColor }]}>{type}</Text>
                <Text style={[styles.vCardTitle, { color: textColor }]}>{label}</Text>
             </View>
          </View>
          <TouchableOpacity style={styles.vEditBtn} onPress={onEdit}>
             <Ionicons name="pencil" size={16} color={PRIMARY_BLUE} />
          </TouchableOpacity>
       </View>

       <View style={styles.vIdContainer}>
          <View style={styles.vIdBox}>
             <Text style={[styles.vIdLabel, { color: subtextColor }]}>REGISTERED NUMBER</Text>
             <Text style={[styles.vIdValue, { color: textColor }]}>{number || 'Not Linked'}</Text>
          </View>
          <View style={styles.vStatusTag}>
             <Ionicons name="checkmark-circle" size={14} color="#FFF" />
             <Text style={styles.vStatusText}>ACTIVE</Text>
          </View>
       </View>

       <View style={styles.vPreviewArea}>
          {image ? (
            <>
              <Image source={{ uri: image }} style={styles.vImage} resizeMode="cover" />
              <BlurView intensity={30} style={styles.vScanOverlay}>
                 <Animated.View style={[styles.vScanLine, animatedScanStyle]} />
              </BlurView>
            </>
          ) : (
            <View style={styles.vEmptyState}>
               <FontAwesome5 name="car-side" size={40} color={subtextColor} opacity={0.2} />
               <Text style={[styles.vEmptyText, { color: subtextColor }]}>Pending Verification</Text>
            </View>
          )}
       </View>
    </Animated.View>
  );

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: bgColor }]}>
        <ActivityIndicator size="large" color={PRIMARY_BLUE} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: bgColor }]}>
      {/* 🏎️ ELITE HEADER */}
      <View style={styles.headerHero}>
        <LinearGradient
          colors={['#1800ad', '#2563EB']}
          style={styles.headerGradient}
        />
        <View style={styles.headerDecoration}>
           <View style={styles.glowOrb} />
        </View>

        <SafeAreaView edges={['top']} style={styles.headerContent}>
          <View style={styles.navRow}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
              <Ionicons name="chevron-back" size={24} color="#FFF" />
            </TouchableOpacity>
            <View style={styles.headerTitleBox}>
               <Text style={styles.headerTag}>FLEET ASSETS</Text>
               <Text style={styles.headerTitle}>{t('vehicle_info.title')}</Text>
            </View>
            <TouchableOpacity style={styles.addBtn} onPress={() => router.push('/kyc/document-verification')}>
               <Ionicons name="add" size={24} color="#FFF" />
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.mainContent}>
          
          <EliteVehicleCard
             label={t('vehicle_info.driving_license')}
             type="OPERATOR CREDENTIALS"
             number={vehicle?.registrationNumber ?? null}
             image={vehicle?.bikePhoto ?? null}
             icon="card-account-details-outline"
             onEdit={() => router.push('/kyc/document-verification')}
          />

          <EliteVehicleCard
             label={t('vehicle_info.rc_section')}
             type="VEHICLE REGISTRATION"
             number={vehicle?.registrationNumber ?? null}
             image={vehicle?.rcImage ?? null}
             icon="motorbike"
             onEdit={() => router.push('/kyc/document-verification')}
          />

          {/* INSURANCE CARD — backend now returns insuranceNumber, insurancePolicy
              and insuranceExpiry on GET /api/v1/rider/vehicle. We expose them in
              a read-only summary card so the rider can confirm expiry / provider
              before the policy lapses. Edits route to the existing KYC capture
              flow which PATCHes /api/v1/rider/vehicle.  */}
          {(vehicle?.insuranceNumber || vehicle?.insurancePolicy || vehicle?.insuranceExpiry) && (
            <Animated.View
              entering={FadeInDown.delay(300)}
              layout={Layout}
              style={[styles.eliteVehicleCard, { backgroundColor: cardColor, borderColor: borderColor }]}
            >
              <View style={styles.vCardHeader}>
                <View style={styles.vCardTitleRow}>
                  <View style={[styles.vCardIcon, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)' }]}>
                    <MaterialCommunityIcons name="shield-check-outline" size={22} color={PRIMARY_BLUE} />
                  </View>
                  <View>
                    <Text style={[styles.vCardSubtitle, { color: subtextColor }]}>POLICY COVERAGE</Text>
                    <Text style={[styles.vCardTitle, { color: textColor }]}>
                      {t('vehicle_info.insurance', 'Insurance')}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.vEditBtn}
                  onPress={() => router.push('/kyc/document-verification')}
                >
                  <Ionicons name="pencil" size={16} color={PRIMARY_BLUE} />
                </TouchableOpacity>
              </View>

              <View style={styles.vIdContainer}>
                <View style={styles.vIdBox}>
                  <Text style={[styles.vIdLabel, { color: subtextColor }]}>POLICY NUMBER</Text>
                  <Text style={[styles.vIdValue, { color: textColor }]}>
                    {vehicle?.insuranceNumber || 'Not Linked'}
                  </Text>
                </View>
              </View>

              {vehicle?.insurancePolicy && (
                <View style={[styles.vIdContainer, { marginTop: 10 }]}>
                  <View style={styles.vIdBox}>
                    <Text style={[styles.vIdLabel, { color: subtextColor }]}>PROVIDER</Text>
                    <Text style={[styles.vIdValue, { color: textColor }]}>
                      {vehicle.insurancePolicy}
                    </Text>
                  </View>
                </View>
              )}

              {vehicle?.insuranceExpiry && (
                <View style={[styles.vIdContainer, { marginTop: 10 }]}>
                  <View style={styles.vIdBox}>
                    <Text style={[styles.vIdLabel, { color: subtextColor }]}>EXPIRES</Text>
                    <Text style={[styles.vIdValue, { color: textColor }]}>
                      {new Date(vehicle.insuranceExpiry).toLocaleDateString()}
                    </Text>
                  </View>
                </View>
              )}
            </Animated.View>
          )}

          {loadError ? (
            <Text style={[styles.footerNote, { color: subtextColor, marginTop: 6 }]}>
              {loadError}
            </Text>
          ) : null}

          <View style={styles.fleetFooter}>
             <View style={styles.footerBadge}>
                <MaterialCommunityIcons name="check-decagram" size={18} color="#10B981" />
                <Text style={styles.footerBadgeText}>FLEET VERIFIED</Text>
             </View>
             <Text style={[styles.footerNote, { color: subtextColor }]}>
                Vehicle documents are cross-verified with RTO database.
             </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  headerHero: { backgroundColor: PRIMARY_BLUE, borderBottomLeftRadius: 40, borderBottomRightRadius: 40, overflow: 'hidden', paddingBottom: 30 },
  headerGradient: { ...StyleSheet.absoluteFillObject },
  headerDecoration: { ...StyleSheet.absoluteFillObject },
  glowOrb: { position: 'absolute', top: -50, right: -50, width: 250, height: 250, borderRadius: 125, backgroundColor: '#3B82F6', opacity: 0.1 },
  headerContent: { paddingHorizontal: 20 },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  headerTitleBox: { alignItems: 'center' },
  headerTag: { color: 'rgba(255,255,255,0.6)', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  headerTitle: { color: '#FFF', fontSize: 18, fontWeight: '900' },
  addBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  scrollContent: { paddingBottom: 40 },
  mainContent: { paddingHorizontal: 20, marginTop: -20 },
  eliteVehicleCard: { borderRadius: 24, padding: 20, marginBottom: 16, borderWidth: 1, elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 8 },
  vCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  vCardTitleRow: { flexDirection: 'row', alignItems: 'center' },
  vCardIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  vCardSubtitle: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  vCardTitle: { fontSize: 16, fontWeight: '700' },
  vEditBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(24,0,173,0.05)', alignItems: 'center', justifyContent: 'center' },
  vIdContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  vIdBox: { flex: 1 },
  vIdLabel: { fontSize: 9, fontWeight: '800', marginBottom: 2 },
  vIdValue: { fontSize: 14, fontWeight: '700', letterSpacing: 0.5 },
  vStatusTag: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#10B981', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20 },
  vStatusText: { color: '#FFF', fontSize: 10, fontWeight: '900', marginLeft: 4 },
  vPreviewArea: { height: 220, borderRadius: 20, overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.03)' },
  vImage: { width: '100%', height: '100%' },
  vScanOverlay: { ...StyleSheet.absoluteFillObject },
  vScanLine: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: '#3B82F6', shadowColor: '#3B82F6', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 1, shadowRadius: 10, elevation: 5 },
  vEmptyState: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  vEmptyText: { marginTop: 12, fontSize: 13, fontWeight: '600' },
  fleetFooter: { alignItems: 'center', marginTop: 20, marginBottom: 10 },
  footerBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(16,185,129,0.08)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, marginBottom: 8 },
  footerBadgeText: { color: '#10B981', fontSize: 11, fontWeight: '800', marginLeft: 6 },
  footerNote: { fontSize: 12, textAlign: 'center', opacity: 0.7, paddingHorizontal: 40 },
});