/**
 * Earnings service — DUMMY MODE.
 * getSummary / getChart / getTransactions delegate to walletService (already mocked).
 * getLeaderboard and getIncentives return fixture data directly.
 */
import { walletService, type WalletTransaction } from './wallet';

export const EARNINGS_ENDPOINTS = {
  LEADERBOARD: '/api/driver/earnings/leaderboard',
  INCENTIVES: '/api/driver/earnings/incentives',
} as const;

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

// ─── Date helpers ────────────────────────────────────────────────

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function startOfWeek(d: Date): Date {
  const x = startOfDay(d);
  const day = x.getDay();
  const diff = (day + 6) % 7;
  x.setDate(x.getDate() - diff);
  return x;
}

function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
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

// ─── Mapping ─────────────────────────────────────────────────────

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

// ─── Dummy leaderboard & incentives ─────────────────────────────

function expiresIn(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

const DUMMY_LEADERBOARD: Leaderboard = {
  myRank: 4,
  myEarnings: 4250,
  topRiders: [
    { rank: 1, displayName: 'Vikram S.',   earnings: 8420, orders: 62, avatar: null },
    { rank: 2, displayName: 'Ravi K.',     earnings: 7850, orders: 58, avatar: null },
    { rank: 3, displayName: 'Suresh M.',   earnings: 6900, orders: 51, avatar: null },
    { rank: 4, displayName: 'Arjun K.',    earnings: 4250, orders: 38, avatar: null },
    { rank: 5, displayName: 'Dinesh P.',   earnings: 3980, orders: 34, avatar: null },
    { rank: 6, displayName: 'Karthik R.',  earnings: 3540, orders: 29, avatar: null },
    { rank: 7, displayName: 'Anand V.',    earnings: 3120, orders: 25, avatar: null },
    { rank: 8, displayName: 'Pradeep N.',  earnings: 2890, orders: 22, avatar: null },
    { rank: 9, displayName: 'Manoj B.',    earnings: 2650, orders: 19, avatar: null },
    { rank: 10, displayName: 'Sanjay T.', earnings: 2200, orders: 16, avatar: null },
  ],
};

const DUMMY_INCENTIVES: Incentive[] = [
  {
    id: 'inc-01',
    title: '20 Deliveries This Week',
    description: 'Complete 20 deliveries this week and earn a bonus',
    reward: 300,
    progress: 14,
    target: 20,
    expiresAt: expiresIn(3),
    status: 'active',
  },
  {
    id: 'inc-02',
    title: '5-Star Streak',
    description: 'Get 5-star ratings on 10 consecutive deliveries',
    reward: 500,
    progress: 7,
    target: 10,
    expiresAt: expiresIn(7),
    status: 'active',
  },
  {
    id: 'inc-03',
    title: 'Peak Hour Champion',
    description: 'Complete 5 deliveries during peak hours (12–2 PM or 7–9 PM)',
    reward: 200,
    progress: 5,
    target: 5,
    expiresAt: expiresIn(1),
    status: 'completed',
  },
];

// ─── Service ─────────────────────────────────────────────────────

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
    const totalOrders = periodTxns.filter((t) => t.type === 'earning').length;
    const target = period === 'today' ? 500 : period === 'week' ? 3000 : 12000;
    return {
      period,
      totalEarnings,
      totalOrders,
      avgPerOrder: totalOrders > 0 ? totalEarnings / totalOrders : 0,
      totalDistance: totalOrders * 3.2,
      onlineHours: period === 'today' ? 4.5 : period === 'week' ? 28 : 112,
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
      result = await walletService.getHistory({ page: args.page, limit: args.limit });
    } catch {
      return {
        success: true,
        data: [],
        pagination: { page: args.page ?? 1, limit: args.limit ?? 20, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
      };
    }
    const items = (result.data ?? []).map(toEarningsTxn);
    const filtered = !args.type || args.type === 'all' ? items : items.filter((i) => i.type === args.type);
    return { success: true, data: filtered, pagination: result.pagination };
  },

  async getLeaderboard(_period: Period = 'today', _city = 'bengaluru'): Promise<Leaderboard> {
    return DUMMY_LEADERBOARD;
  },

  async getIncentives(): Promise<Incentive[]> {
    return DUMMY_INCENTIVES;
  },
};
