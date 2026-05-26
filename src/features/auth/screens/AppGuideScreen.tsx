import React, { useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, Animated, Dimensions, Image
} from 'react-native';
import { useRouter, useFocusEffect, Stack } from 'expo-router';
import { Ionicons, Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeColor } from '@/shared/hooks/use-theme-color';
import { useTranslation } from 'react-i18next';
import { useCallback } from 'react';
import { BackHandler } from 'react-native';
import { BlurView } from 'expo-blur';
import { vs } from "@/shared/utils/responsive";
import { supportService, type AppGuideItem } from '@/services/api/features/support';
import { useState } from 'react';

const { width } = Dimensions.get('window');
const PRIMARY_BLUE = '#1800ad';
const PRIMARY_GRADIENT = ['#1800ad', '#2563EB'] as const;

interface TourItem {
  id: string;
  route: string;
  icon: string;
  title: string;
  tagline: string;
  description: string;
}

export default function AppGuide() {
  const router = useRouter();
  const { t } = useTranslation();

  const scrollRef = useRef<ScrollView>(null);
  const scrollAnimY = useRef(new Animated.Value(0)).current;
  const cardAnims = useRef<Animated.Value[]>([]);

  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => { router.back(); return true; };
      const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => sub.remove();
    }, [router])
  );

  const bgColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'subtext');
  const cardBg = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const isDark = useThemeColor({}, 'text') === '#FFFFFF';

  // Localized fallback set — used until / unless the admin publishes a custom
  // tour from the admin panel via GET /api/v1/support/app-guide.
  const FALLBACK_MENU: TourItem[] = [
    { id: 'home', route: '/(tabs)/home?showTour=true', icon: 'grid', title: t('guide.home_title', 'Operational Dashboard'), tagline: t('guide.home_tagline', 'COMMAND CENTER'), description: t('guide.home_desc', 'Monitor real-time demand hotspots and manage your duty status with a single swipe.') },
    { id: 'shifts', route: '/(tabs)/shifts?showTour=true', icon: 'calendar', title: t('guide.shifts_title', 'Shift Logistics'), tagline: t('guide.shifts_tagline', 'RESOURCE PLANNING'), description: t('guide.shifts_desc', 'Optimize your working hours with automated slot booking and revenue projections.') },
    { id: 'orders', route: '/(tabs)/orders?showTour=true', icon: 'package', title: t('guide.orders_title', 'Mission Control'), tagline: t('guide.orders_tagline', 'ORDER EXECUTION'), description: t('guide.orders_desc', 'Execute delivery missions with precision using smart scanning and live tracking.') },
    { id: 'earnings', route: '/(tabs)/earnings?showTour=true', icon: 'trending-up', title: t('guide.earnings_title', 'Revenue Analytics'), tagline: t('guide.earnings_tagline', 'FINANCIAL GROWTH'), description: t('guide.earnings_desc', 'Analyze your income trends, track incentive milestones, and view leaderboards.') },
    { id: 'profile', route: '/(tabs)/profile?showTour=true', icon: 'user', title: t('guide.profile_title', 'Compliance & Profile'), tagline: t('guide.profile_tagline', 'ACCOUNT SECURITY'), description: t('guide.profile_desc', 'Secure your digital vault, manage bank integrations, and update personal credentials.') },
  ];

  // Admin-driven tour items (empty until the admin publishes via the panel).
  const [adminItems, setAdminItems] = useState<AppGuideItem[]>([]);
  useEffect(() => {
    let cancelled = false;
    supportService
      .getAppGuide()
      .then((items) => {
        if (!cancelled && Array.isArray(items)) setAdminItems(items);
      })
      .catch(() => {
        /* fall back to FALLBACK_MENU below */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Render whatever the admin published; if they haven't (or the call
  // failed), use the localized defaults so the screen is never blank.
  const TOUR_MENU: TourItem[] = adminItems.length > 0 ? adminItems : FALLBACK_MENU;

  if (cardAnims.current.length !== TOUR_MENU.length) {
    cardAnims.current = TOUR_MENU.map(() => new Animated.Value(0));
  }

  useEffect(() => {
    const staggered = TOUR_MENU.map((_, i) =>
      Animated.timing(cardAnims.current[i], {
        toValue: 1, duration: 600, delay: i * 100, useNativeDriver: true,
      })
    );
    Animated.parallel(staggered).start();
  }, []);

  const handlePress = (item: TourItem) => {
    router.push(item.route as any);
  };

  const navOpacity = scrollAnimY.interpolate({
    inputRange: [0, 80],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  return (
    <View style={[styles.container, { backgroundColor: bgColor }]}>
      <Stack.Screen options={{ headerShown: false }} />

      <Animated.ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollAnimY } } }],
          { useNativeDriver: true }
        )}
      >
        {/* 🔵 THEME HERO HEADER (BLUE HALF) */}
        <View style={styles.heroBg}>
          <LinearGradient
            colors={["#1800ad", "#2563EB"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFillObject}
          />
          <View style={styles.blob1} />
          <View style={styles.blob2} />
          <View style={styles.elegantPattern}>
            <Image
              source={require("@/assets/images/rider_illustration.png")}
              style={styles.patternImg}
              resizeMode="cover"
            />
          </View>

          <SafeAreaView edges={["top"]} style={styles.heroContent}>
             <View style={styles.headerTitleRow}>
                <View>
                  <Text style={styles.preTitle}>PLATFORM GUIDE</Text>
                  <Text style={styles.mainTitle}>Knowledge Hub</Text>
                </View>
                <TouchableOpacity style={styles.backAction} onPress={() => router.back()}>
                   <Ionicons name="close" size={24} color="#FFF" />
                </TouchableOpacity>
             </View>
             <Text style={styles.heroSub}>Master the Dendo infrastructure with interactive modules.</Text>
          </SafeAreaView>
        </View>

        {/* ⚪ MAIN CONTENT OVERLAP (WHITE HALF) */}
        <View style={styles.mainOverlap}>
          {TOUR_MENU.map((item, index) => {
            const anim = cardAnims.current[index];
            return (
              <Animated.View
                key={item.id}
                style={{
                  opacity: anim,
                  transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }],
                }}
              >
                <TouchableOpacity
                  activeOpacity={0.9}
                  style={[styles.moduleCard, { backgroundColor: cardBg, borderColor }]}
                  onPress={() => handlePress(item)}
                >
                  <View style={styles.cardHeader}>
                    <View style={[styles.iconContainer, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(24, 0, 173, 0.05)' }]}>
                      <Feather name={item.icon as any} size={22} color={PRIMARY_BLUE} />
                    </View>
                    <View style={styles.titleGroup}>
                      <Text style={styles.cardTagline}>{item.tagline}</Text>
                      <Text style={[styles.moduleTitle, { color: textColor }]}>{item.title}</Text>
                    </View>
                    <LinearGradient
                      colors={PRIMARY_GRADIENT}
                      style={styles.actionCircle}
                      start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                    >
                      <Ionicons name="play" size={14} color="#FFF" />
                    </LinearGradient>
                  </View>

                  <Text style={[styles.moduleDesc, { color: subtextColor }]}>
                    {item.description}
                  </Text>

                  <View style={styles.cardFooter}>
                     <Text style={[styles.launchText, { color: PRIMARY_BLUE }]}>EXPLORE MODULE</Text>
                     <View style={[styles.footerLine, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)' }]} />
                  </View>
                </TouchableOpacity>
              </Animated.View>
            );
          })}

          <View style={styles.bottomSpace}>
            <Text style={[styles.systemNote, { color: subtextColor }]}>
              DENDO RIDER SYSTEM • SECURE ACCESS
            </Text>
          </View>
        </View>
      </Animated.ScrollView>

      {/* FLOATING HEADER (GLASSMORPHISM ON SCROLL) */}
      <Animated.View style={[styles.navBar, { opacity: navOpacity }]}>
        <BlurView intensity={isDark ? 40 : 80} tint={isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
        <SafeAreaView edges={['top']} style={styles.safeNav}>
           <View style={styles.navContent}>
              <TouchableOpacity style={styles.navBack} onPress={() => router.back()}>
                <Ionicons name="arrow-back" size={24} color={textColor} />
              </TouchableOpacity>
              <Text style={[styles.navTitle, { color: textColor }]}>App Guide</Text>
              <View style={{ width: 44 }} />
           </View>
        </SafeAreaView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  heroBg: {
    height: vs(280),
    overflow: "hidden",
    borderBottomLeftRadius: 45,
    borderBottomRightRadius: 45,
  },
  blob1: {
    position: "absolute",
    top: -40,
    right: -30,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  blob2: {
    position: "absolute",
    bottom: -20,
    left: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  elegantPattern: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.04,
  },
  patternImg: { width: "100%", height: "100%" },

  heroContent: {
    paddingHorizontal: 24,
    paddingTop: vs(20),
  },
  headerTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginTop: vs(25),
  },
  preTitle: {
    fontSize: 11,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.6)',
    letterSpacing: 2,
    marginBottom: 4,
  },
  mainTitle: {
    fontSize: 32,
    fontWeight: '900',
    color: '#FFF',
    letterSpacing: -1,
  },
  heroSub: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 12,
    lineHeight: 20,
    maxWidth: '80%',
  },
  backAction: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  scrollContent: { paddingTop: 0 },
  mainOverlap: { 
    marginTop: -vs(50), 
    paddingHorizontal: 20,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    backgroundColor: 'transparent',
    paddingTop: 10,
  },

  moduleCard: {
    borderRadius: 28,
    padding: 24,
    borderWidth: 1,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  titleGroup: {
    flex: 1,
    marginLeft: 16,
  },
  cardTagline: {
    fontSize: 10,
    fontWeight: '900',
    color: '#94A3B8',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  moduleTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  actionCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },
  moduleDesc: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: '500',
    marginBottom: 20,
    opacity: 0.8,
  },
  cardFooter: {
    marginTop: 4,
  },
  launchText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 12,
  },
  footerLine: {
    height: 1,
    width: '100%',
  },

  bottomSpace: {
    marginTop: 30,
    marginBottom: 60,
    alignItems: 'center',
  },
  systemNote: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    opacity: 0.6,
  },

  navBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
  },
  safeNav: { paddingBottom: 8 },
  navContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 54,
  },
  navBack: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  navTitle: {
    fontSize: 17,
    fontWeight: '700',
  }
});
