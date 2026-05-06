import { useMemo } from 'react';
import { useEarnings } from './useEarnings';

export interface WeeklyData {
  day: string;
  value: number;
  active: boolean;
}

export function useEarningsData() {
  const { summary, chart, activities: rawActivities, loading, error, refresh, bonusMultiplier } = useEarnings();

  const orderStats = useMemo(() => ({
    accepted: summary?.totalOrders ?? 0,
    received: (summary?.totalOrders ?? 0) + 2, // Mocking received as accepted + some delta for acceptance rate
  }), [summary]);

  const secondsOnline = (summary?.onlineHours ?? 0) * 3600;

  const chartData: WeeklyData[] = useMemo(() => chart.map(c => ({
    day: c.label.toLowerCase(), // RevenueChart uses t('earnings.' + item.day)
    value: c.value,
    active: c.active
  })), [chart]);

  const activities = rawActivities;

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    return `${hrs}h ${mins}m`;
  };

  return {
    orderStats,
    secondsOnline,
    chartData,
    activities,
    formatTime,
    loading,
    error,
    refresh,
    bonusMultiplier,
  };
}