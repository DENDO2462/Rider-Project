import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { FontAwesome5, Octicons } from "@expo/vector-icons";
import { useThemeColor } from '@/shared/hooks/use-theme-color';
import { useTranslation } from 'react-i18next';
import { useEarnings } from '@/features/earnings/hooks/useEarnings';

interface PerformanceStatsProps {
  onLayout?: (event: any) => void;
}

export const PerformanceStats = React.forwardRef<View, PerformanceStatsProps>(({
  onLayout
}, ref) => {
  const { t } = useTranslation();
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'subtext');
  const dividerColor = useThemeColor({}, 'border');
  const { summary } = useEarnings('today');

  const totalEarnings = summary?.totalEarnings ?? 0;
  const totalOrders = summary?.totalOrders ?? 0;

  return (
    <View
      style={[styles.elegantCard, { backgroundColor: cardColor, shadowColor: subtextColor }]}
      ref={ref}
      onLayout={onLayout}
    >
      <Text style={[styles.sectionTitle, { color: textColor }]}>{t('home.daily_performance')}</Text>
      <View style={[styles.metricsDivider, { backgroundColor: dividerColor }]} />
      <View style={styles.metricsRow}>
        <View style={styles.metricBlock}>
          <View style={styles.metricHeaderRow}>
            <FontAwesome5 name="wallet" size={12} color={subtextColor} />
            <Text style={[styles.metricLabel, { color: subtextColor }]}>{t('leaderboard.earnings_label').toUpperCase()}</Text>
          </View>
          <Text style={[styles.metricValue, { color: textColor }]}>₹{totalEarnings.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</Text>
          <Text style={[styles.trendNeutralText, { color: subtextColor }]}>{t('home.today_label', 'Today')}</Text>
        </View>

        <View style={[styles.verticalDivider, { backgroundColor: dividerColor }]} />

        <View style={styles.metricBlock}>
          <View style={styles.metricHeaderRow}>
            <Octicons name="tasklist" size={12} color={subtextColor} />
            <Text style={[styles.metricLabel, { color: subtextColor }]}>{t('leaderboard.missions_label').toUpperCase()}</Text>
          </View>
          <Text style={[styles.metricValue, { color: textColor }]}>{totalOrders}</Text>
          <Text style={[styles.trendNeutralText, { color: subtextColor }]}>{t('home.completed_today', '{{count}} completed today', { count: totalOrders })}</Text>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  elegantCard: {
    borderRadius: 20,
    padding: 22,
    marginBottom: 20,
    elevation: 6,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  metricsDivider: { height: 1, marginVertical: 18 },
  metricsRow: { flexDirection: "row", alignItems: "center" },
  metricBlock: { flex: 1 },
  metricHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  metricValue: {
    fontSize: 20,
    fontWeight: "800",
    marginBottom: 4,
  },
  trendNeutralText: {
    fontSize: 11,
    fontWeight: "500",
  },
  verticalDivider: {
    width: 1,
    height: '60%',
    marginHorizontal: 15,
  },
});