/**
 * Wallet service — DUMMY MODE.
 * All methods return local fixture data; no network calls are made.
 */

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
  cashfreeTransferId?: string | null;
  amount: number;
  status: 'completed' | 'pending';
  expectedSettlementBy: string;
  queued?: boolean;
}

// ─── Helpers ────────────────────────────────────────────────────

function daysAgo(n: number, hour = 10): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 30, 0, 0);
  return d.toISOString();
}

function monthsAgo(n: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() - n, 1);
  return d.toISOString();
}

const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// ─── Dummy data ──────────────────────────────────────────────────

const DUMMY_TRANSACTIONS: WalletTransaction[] = [
  { id: 'txn-01', type: 'earning', amount: 85,   balanceAfter: 4250, description: 'Delivery #ORD-7891', timestamp: daysAgo(0, 14), status: 'settled', referenceId: 'ord-7891' },
  { id: 'txn-02', type: 'earning', amount: 120,  balanceAfter: 4165, description: 'Delivery #ORD-7890', timestamp: daysAgo(0, 11), status: 'settled', referenceId: 'ord-7890' },
  { id: 'txn-03', type: 'bonus',   amount: 200,  balanceAfter: 4045, description: 'Weekend surge bonus', timestamp: daysAgo(1, 20), status: 'settled', referenceId: null },
  { id: 'txn-04', type: 'earning', amount: 95,   balanceAfter: 3845, description: 'Delivery #ORD-7885', timestamp: daysAgo(1, 16), status: 'settled', referenceId: 'ord-7885' },
  { id: 'txn-05', type: 'earning', amount: 110,  balanceAfter: 3750, description: 'Delivery #ORD-7879', timestamp: daysAgo(2, 13), status: 'settled', referenceId: 'ord-7879' },
  { id: 'txn-06', type: 'withdrawal', amount: -500, balanceAfter: 3640, description: 'Bank transfer to HDFC ****4321', timestamp: daysAgo(3, 9), status: 'settled', referenceId: null },
  { id: 'txn-07', type: 'earning', amount: 75,   balanceAfter: 4140, description: 'Delivery #ORD-7870', timestamp: daysAgo(3, 15), status: 'settled', referenceId: 'ord-7870' },
  { id: 'txn-08', type: 'earning', amount: 88,   balanceAfter: 4065, description: 'Delivery #ORD-7863', timestamp: daysAgo(4, 12), status: 'settled', referenceId: 'ord-7863' },
  { id: 'txn-09', type: 'earning', amount: 102,  balanceAfter: 3977, description: 'Delivery #ORD-7855', timestamp: daysAgo(5, 10), status: 'settled', referenceId: 'ord-7855' },
  { id: 'txn-10', type: 'deduction', amount: -50, balanceAfter: 3875, description: 'Cash-in-hand adjustment', timestamp: daysAgo(5, 18), status: 'settled', referenceId: null },
  { id: 'txn-11', type: 'earning', amount: 90,   balanceAfter: 3925, description: 'Delivery #ORD-7842', timestamp: daysAgo(6, 11), status: 'settled', referenceId: 'ord-7842' },
  { id: 'txn-12', type: 'earning', amount: 130,  balanceAfter: 3835, description: 'Delivery #ORD-7831 (long distance)', timestamp: daysAgo(7, 14), status: 'settled', referenceId: 'ord-7831' },
  { id: 'txn-13', type: 'earning', amount: 78,   balanceAfter: 3705, description: 'Delivery #ORD-7820', timestamp: daysAgo(8, 10), status: 'settled', referenceId: 'ord-7820' },
  { id: 'txn-14', type: 'bonus',   amount: 150,  balanceAfter: 3627, description: 'Incentive: 20-order milestone', timestamp: daysAgo(9, 21), status: 'settled', referenceId: null },
  { id: 'txn-15', type: 'earning', amount: 92,   balanceAfter: 3477, description: 'Delivery #ORD-7808', timestamp: daysAgo(10, 13), status: 'settled', referenceId: 'ord-7808' },
  { id: 'txn-16', type: 'withdrawal', amount: -300, balanceAfter: 3385, description: 'Bank transfer to HDFC ****4321', timestamp: daysAgo(12, 9), status: 'settled', referenceId: null },
  { id: 'txn-17', type: 'earning', amount: 115,  balanceAfter: 3685, description: 'Delivery #ORD-7795', timestamp: daysAgo(14, 15), status: 'settled', referenceId: 'ord-7795' },
  { id: 'txn-18', type: 'earning', amount: 68,   balanceAfter: 3570, description: 'Delivery #ORD-7780', timestamp: daysAgo(15, 11), status: 'settled', referenceId: 'ord-7780' },
  { id: 'txn-19', type: 'earning', amount: 145,  balanceAfter: 3502, description: 'Delivery #ORD-7763 (long distance)', timestamp: daysAgo(18, 16), status: 'settled', referenceId: 'ord-7763' },
  { id: 'txn-20', type: 'earning', amount: 83,   balanceAfter: 3357, description: 'Delivery #ORD-7750', timestamp: daysAgo(22, 12), status: 'settled', referenceId: 'ord-7750' },
];

const DUMMY_BALANCE: WalletBalance = {
  totalBalance: 4250,
  availableForWithdrawal: 3800,
  pendingSettlement: 450,
  cashInHand: 120,
  asOf: Date.now(),
};

const DUMMY_BANK_ACCOUNTS: BankAccount[] = [
  {
    id: 'bank-01',
    bankName: 'HDFC Bank',
    accountHolderName: 'Arjun Kumar',
    accountNumberMasked: '****4321',
    ifscCode: 'HDFC0001234',
    isPrimary: true,
    status: 'verified',
    verifiedAt: '2023-09-15T10:00:00.000Z',
  },
];

let _cashInHand = 120;
let _bankAccounts = [...DUMMY_BANK_ACCOUNTS];

// ─── Service ────────────────────────────────────────────────────

export const walletService = {
  async getBalance(): Promise<WalletBalance> {
    await delay(300);
    return { ...DUMMY_BALANCE, cashInHand: _cashInHand, asOf: Date.now() };
  },

  async getHistory(args: { page?: number; limit?: number; type?: WalletTransaction['type'] | 'all' } = {}): Promise<{
    success: true;
    data: WalletTransaction[];
    pagination: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean };
  }> {
    await delay(300);
    const page = args.page ?? 1;
    const limit = args.limit ?? 20;
    const filtered =
      !args.type || args.type === 'all'
        ? DUMMY_TRANSACTIONS
        : DUMMY_TRANSACTIONS.filter((t) => t.type === args.type);
    const total = filtered.length;
    const start = (page - 1) * limit;
    const slice = filtered.slice(start, start + limit);
    return {
      success: true,
      data: slice,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: start + limit < total,
        hasPrev: page > 1,
      },
    };
  },

  async getCashInHand(): Promise<CashInHand> {
    await delay(300);
    return {
      cashInHand: _cashInHand,
      pendingCodOrders: [
        { orderId: 'ord-7891', amount: 120, collectedAt: daysAgo(0, 14) },
      ],
      lastReconciled: daysAgo(1, 9),
    };
  },

  async reconcileCashInHand(args: {
    amount: number;
    method: 'hub_deposit' | 'upi_transfer' | 'admin_adjustment';
    reference?: string;
  }): Promise<CashInHand> {
    await delay(500);
    _cashInHand = Math.max(0, _cashInHand - args.amount);
    return { cashInHand: _cashInHand, pendingCodOrders: [], lastReconciled: new Date().toISOString() };
  },

  async initiateCashInHandPayment(args: {
    amount: number;
    method: 'upi' | 'card' | 'app';
    upiApp?: string;
  }): Promise<{ orderId: string; paymentSessionId: string; paymentUrl: string }> {
    await delay(400);
    return {
      orderId: `CASH-${Date.now()}`,
      paymentSessionId: `ps_dummy_${Date.now()}`,
      paymentUrl: 'https://sandbox.cashfree.com/pg/orders',
    };
  },

  async getBankAccounts(): Promise<BankAccount[]> {
    await delay(300);
    return [..._bankAccounts];
  },

  async addBankAccount(body: AddBankAccountBody): Promise<BankAccount> {
    await delay(600);
    const newAccount: BankAccount = {
      id: `bank-${Date.now()}`,
      bankName: body.bankName,
      accountHolderName: body.accountHolderName,
      accountNumberMasked: `****${body.accountNumber.slice(-4)}`,
      ifscCode: body.ifscCode,
      isPrimary: !!body.isPrimary,
      status: 'pending_verification',
      verifiedAt: null,
    };
    if (newAccount.isPrimary) {
      _bankAccounts = _bankAccounts.map((a) => ({ ...a, isPrimary: false }));
    }
    _bankAccounts = [newAccount, ..._bankAccounts];
    return newAccount;
  },

  async withdraw(args: { amount: number; bankAccountId: string }): Promise<WithdrawalResponse> {
    await delay(800);
    const settlementDate = new Date();
    settlementDate.setHours(settlementDate.getHours() + 2);
    return {
      transactionId: `txn-w-${Date.now()}`,
      cashfreeTransferId: `cf-${Date.now()}`,
      amount: args.amount,
      status: 'completed',
      expectedSettlementBy: settlementDate.toISOString(),
    };
  },

  async getAllowance(): Promise<Allowance> {
    await delay(300);
    return {
      eligibleAmount: 2000,
      usedAmount: 650,
      nextResetDate: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString(),
      fuelAllowance: { perKm: 2.5, monthlyEarned: 812 },
    };
  },

  async getStatements(): Promise<Statement[]> {
    await delay(300);
    return [
      { month: 'April 2026', period: '01 Apr – 30 Apr', amount: 18450, status: 'available', type: 'earnings_summary', downloadUrl: null },
      { month: 'March 2026', period: '01 Mar – 31 Mar', amount: 21200, status: 'available', type: 'earnings_summary', downloadUrl: null },
      { month: 'February 2026', period: '01 Feb – 28 Feb', amount: 16800, status: 'available', type: 'earnings_summary', downloadUrl: null },
      { month: 'January 2026', period: '01 Jan – 31 Jan', amount: 19500, status: 'available', type: 'earnings_summary', downloadUrl: null },
    ];
  },
};
