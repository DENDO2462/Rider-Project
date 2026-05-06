import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useRef } from 'react';

// Theme & Utils
import { useThemeColor } from '@/shared/hooks/use-theme-color';
import { useTranslation } from 'react-i18next';
import { ms } from '@/shared/utils/responsive';

// Components
import { LeaderboardPodium } from '../components/LeaderboardPodium';
import { LeaderboardRow } from '../components/LeaderboardRow';
import { useLeaderboard } from '../hooks/useLeaderboard';

const PRIMARY_BLUE = '#1800ad';

import { useTourStore } from '@/shared/store/tourStore';
import { useSpotlightTour } from '@/shared/hooks/useSpotlightTour';

export default function LeaderboardScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ showTour?: string }>();
  const { t } = useTranslation();
  const scrollRef = useRef<ScrollView>(null);

  // Precision Refs
  const refs = {
    season: useRef<View>(null),
    podium: useRef<View>(null),
    rankings: useRef<View>(null),
  };

  const { showWelcome, setScrollRef, setScrollY } = useTourStore();
  const { onLayoutTarget } = useSpotlightTour();
  const [tourVisible, setTourVisible] = React.useState(params.showTour === 'true');

  React.useEffect(() => {
    setScrollRef(scrollRef);
    return () => setScrollRef(null);
  }, [scrollRef]);

  React.useEffect(() => {
    if (!tourVisible) return;
    setTourVisible(false);
    showWelcome('leaderboard', [
      { id: 'season', title: "Season Hub", desc: "Track the current leaderboard season and your relative standing among city riders.", icon: "trophy", iconType: "Ionicons", targetRef: refs.season },
      { id: 'podium', title: "City Champions", desc: "The top 3 performers are featured here. Maintain high delivery counts to reach the podium.", icon: "podium", iconType: "Ionicons", targetRef: refs.podium },
      { id: 'rankings', title: "Detailed Rankings", desc: "View a complete list of top riders and see the gap to the next rank.", icon: "list", iconType: "Ionicons", targetRef: refs.rankings },
    ]);
  }, [tourVisible]);

  const bgColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'subtext');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');

  // ── Live data from /earnings/leaderboard ──
  const { data: lb, loading } = useLeaderboard({ period: 'today' });
  const rows = useMemo(() => {
    if (!lb) return [] as Array<{ id: string; name: string; deliveries: number; image: string; rank: number }>;
    return lb.topRiders.map((r) => ({
      id: String(r.rank),
      name: r.displayName,
      deliveries: r.orders,
      image: r.avatar ?? '',
      rank: r.rank,
    }));
  }, [lb]);
  const topThree = rows.slice(0, 3);
  const others = rows.slice(3);

  return (
    <View style={[styles.container, { backgroundColor: bgColor }]}>
      <StatusBar style="light" />

      {/* 🔴 PREMIUM HERO HEADER */}
      <View style={[styles.headerHero, { paddingTop: Platform.OS === 'ios' ? 60 : 40 }]}>
        <LinearGradient
          colors={['#1800ad', '#2563EB']}
          style={styles.headerGradient}
        />
        <View style={styles.blob1} />
        <View style={styles.blob2} />

        <View style={styles.headerContent}>
          <View style={styles.navRow}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
              <Ionicons name="arrow-back" size={24} color="#FFF" />
            </TouchableOpacity>
            <Text style={styles.headerTitleText}>{t('leaderboard.hub_title')}</Text>
            <View style={styles.badge} ref={refs.season} onLayout={onLayoutTarget('season')}>
              <Text style={styles.badgeText}>{t('leaderboard.season', { count: 1 })}</Text>
            </View>
          </View>

          <View style={styles.heroMain}>
            <Text style={styles.heroTag}>{t('leaderboard.top_tag')}</Text>
            <Text style={styles.heroTitle}>{t('leaderboard.title')}</Text>
          </View>
        </View>
      </View>

      <ScrollView 
        ref={scrollRef}
        style={styles.listContainer}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(e) => setScrollY(e.nativeEvent.contentOffset.y)}
      >
        <View ref={refs.podium} onLayout={onLayoutTarget('podium')} collapsable={false}>
          {loading && rows.length === 0 ? (
            <ActivityIndicator color={PRIMARY_BLUE} style={{ marginVertical: 30 }} />
          ) : topThree.length === 3 ? (
            <LeaderboardPodium topThree={topThree} textColor={textColor} />
          ) : null}
        </View>

        {others.map((item, index) => (
          <View 
            key={item.id}
            ref={index === 0 ? refs.rankings : undefined}
            onLayout={index === 0 ? onLayoutTarget('rankings') : undefined}
            collapsable={false}
          >
            <LeaderboardRow 
              item={item}
              textColor={textColor}
              subtextColor={subtextColor}
              cardColor={cardColor}
              borderColor={borderColor}
            />
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerHero: { 
    backgroundColor: PRIMARY_BLUE, 
    borderBottomLeftRadius: 50, 
    borderBottomRightRadius: 50, 
    overflow: 'hidden',
    paddingBottom: 40,
  },
  headerGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  blob1: {
    position: 'absolute',
    top: -ms(40),
    right: -ms(30),
    width: ms(160),
    height: ms(160),
    borderRadius: ms(80),
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  blob2: {
    position: 'absolute',
    bottom: -ms(20),
    left: -ms(40),
    width: ms(120),
    height: ms(120),
    borderRadius: ms(60),
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  headerContent: {
    paddingHorizontal: 25,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitleText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFF',
  },
  badge: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#FFF',
    letterSpacing: 1,
  },
  heroMain: {
    marginTop: 25,
    gap: 8,
  },
  heroTag: {
    fontSize: 11,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.6)',
    letterSpacing: 2,
  },
  heroTitle: {
    fontSize: 32,
    fontWeight: '900',
    color: '#FFF',
    letterSpacing: -0.5,
  },
  listContainer: {
    flex: 1,
    marginTop: -25,
  },
  scrollContent: {
    paddingHorizontal: 25,
    paddingBottom: 50,
  }
});