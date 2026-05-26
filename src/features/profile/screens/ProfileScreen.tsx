import React, { useState, useRef, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Modal, 
  Alert,
  Platform,
  Dimensions,
  RefreshControl
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useTranslation } from 'react-i18next';

// Theme & Utils
import { COLORS, TYPOGRAPHY, SHADOWS, SPACING } from "@/shared/theme";
import { vs } from '@/shared/utils/responsive';

// Feedback
import { useTourStore } from '@/shared/store/tourStore';
import { useSpotlightTour } from '@/shared/hooks/useSpotlightTour';
import { useThemeColor } from '@/shared/hooks/use-theme-color';

// Profile Feature Components & Hooks
import { useProfileData } from '../hooks/useProfileData';
import { useRiderProfile } from '../hooks/useRiderProfile';
import { ProfileHeader } from '../components/ProfileHeader';
import { ProCard } from '../components/ProCard';
import { QuickActions } from '../components/QuickActions';
import { MenuList } from '../components/MenuList';

export default function ProfileScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const tabBarHeight = useBottomTabBarHeight();
  const scrollRef = useRef<ScrollView>(null);
  const scrollY = useRef(0);
  
  const { t } = useTranslation();
  const {
    riderName,
    profileImage,
    kycPhone,
    showLogoutModal,
    setShowLogoutModal,
    showMenuModal,
    setShowMenuModal,
    showPhotoOptions,
    setShowPhotoOptions,
    handleLogout,
    handleUpdatePhoto,
  } = useProfileData();

  const { profile, refresh: refreshProfile } = useRiderProfile();

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshProfile();
    } finally {
      setRefreshing(false);
    }
  }, [refreshProfile]);

  // Live rating from /rider/profile — falls back to em-dash when the
  // backend hasn't returned a value yet.
  const ratingVal = typeof profile?.rating === 'number' 
    ? profile.rating.toFixed(1)
    : '0.0';

  // Precision Refs for Absolute Measurement
  const refs = {
    identity: useRef<View>(null),
    pro: useRef<View>(null),
    quick: useRef<View>(null),
    menu: useRef<View>(null),
  };

  const keys = ['identity', 'pro', 'quick', 'menu'];

  const { showWelcome, setScrollRef, setScrollY } = useTourStore();
  const { onLayoutTarget, onScrollBeginDrag, onMomentumScrollEnd } = useSpotlightTour();

  React.useEffect(() => {
    setScrollRef(scrollRef);
    return () => setScrollRef(null);
  }, [scrollRef]);

  const [tourVisible, setTourVisible] = useState(params.showTour === 'true');

  useEffect(() => {
    if (!tourVisible) return;
    setTourVisible(false);
    showWelcome('profile', [
      { id: 'identity', title: "Rider Identity", desc: "Your public profile and rating. High ratings unlock exclusive city missions.", icon: "person-circle-outline", iconType: "Ionicons", targetRef: refs.identity },
      { id: 'pro', title: "Pro Badge", desc: "Monitor your Pro Status level. Level up to get priority on high-value orders.", icon: "shield-checkmark", iconType: "Ionicons", targetRef: refs.pro },
      { id: 'quick', title: "Quick Actions", desc: "Easily access support, settings, and shift planning from these shortcuts.", icon: "flash", iconType: "Ionicons", targetRef: refs.quick },
      { id: 'menu', title: "Account Control", desc: "Manage your vehicle information, language preferences, and security settings.", icon: "settings-outline", iconType: "Ionicons", targetRef: refs.menu },
    ]);
  }, [tourVisible]);
  const bgColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'subtext');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: bgColor }]} edges={["bottom"]}>
      <StatusBar style="light" />

      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(e) => {
          const y = e.nativeEvent.contentOffset.y;
          scrollY.current = y;
          setScrollY(y);
        }}
        onScrollBeginDrag={onScrollBeginDrag}
        onMomentumScrollEnd={onMomentumScrollEnd}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: tabBarHeight + 30 },
        ]}
        bounces={true}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={onRefresh} 
            tintColor="#FFF"
            colors={[COLORS.primary]}
          />
        }
      >
        <View ref={refs.identity}>
          <ProfileHeader 
            onLayout={onLayoutTarget('identity')}
            riderName={riderName}
            kycPhone={kycPhone}
            rating={ratingVal}
            profileImage={profileImage}
            onEditPhoto={() => setShowPhotoOptions(true)}
            onShowMenu={() => setShowMenuModal(true)}
          />
        </View>

        <View style={styles.mainContent}>
          <View ref={refs.pro} onLayout={onLayoutTarget('pro')}>
            <ProCard />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>{t('profile.quick_access')}</Text>
            <View ref={refs.quick} onLayout={onLayoutTarget('quick')}>
              <QuickActions />
            </View>
          </View>

          <View ref={refs.menu} onLayout={onLayoutTarget('menu')}>
            <MenuList onShowLogout={() => setShowLogoutModal(true)} />
          </View>

          <Text style={styles.versionTag}>
            {t("profile.version_tag", { version: "4.2.0" })}
          </Text>
        </View>
      </ScrollView>

      {/* PHOTO SELECTION MODAL */}
      <Modal
        visible={showPhotoOptions}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPhotoOptions(false)}
      >
        <TouchableOpacity 
          style={styles.photoModalOverlay} 
          activeOpacity={1} 
          onPress={() => setShowPhotoOptions(false)}
        >
          <View style={[styles.photoModalContent, { backgroundColor: cardColor }]}>
            <View style={styles.photoModalHeader}>
              <Text style={[styles.photoModalTitle, { color: textColor }]}>Update Profile Picture</Text>
              <TouchableOpacity onPress={() => setShowPhotoOptions(false)}>
                <Ionicons name="close-circle" size={24} color={subtextColor} />
              </TouchableOpacity>
            </View>
            
            <View style={styles.photoModalOptions}>
              <TouchableOpacity 
                style={styles.photoModalOption}
                onPress={() => handleUpdatePhoto(true)}
              >
                <View style={[styles.photoOptionIcon, { backgroundColor: '#EEF2FF' }]}>
                  <Ionicons name="camera" size={22} color={COLORS.primary} />
                </View>
                <View>
                  <Text style={[styles.photoOptionText, { color: textColor }]}>Take a Photo</Text>
                  <Text style={[styles.photoOptionSub, { color: subtextColor }]}>Use your camera to snap a new one</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.photoModalOption}
                onPress={() => handleUpdatePhoto(false)}
              >
                <View style={[styles.photoOptionIcon, { backgroundColor: '#F0FDF4' }]}>
                  <Ionicons name="images" size={22} color="#10B981" />
                </View>
                <View>
                  <Text style={[styles.photoOptionText, { color: textColor }]}>Choose from Gallery</Text>
                  <Text style={[styles.photoOptionSub, { color: subtextColor }]}>Pick an existing photo from your device</Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* QUICK OPTIONS MENU MODAL */}
      <Modal visible={showMenuModal} transparent={true} animationType="fade">
        <TouchableOpacity 
           style={styles.menuOverlay} 
           activeOpacity={1} 
           onPress={() => setShowMenuModal(false)}
        >
          <View style={[styles.menuContent, { backgroundColor: cardColor }]}>
            <TouchableOpacity 
              style={styles.menuOptionBtn} 
              onPress={() => { setShowMenuModal(false); router.push("/settings"); }}
            >
              <Ionicons name="settings-outline" size={20} color={textColor} />
              <Text style={[styles.menuOptionText, { color: textColor }]}>{t("profile.settings")}</Text>
            </TouchableOpacity>
            
            <View style={styles.menuDivider} />
            
            <TouchableOpacity 
              style={styles.menuOptionBtn} 
              onPress={() => { 
                setShowMenuModal(false); 
                Alert.alert(
                  t("profile.about_alert_title"),
                  t("profile.about_alert_msg", { version: "4.2.0" })
                ); 
              }}
            >
              <Ionicons name="information-circle-outline" size={20} color={textColor} />
              <Text style={[styles.menuOptionText, { color: textColor }]}>{t("profile.about")}</Text>
            </TouchableOpacity>

            <View style={styles.menuDivider} />
            
            <TouchableOpacity 
              style={styles.menuOptionBtn} 
              onPress={() => { setShowMenuModal(false); setShowLogoutModal(true); }}
            >
              <MaterialCommunityIcons name="power" size={20} color={COLORS.error} />
              <Text style={[styles.menuOptionText, { color: COLORS.error }]}>{t("profile.logout")}</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* LOGOUT MODAL */}
      <Modal visible={showLogoutModal} transparent={true} animationType="fade">
        <View style={styles.modalOverlay}>
          <BlurView
            intensity={20}
            style={StyleSheet.absoluteFill}
            tint="dark"
          />
          <View style={[styles.modalContent, { backgroundColor: cardColor }]}>
            <Text style={[styles.modalTitle, { color: textColor }]}>
              {t("profile.logout_confirm_title")}
            </Text>
            <Text style={[styles.modalSub, { color: subtextColor }]}>
              {t("profile.logout_confirm_sub")}
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setShowLogoutModal(false)}
              >
                <Text style={styles.cancelText}>
                  {t("common.cancel").toUpperCase()}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmBtn}
                onPress={handleLogout}
              >
                <Text style={styles.confirmText}>
                  {t("profile.logout").toUpperCase()}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.slate[50],
  },
  scrollContent: {
    paddingTop: 0,
  },
  mainContent: {
    paddingHorizontal: SPACING.l,
    marginTop: -vs(30),
  },
  menuSection: { marginBottom: SPACING.s },
  section: { marginBottom: SPACING.s },
  sectionLabel: {
    ...TYPOGRAPHY.tag,
    color: COLORS.slate[500],
    marginBottom: SPACING.s,
    marginLeft: SPACING.xs,
    letterSpacing: 1,
  },
  versionTag: {
    textAlign: "center",
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.slate[400],
    marginTop: SPACING.s,
  },
  menuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuContent: {
    backgroundColor: '#FFF',
    width: '80%',
    borderRadius: 20,
    padding: 10,
    ...SHADOWS.medium,
  },
  menuOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    gap: 12,
  },
  menuOptionText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.slate[700],
  },
  menuDivider: {
    height: 1,
    backgroundColor: COLORS.slate[50],
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    width: "85%",
    backgroundColor: "#FFF",
    borderRadius: 30,
    padding: 30,
    alignItems: "center",
    ...SHADOWS.high,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: "center",
    marginBottom: 10,
  },
  modalSub: {
    fontSize: 14,
    color: COLORS.slate[500],
    textAlign: "center",
    marginBottom: 30,
  },
  modalActions: {
    flexDirection: "row",
    gap: 15,
  },
  cancelBtn: {
    flex: 1,
    height: 55,
    borderRadius: 18,
    backgroundColor: COLORS.slate[100],
    justifyContent: "center",
    alignItems: "center",
  },
  cancelText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.slate[600],
  },
  confirmBtn: {
    flex: 1,
    height: 55,
    borderRadius: 18,
    backgroundColor: COLORS.error,
    justifyContent: "center",
    alignItems: "center",
  },
  confirmText: {
    fontSize: 12,
    fontWeight: '700',
    color: "#FFF",
  },
  // Photo Modal Styles
  photoModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  photoModalContent: { borderTopLeftRadius: 35, borderTopRightRadius: 35, padding: 30, paddingBottom: 50, elevation: 20, shadowColor: '#000', shadowOffset: { width: 0, height: -10 }, shadowOpacity: 0.1, shadowRadius: 20 },
  photoModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 25 },
  photoModalTitle: { fontSize: 18, fontWeight: '900', letterSpacing: -0.5 },
  photoModalOptions: { gap: 10 },
  photoModalOption: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15, gap: 15 },
  photoOptionIcon: { width: 50, height: 50, borderRadius: 15, justifyContent: 'center', alignItems: 'center' },
  photoOptionText: { fontSize: 16, fontWeight: '800' },
  photoOptionSub: { fontSize: 12, fontWeight: '600' },
});
