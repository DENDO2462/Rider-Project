/**
 * Earnings service.
 *
 * The driver-service does NOT expose /api/v1/earnings/*. Earnings views are
 * therefore derived from the wallet endpoints:
 *   - balance: /api/v1/wallet/balance
 *   - history: /api/v1/wallet/history (filtered to "earning" transactions)
 *
 * Leaderboard and incentives are not part of the driver-service yet, so they
 * resolve to empty payloads. The exported surface (method names + return
 * shapes) matches the previous version so screens/hooks don't change.
 *
 * Locked A6 — money is `number` rupees (no paise integers).
 */
import { walletService, type WalletTransaction } from './wallet';

export type Period = 'today' | 'week' | 'month';

export interface EarningsSummary {
  period: Period;
  totalEarnings: number;
  totalOrders: number;
  avgPerOrder: number;
  totalDistance: number;
  onlineHours: number;
  goal: { target: number; achieved: number; percentage: number };
}

export interface EarningsChart {
  labels: string[];
  values: number[];
}

export interface EarningsTransaction {
  id: string;
  type:
    | 'delivery_earning'
    | 'long_distance_bonus'
    | 'incentive_bonus'
    | 'deduction'
    | 'adjustment';
  orderId: string | null;
  amount: number;
  description: string;
  timestamp: string;
  status: 'pending' | 'settled' | 'failed';
}

export interface LeaderboardEntry {
  rank: number;
  displayName: string;
  earnings: number;
  orders: number;
  avatar: string | null;
}

export interface Leaderboard {
  myRank: number | null;
  myEarnings: number;
  topRiders: LeaderboardEntry[];
}

export interface Incentive {
  id: string;
  title: string;
  description: string;
  reward: number;
  progress: number;
  target: number;
  expiresAt: string;
  status: 'active' | 'completed' | 'expired';
}

export interface Paged<T> {
  success: true;
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

// ─── Date helpers (inline to avoid an extra util file) ──────────

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function startOfWeek(d: Date): Date {
  const x = startOfDay(d);
  const day = x.getDay(); // 0 = Sun
  const diff = (day + 6) % 7; // make Monday the start
  x.setDate(x.getDate() - diff);
  return x;
}

function startOfMonth(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), 1);
  return x;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getLast7Days(): { date: Date; label: string }[] {
  const today = new Date();
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (6 - i));
    return { date: d, label: WEEKDAY_LABELS[d.getDay()] };
  });
}

function getLast30Days(): { date: Date; label: string }[] {
  const today = new Date();
  return Array.from({ length: 30 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (29 - i));
    return { date: d, label: `${d.getDate()}` };
  });
}

// ─── Mapping ────────────────────────────────────────────────────

function isEarningTxn(t: WalletTransaction): boolean {
  return t.type === 'earning' || t.type === 'bonus';
}

function txnTimestamp(t: WalletTransaction): Date {
  return new Date(t.timestamp);
}

function inferEarningsTxnType(t: WalletTransaction): EarningsTransaction['type'] {
  if (t.type === 'bonus') return 'incentive_bonus';
  if (t.type === 'deduction') return 'deduction';
  if (t.type === 'refund') return 'adjustment';
  if (t.type === 'withdrawal') return 'adjustment';
  return 'delivery_earning';
}

function toEarningsTxn(t: WalletTransaction): EarningsTransaction {
  return {
    id: t.id,
    type: inferEarningsTxnType(t),
    orderId: t.referenceId,
    amount: t.amount,
    description: t.description,
    timestamp: t.timestamp,
    status: t.status,
  };
}

// ─── Service ────────────────────────────────────────────────────

export const earningsService = {
  async getSummary(period: Period = 'today'): Promise<EarningsSummary> {
    let txns: WalletTransaction[] = [];
    try {
      const result = await walletService.getHistory({ limit: 200 });
      txns = result.data ?? [];
    } catch {
      txns = [];
    }
    const now = new Date();
    const cutoff =
      period === 'today' ? startOfDay(now) : period === 'week' ? startOfWeek(now) : startOfMonth(now);
    const periodTxns = txns
      .filter((t) => isEarningTxn(t))
      .filter((t) => txnTimestamp(t) >= cutoff);
    const totalEarnings = periodTxns.reduce((s, t) => s + (t.amount ?? 0), 0);
    const totalOrders = periodTxns.length;
    const target = 1000;
    return {
      period,
      totalEarnings,
      totalOrders,
      avgPerOrder: totalOrders > 0 ? totalEarnings / totalOrders : 0,
      totalDistance: 0,
      onlineHours: 0,
      goal: {
        target,
        achieved: totalEarnings,
        percentage: Math.min(100, (totalEarnings / target) * 100),
      },
    };
  },

  async getChart(period: 'week' | 'month' = 'week', _groupBy: 'day' | 'hour' = 'day'): Promise<EarningsChart> {
    let txns: WalletTransaction[] = [];
    try {
      const result = await walletService.getHistory({ limit: 200 });
      txns = result.data ?? [];
    } catch {
      txns = [];
    }
    const earnings = txns.filter(isEarningTxn);
    const days = period === 'week' ? getLast7Days() : getLast30Days();
    return {
      labels: days.map((d) => d.label),
      values: days.map((d) =>
        earnings
          .filter((t) => isSameDay(txnTimestamp(t), d.date))
          .reduce((s, t) => s + (t.amount ?? 0), 0),
      ),
    };
  },

  async getTransactions(args: { page?: number; limit?: number; type?: EarningsTransaction['type'] | 'all' } = {}): Promise<Paged<EarningsTransaction>> {
    let result;
    try {
      result = await walletService.getHistory({
        page: args.page,
        limit: args.limit,
      });
    } catch {
      return {
        success: true,
        data: [],
        pagination: {
          page: args.page ?? 1,
          limit: args.limit ?? 20,
          total: 0,
          totalPages: 0,
          hasNext: false,
          hasPrev: false,
        },
      };
    }
    const items = (result.data ?? []).map(toEarningsTxn);
    const filtered = !args.type || args.type === 'all' ? items : items.filter((i) => i.type === args.type);
    return {
      success: true,
      data: filtered,
      pagination: result.pagination,
    };
  },

  async getLeaderboard(_period: Period = 'today', _city = 'bengaluru'): Promise<Leaderboard> {
    return { myRank: null, myEarnings: 0, topRiders: [] };
  },

  async getIncentives(): Promise<Incentive[]> {
    return [];
  },
};
