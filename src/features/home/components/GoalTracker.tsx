import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useThemeColor } from '@/shared/hooks/use-theme-color';
import { useTranslation } from 'react-i18next';
import { useSettings } from '@/core/providers/SettingsContext';
import { useEarnings } from '@/features/earnings/hooks/useEarnings';

interface GoalTrackerProps {
  onLayout?: (event: any) => void;
}

export const GoalTracker = React.forwardRef<View, GoalTrackerProps>(({
  onLayout
}, ref) => {
  const { t } = useTranslation();
  const { darkMode } = useSettings();
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'subtext');
  const dividerColor = useThemeColor({}, 'border');
  const cardAltColor = useThemeColor({}, 'cardSecondary');
  const { summary } = useEarnings('today');

  const achieved = summary?.goal?.achieved ?? 0;
  const target = summary?.goal?.target ?? 0;
  const percentage = summary?.goal?.percentage ?? 0;
  const remaining = Math.max(0, target - achieved);
  const fillWidth = `${Math.min(100, percentage)}%` as `${number}%`;
  const bonus = summary && target > 0 ? Math.round(target * 0.1) : 0;

  return (
    <View
      style={[styles.elegantCard, { backgroundColor: cardColor }]}
      ref={ref}
      onLayout={onLayout}
    >
      <View style={styles.goalHeaderRow}>
        <Text style={[styles.sectionTitle, { color: textColor }]}>{t('earnings.daily_target', 'Daily Earnings Goal')}</Text>
        <View style={[styles.bonusBadge, { backgroundColor: darkMode ? '#451a03' : '#FEF3C7' }]}>
          <Feather name="zap" size={12} color="#D97706" />
          <Text style={styles.bonusBadgeText}>₹{bonus} Bonus</Text>
        </View>
      </View>

      <View style={styles.goalProgressArea}>
        <View style={styles.goalTextRow}>
          <Text style={[styles.goalCurrent, { color: textColor }]}>₹{achieved.toLocaleString('en-IN')}</Text>
          <Text style={[styles.goalTarget, { color: subtextColor }]}>/ ₹{target.toLocaleString('en-IN')}</Text>
        </View>

        <View style={[styles.progressBarBg, { backgroundColor: cardAltColor }]}>
          <LinearGradient
            colors={["#1800ad", "#3B82F6"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.progressBarFill, { width: fillWidth }]}
          />
        </View>
        <Text style={[styles.goalHint, { color: subtextColor }]}>
          {t('earnings.goal_insight', { defaultValue: `Earn ₹${remaining} more today to unlock your daily bonus.`, amount: remaining })}
        </Text>
      </View>

      <View style={styles.metricsDivider} />

      <View style={styles.activeBonusesList}>
        <View style={styles.bonusItem}>
          <View
            style={[styles.bonusIconBg, { backgroundColor: darkMode ? '#172554' : '#EFF6FF' }]}
          >
            <Feather name="cloud-rain" size={14} color="#3B82F6" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.bonusTitle, { color: textColor }]}>{t('home.bonus_active_title', 'Active Bonus')}</Text>
            <Text style={[styles.bonusSub, { color: subtextColor }]}>
              {summary?.totalOrders ? `${summary.totalOrders} ${t('home.bonus_orders_today', 'orders contributing today')}` : t('home.bonus_empty', 'No bonus campaigns active right now.')}
            </Text>
          </View>
          <Feather name="check-circle" size={16} color="#10B981" />
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  elegantCard: {
    backgroundColor: "#FFF",
    borderRadius: 20,
    padding: 22,
    elevation: 8,
    shadowColor: "#94A3B8",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
    letterSpacing: 0.3,
  },
  metricsDivider: { height: 1, backgroundColor: "#F1F5F9", marginVertical: 18 },
  goalHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },
  bonusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  bonusBadgeText: { fontSize: 11, fontWeight: "700", color: "#D97706" },
  goalProgressArea: { marginBottom: 10 },
  goalTextRow: {
    flexDirection: "row",
    alignItems: "baseline",
    marginBottom: 8,
  },
  goalCurrent: {
    fontSize: 28,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.5,
  },
  goalTarget: {
    fontSize: 14,
    fontWeight: "600",
    color: "#94A3B8",
    marginLeft: 4,
  },
  progressBarBg: {
    height: 10,
    borderRadius: 5,
    backgroundColor: "#F1F5F9",
    marginBottom: 10,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 5,
  },
  goalHint: {
    fontSize: 12,
    fontWeight: "500",
    color: "#64748B",
    lineHeight: 18,
  },
  activeBonusesList: {
    marginTop: 4,
  },
  bonusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bonusIconBg: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bonusTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
  },
  bonusSub: {
    fontSize: 12,
    fontWeight: "500",
    color: "#64748B",
    marginTop: 2,
  },
});

  