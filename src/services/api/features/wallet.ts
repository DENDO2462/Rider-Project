/**
 * Wallet service — wraps the driver-service /api/driver/wallet/* endpoints.
 * Locked A6 — money is `number` rupees (no paise integers).
 */
import apiClient from '../client';

export const WALLET_ENDPOINTS = {
  BALANCE: '/api/driver/wallet/balance',
  HISTORY: '/api/driver/wallet/history',
  CASH_IN_HAND: '/api/driver/wallet/cash-in-hand',
  CASH_RECONCILE: '/api/driver/wallet/cash-in-hand/reconcile',
  CASH_PAYMENT_INITIATE: '/api/driver/wallet/cash-in-hand/initiate-payment',
  BANK_ACCOUNTS: '/api/driver/wallet/bank-accounts',
  WITHDRAW: '/api/driver/wallet/withdraw',
  ALLOWANCE: '/api/driver/wallet/allowance',
  STATEMENTS: '/api/driver/wallet/statements',
} as const;

export interface WalletBalance {
  totalBalance: number;
  availableForWithdrawal: number;
  pendingSettlement: number;
  cashInHand: number;
  asOf: number;
}

export interface WalletTransaction {
  id: string;
  type: 'earning' | 'withdrawal' | 'bonus' | 'deduction' | 'refund';
  amount: number;
  balanceAfter: number;
  description: string;
  timestamp: string;
  status: 'pending' | 'settled' | 'failed';
  referenceId: string | null;
}

export interface CashInHandPendingOrder {
  orderId: string;
  amount: number;
  collectedAt: string;
}

export interface CashInHand {
  cashInHand: number;
  pendingCodOrders: CashInHandPendingOrder[];
  lastReconciled: string | null;
}

export interface BankAccount {
  id: string;
  bankName: string;
  accountHolderName: string;
  accountNumberMasked: string;
  ifscCode: string;
  isPrimary: boolean;
  status: 'pending_verification' | 'verified' | 'rejected';
  verifiedAt: string | null;
}

export interface AddBankAccountBody {
  accountHolderName: string;
  accountNumber: string;
  confirmAccountNumber: string;
  ifscCode: string;
  bankName: string;
  isPrimary?: boolean;
}

export interface Allowance {
  eligibleAmount: number;
  usedAmount: number;
  nextResetDate: string;
  fuelAllowance: { perKm: number; monthlyEarned: number };
}

export interface Statement {
  month: string;
  period: string;
  amount: number;
  status: 'available' | 'processing';
  type: 'earnings_summary';
  downloadUrl: string | null;
}

export interface WithdrawalResponse {
  transactionId: string;
  amount: number;
  status: 'pending';
  expectedSettlementBy: string;
}

interface Envelope<T> {
  success: true;
  data: T;
}
interface Paged<T> {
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

export const walletService = {
  async getBalance(): Promise<WalletBalance> {
    try {
      const { data } = await apiClient.get<Envelope<WalletBalance>>(WALLET_ENDPOINTS.BALANCE);
      const payload = data?.data;
      if (payload && typeof payload.totalBalance === 'number') return payload;
    } catch {
      /* fall through to zero balance */
    }
    return {
      totalBalance: 0,
      availableForWithdrawal: 0,
      pendingSettlement: 0,
      cashInHand: 0,
      asOf: Date.now(),
    };
  },
  async getHistory(args: { page?: number; limit?: number; type?: WalletTransaction['type'] | 'all' } = {}): Promise<Paged<WalletTransaction>> {
    const page = args.page ?? 1;
    const limit = args.limit ?? 20;
    try {
      const { data } = await apiClient.get<Paged<WalletTransaction>>(WALLET_ENDPOINTS.HISTORY, {
        params: { page, limit, type: args.type ?? 'all' },
      });
      if (data && Array.isArray(data.data)) return data;
    } catch {
      /* fall through */
    }
    return {
      success: true,
      data: [],
      pagination: { page, limit, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
    };
  },
  async getCashInHand(): Promise<CashInHand> {
    try {
      const { data } = await apiClient.get<Envelope<CashInHand>>(WALLET_ENDPOINTS.CASH_IN_HAND);
      const payload = data?.data;
      if (payload && typeof payload.cashInHand === 'number') return payload;
    } catch {
      /* fall through */
    }
    return { cashInHand: 0, pendingCodOrders: [], lastReconciled: null };
  },
  async reconcileCashInHand(args: { amount: number; method: 'hub_deposit' | 'upi_transfer' | 'admin_adjustment'; reference?: string }): Promise<CashInHand> {
    const { data } = await apiClient.post<Envelope<CashInHand>>(WALLET_ENDPOINTS.CASH_RECONCILE, args);
    return data.data;
  },
  async initiateCashInHandPayment(args: { amount: number; method: 'upi' | 'card' | 'app' }): Promise<{ orderId: string; paymentSessionId: string; paymentUrl: string }> {
    const { data } = await apiClient.post<Envelope<{ orderId: string; paymentSessionId: string; paymentUrl: string }>>(WALLET_ENDPOINTS.CASH_PAYMENT_INITIATE, args);
    return data.data;
  },
  async getBankAccounts(): Promise<BankAccount[]> {
    try {
      const { data } = await apiClient.get<Envelope<BankAccount[]>>(WALLET_ENDPOINTS.BANK_ACCOUNTS);
      return Array.isArray(data?.data) ? data.data : [];
    } catch {
      return [];
    }
  },
  async addBankAccount(body: AddBankAccountBody): Promise<BankAccount> {
    const { data } = await apiClient.post<Envelope<BankAccount>>(WALLET_ENDPOINTS.BANK_ACCOUNTS, body);
    return data.data;
  },
  async withdraw(args: { amount: number; bankAccountId: string }): Promise<WithdrawalResponse> {
    const { data } = await apiClient.post<Envelope<WithdrawalResponse>>(WALLET_ENDPOINTS.WITHDRAW, args);
    return data.data;
  },
  async getAllowance(): Promise<Allowance> {
    try {
      const { data } = await apiClient.get<Envelope<Allowance>>(WALLET_ENDPOINTS.ALLOWANCE);
      const payload = data?.data;
      if (payload && typeof payload.eligibleAmount === 'number') return payload;
    } catch {
      /* fall through to defaults */
    }
    // Backend route returned an unexpected payload (or 404 / 500). Hand the
    // screen a safe, empty shape so it renders an empty state instead of
    // crashing on `data.data` / property reads.
    return {
      eligibleAmount: 0,
      usedAmount: 0,
      nextResetDate: '',
      fuelAllowance: { perKm: 0, monthlyEarned: 0 },
    };
  },
  async getStatements(month?: string): Promise<Statement[]> {
    try {
      const { data } = await apiClient.get<Envelope<Statement[]>>(WALLET_ENDPOINTS.STATEMENTS, {
        params: month ? { month } : {},
      });
      return Array.isArray(data?.data) ? data.data : [];
    } catch {
      return [];
    }
  },
};
