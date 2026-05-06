import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { vs } from "@/shared/utils/responsive";
import { useThemeColor } from '@/shared/hooks/use-theme-color';
import { useTranslation } from 'react-i18next';
import { useSettings } from '@/core/providers/SettingsContext';
import { earningsService, type EarningsChart } from '@/services/api/features/earnings';

interface WeeklyInsightsProps {
  onLayout?: (event: any) => void;
}

const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

function deriveDayKey(label: string, fallbackIndex: number): string {
  const lower = (label || '').toLowerCase().slice(0, 3);
  return (DAY_KEYS as readonly string[]).includes(lower) ? lower : DAY_KEYS[fallbackIndex % 7]!;
}

export const WeeklyInsights = React.forwardRef<View, WeeklyInsightsProps>(({
  onLayout
}, ref) => {
  const { t } = useTranslation();
  const { darkMode } = useSettings();
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'subtext');
  const cardAltColor = useThemeColor({}, 'cardSecondary');

  const [chart, setChart] = useState<EarningsChart | null>(null);

  useEffect(() => {
    let cancelled = false;
    earningsService
      .getChart('week', 'day')
      .then((c) => { if (!cancelled) setChart(c); })
      .catch(() => { /* keep empty */ });
    return () => { cancelled = true; };
  }, []);

  const labels = chart?.labels ?? [];
  const values = chart?.values ?? [];
  const max = values.reduce((m, v) => (v > m ? v : m), 0);

  return (
    <View
      style={[styles.elegantCard, { backgroundColor: cardColor, shadowColor: subtextColor }]}
      ref={ref}
      onLayout={onLayout}
    >
      <View style={styles.metricHeaderRow}>
        <Text style={[styles.sectionTitle, { color: textColor }]}>{t('earnings.weekly_revenue')}</Text>
        <Feather name="bar-chart-2" size={18} color={subtextColor} />
      </View>

      <View style={styles.chartArea}>
        {labels.map((label, i) => {
          const v = values[i] ?? 0;
          const heightPct = max > 0 ? Math.max(5, Math.round((v / max) * 100)) : 0;
          return (
            <View key={i} style={styles.chartCol}>
              <View style={[styles.chartTrack, { backgroundColor: cardAltColor }]}>
                <LinearGradient
                  colors={darkMode ? ["#FFF", "rgba(255,255,255,0.6)"] : ["#1800ad", "#3B82F6"]}
                  style={[styles.chartFill, { height: `${heightPct}%` }]}
                />
              </View>
              <Text
                style={[styles.chartLabel, { color: subtextColor }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {t(`earnings.${deriveDayKey(label, i)}`)}
              </Text>
            </View>
          );
        })}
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
  metricHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  chartArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: vs(120),
    paddingTop: 10,
  },
  chartCol: {
    alignItems: 'center',
    flex: 1,
  },
  chartTrack: {
    width: 12,
    height: '100%',
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  chartFill: {
    width: '100%',
    borderRadius: 6,
  },
  chartLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 8,
    textTransform: 'uppercase',
  },
});