import React, { useState, useRef, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Text, RefreshControl } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { useTranslation } from 'react-i18next';

// Theme & Utils
import { COLORS, SPACING } from '@/shared/theme';

import { vs } from '@/shared/utils/responsive';
import { useTourStore } from '@/shared/store/tourStore';
import { useThemeColor } from '@/shared/hooks/use-theme-color';

// Earnings Feature Components & Hooks
import { useEarningsData } from '../hooks/useEarningsData';
import { EarningsHeader } from '../components/EarningsHeader';
import { EarningsGoalCard } from '../components/EarningsGoalCard';
import { StatsGrid } from '../components/StatsGrid';
import { RevenueChart } from '../components/RevenueChart';
import { TransactionsList } from '../components/TransactionsList';

import { useSpotlightTour } from '@/shared/hooks/useSpotlightTour';

export default function EarningsScreen() {
  const params = useLocalSearchParams();
  const tabBarHeight = useBottomTabBarHeight();
  const scrollRef = useRef<ScrollView>(null);
  const scrollY = useRef(0);

  const { t } = useTranslation();
  const {
    orderStats,
    secondsOnline,
    bonusMultiplier,
    chartData,
    activities,
    formatTime,
    refresh: refreshEarnings,
  } = useEarningsData();

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshEarnings();
    } finally {
      setRefreshing(false);
    }
  }, [refreshEarnings]);

  // Precision Refs for Absolute Measurement (App Tour)
  const refs = {
    wallet: useRef<View>(null),
    target: useRef<View>(null),
    metrics: useRef<View>(null),
    chart: useRef<View>(null),
    history: useRef<View>(null),
  };

  const keys = ['wallet', 'target', 'metrics', 'chart', 'history'];

  const { measureAndStart } = useTourStore();

  const { onScrollBeginDrag, onMomentumScrollEnd, onLayoutTarget } = useSpotlightTour({ refs, scrollRef, keys });

  const [tourVisible, setTourVisible] = useState(params.showTour === 'true');

  useEffect(() => {
    if (!tourVisible) return;
    setTourVisible(false);
    measureAndStart([
      { id: 'wallet', title: "Wallet Balance", desc: "View your total withdrawable earnings and pending settlements here.", icon: "wallet-outline", iconType: "Ionicons", targetRef: refs.wallet },
      { id: 'target', title: "Daily Target", desc: "Track your progress towards your daily earning goals and bonuses.", icon: "trending-up", iconType: "Ionicons", targetRef: refs.target },
      { id: 'metrics', title: "Efficiency Metrics", desc: "Analyze your active time, mission counts, and acceptance rates.", icon: "speedometer-outline", iconType: "Ionicons", targetRef: refs.metrics },
      { id: 'chart', title: "Revenue Analytics", desc: "Visualize your earnings trends over the past week with this dynamic chart.", icon: "bar-chart-outline", iconType: "Ionicons", targetRef: refs.chart },
      { id: 'history', title: "Recent Activity", desc: "Review your detailed transaction history and settlement statuses.", icon: "list", iconType: "Ionicons", targetRef: refs.history },
    ]);
  }, [tourVisible]);

  const bgColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: bgColor }]} edges={['bottom']}>
      <StatusBar style="light" />
      
      <ScrollView 
        ref={scrollRef}
        showsVerticalScrollIndicator={false} 
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={onRefresh} 
            tintColor="#FFF"
            colors={['#1800ad']}
          />
        }
        onScroll={(e) => {
          scrollY.current = e.nativeEvent.contentOffset.y;
        }}
        onScrollBeginDrag={onScrollBeginDrag}
        onMomentumScrollEnd={onMomentumScrollEnd}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: tabBarHeight + 30 }]}
        bounces={true}
      >
        <EarningsHeader 
          walletRef={refs.wallet}
          onMeasureWallet={onLayoutTarget('wallet')}
        />

        <View style={styles.mainContent}>
          <EarningsGoalCard 
            targetRef={refs.target}
            onMeasureTarget={onLayoutTarget('target')}
          />

          <StatsGrid 
            secondsOnline={secondsOnline}
            orderStats={orderStats}
            metricsRef={refs.metrics}
            onMeasureMetrics={onLayoutTarget('metrics')}
            formatTime={formatTime}
            bonusMultiplier={bonusMultiplier}
          />

          <RevenueChart 
            chartData={chartData}
            chartRef={refs.chart}
            onMeasureChart={onLayoutTarget('chart')}
          />

          <TransactionsList 
            activities={activities}
            historyRef={refs.history}
            onMeasureHistory={onLayoutTarget('history')}
          />

          <Text style={[styles.versionTag, { color: useThemeColor({}, 'subtext') }]}>
            {t('earnings.version_info', { version: '4.2.0' })}
          </Text>
        </View>
      </ScrollView>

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
    gap: SPACING.m,
  },
  mainContent: {
    paddingHorizontal: SPACING.l,
    marginTop: -vs(35),
    gap: SPACING.s,
  },
  versionTag: {
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.slate[400],
    marginTop: SPACING.m,
  },
});
