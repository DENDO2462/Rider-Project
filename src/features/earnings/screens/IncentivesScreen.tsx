import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Dimensions, ActivityIndicator, RefreshControl } from 'react-native';
import { Stack, useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeColor } from '@/shared/hooks/use-theme-color';
import { useSettings } from '@/core/providers/SettingsContext';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTourStore } from '@/shared/store/tourStore';
import { useSpotlightTour } from '@/shared/hooks/useSpotlightTour';
import { earningsService, type Incentive } from '@/services/api/features/earnings';
import { locationService, type OperatingZone } from '@/services/api/features/location';

const PRIMARY_BLUE = '#1800ad';

export default function IncentivesScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ showTour?: string }>();
  const { t } = useTranslation();
  const scrollRef = useRef<ScrollView>(null);

  // Precision Refs
  const refs = {
    potential: useRef<View>(null),
    milestones: useRef<View>(null),
    surge: useRef<View>(null),
  };

  const { showWelcome, setScrollRef, setScrollY } = useTourStore();
  const { onLayoutTarget, onScrollBeginDrag, onMomentumScrollEnd } = useSpotlightTour();
  const [tourVisible, setTourVisible] = React.useState(params.showTour === 'true');

  React.useEffect(() => {
    setScrollRef(scrollRef);
    return () => setScrollRef(null);
  }, [scrollRef]);

  React.useEffect(() => {
    if (!tourVisible) return;
    setTourVisible(false);
    showWelcome('incentives', [
      { id: 'potential', title: "Earnings Potential", desc: "See how much extra you can earn today by completing milestones and working during surge hours.", icon: "cash-outline", iconType: "Ionicons", targetRef: refs.potential },
      { id: 'milestones', title: "Daily Milestones", desc: "Track your progress on active missions. Complete these to unlock cash rewards.", icon: "trophy-outline", iconType: "Ionicons", targetRef: refs.milestones },
      { id: 'surge', title: "Surge Schedule", desc: "Plan your day around these high-demand periods to earn extra on every delivery.", icon: "trending-up-outline", iconType: "Ionicons", targetRef: refs.surge },
    ]);
  }, [tourVisible]);

  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        router.back();
        return true;
      };

      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        onBackPress
      );

      return () => subscription.remove();
    }, [router])
  );

  // Theme support
  const bgColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'subtext');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const cardAltColor = useThemeColor({}, 'cardSecondary');
  
  const { darkMode } = useSettings();
  const isDark = darkMode;

  // ── Live data: incentives (milestones) + operating zones (surge schedule) ──
  const [milestones, setMilestones] = useState<Incentive[]>([]);
  const [surgeZones, setSurgeZones] = useState<OperatingZone[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [potential, setPotential] = useState<number>(0);

  const loadData = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const [incentives, zones] = await Promise.all([
        earningsService.getIncentives().catch(() => [] as Incentive[]),
        locationService.listOperatingZones().catch(() => [] as OperatingZone[]),
      ]);
      setMilestones(incentives);
      setSurgeZones(zones.filter((z) => z.demandLevel === 'high' || z.demandLevel === 'very_high'));
      // Potential = sum of remaining milestone rewards still active
      const remaining = incentives
        .filter((i) => i.status === 'active')
        .reduce((sum, i) => sum + (i.reward || 0), 0);
      setPotential(remaining);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData]),
  );

  const onRefresh = useCallback(() => {
    void loadData(true);
  }, [loadData]);

  return (
    <View style={[styles.container, { backgroundColor: bgColor }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <LinearGradient colors={[PRIMARY_BLUE, '#2563EB']} style={styles.header}>
        <SafeAreaView edges={['top']} style={styles.headerContent}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{t('incentives.title')}</Text>
          <View style={styles.potentialBox} ref={refs.potential} onLayout={onLayoutTarget('potential')}>
             <Text style={styles.potentialLabel}>{t('incentives.potential_label')}</Text>
             <Text style={styles.potentialValue}>₹{potential.toFixed(2)}</Text>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <ScrollView 
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent} 
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={onRefresh} 
            tintColor="#FFF"
            colors={[PRIMARY_BLUE]}
          />
        }
        onScroll={(e) => setScrollY(e.nativeEvent.contentOffset.y)}
        onScrollBeginDrag={onScrollBeginDrag}
        onMomentumScrollEnd={onMomentumScrollEnd}
      >
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: textColor }]}>{t('incentives.ongoing_milestones')}</Text>
        </View>

        {loading && milestones.length === 0 ? (
          <ActivityIndicator color={PRIMARY_BLUE} style={{ marginVertical: 30 }} />
        ) : (
          milestones.map((milestone, index: number) => {
            const safeTarget = milestone.target > 0 ? milestone.target : 1;
            return (
              <View
                key={milestone.id}
                style={[styles.milestoneCard, { backgroundColor: cardColor, borderColor: borderColor, borderWidth: isDark ? 1 : 0 }]}
                ref={index === 0 ? refs.milestones : undefined}
                onLayout={index === 0 ? onLayoutTarget('milestones') : undefined}
              >
                <View style={[styles.milestoneIconBox, { backgroundColor: isDark ? '#1e1b4b' : '#EEF2FF' }]}>
                  <Ionicons name="trophy" size={24} color={isDark ? '#818cf8' : PRIMARY_BLUE} />
                </View>
                <View style={styles.milestoneInfo}>
                   <View style={styles.milestoneHeader}>
                      <Text style={[styles.milestoneTitle, { color: textColor }]}>{milestone.title}</Text>
                      <Text style={styles.milestoneReward}>₹{milestone.reward}</Text>
                   </View>
                   <Text style={[styles.milestoneSub, { color: subtextColor }]}>{t('incentives.milestones.target_desc', { count: milestone.target })}</Text>

                   <View style={styles.progressContainer}>
                      <View style={[styles.progressBarBg, { backgroundColor: cardAltColor }]}>
                         <View style={[styles.progressBarFill, { width: `${Math.min(100, (milestone.progress / safeTarget) * 100)}%` }]} />
                      </View>
                      <Text style={[styles.progressText, { color: subtextColor }]}>{milestone.progress} / {milestone.target} {t('common.completed')}</Text>
                   </View>
                </View>
              </View>
            );
          })
        )}

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: textColor }]}>{t('incentives.surge_schedule')}</Text>
        </View>

        {surgeZones.map((surge, index: number) => {
          const multiplier = surge.demandLevel === 'very_high' ? 2 : 1.5;
          const isActive = surge.activeOrders > 0;
          return (
            <View
              key={surge.id}
              style={[styles.surgeCard, { backgroundColor: cardColor, borderColor: isDark ? borderColor : PRIMARY_BLUE, borderLeftWidth: 4 }]}
              ref={index === 0 ? refs.surge : undefined}
              onLayout={index === 0 ? onLayoutTarget('surge') : undefined}
            >
               <View style={styles.surgeTimeBox}>
                  <Ionicons name="time-outline" size={18} color={subtextColor} />
                  <Text style={[styles.surgeTime, { color: textColor }]}>{surge.name}</Text>
               </View>
               <View style={styles.surgeMultiplier}>
                  <Text style={[styles.multiplierText, { color: isDark ? '#818cf8' : PRIMARY_BLUE }]}>{multiplier}x</Text>
                  <Text style={[styles.surgeLabel, { color: subtextColor }]}>{isActive ? t('common.active') : t('common.upcoming')}</Text>
               </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    height: 260,
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
    paddingHorizontal: 25,
  },
  headerContent: {
    flex: 1,
    paddingTop: 10,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: '#FFF',
    marginBottom: 20,
  },
  potentialBox: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  potentialLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.8)',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
  potentialValue: {
    fontSize: 32,
    fontWeight: '900',
    color: '#FFF',
  },
  scrollContent: {
    paddingHorizontal: 25,
    paddingBottom: 40,
  },
  sectionHeader: {
    marginTop: 30,
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1,
  },
  milestoneCard: {
    flexDirection: 'row',
    padding: 20,
    borderRadius: 25,
    marginBottom: 15,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
  },
  milestoneIconBox: {
    width: 56,
    height: 56,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  milestoneInfo: {
    flex: 1,
  },
  milestoneHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  milestoneTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  milestoneReward: {
    fontSize: 16,
    fontWeight: '900',
    color: '#10B981',
  },
  milestoneSub: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 15,
  },
  progressContainer: {
    marginTop: 5,
  },
  progressBarBg: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: PRIMARY_BLUE,
    borderRadius: 4,
  },
  progressText: {
    fontSize: 11,
    fontWeight: '700',
  },
  surgeCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderRadius: 20,
    marginBottom: 12,
  },
  surgeTimeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  surgeTime: {
    fontSize: 14,
    fontWeight: '800',
  },
  surgeMultiplier: {
    alignItems: 'flex-end',
  },
  multiplierText: {
    fontSize: 18,
    fontWeight: '900',
  },
  surgeLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
});