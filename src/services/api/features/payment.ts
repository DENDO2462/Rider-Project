/**
 * Payment service — DUMMY MODE.
 * Returns a SUCCESS result immediately without opening any browser or
 * hitting Cashfree. The wallet cash-in-hand balance is NOT mutated here —
 * in a real flow the backend webhook would do that; for the demo the
 * CashInHandScreen can call reconcileCashInHand() to simulate it.
 */

export type PaymentMethod = 'upi' | 'card' | 'app';
export type PaymentStatusValue = 'SUCCESS' | 'FAILED' | 'PENDING' | 'CANCELLED';

export interface PaymentSession {
  orderId: string;
  paymentSessionId: string;
  paymentUrl: string;
}

export interface PaymentStatus {
  orderId: string;
  status: PaymentStatusValue;
  transactionId: string;
}

export interface StartPaymentResult {
  orderId: string;
  status: PaymentStatusValue;
  transactionId?: string;
  cancelled: boolean;
}

const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export const paymentService = {
  async startCashfreePayment(
    _amount: number,
    _method: PaymentMethod = 'upi',
    _upiAppId?: string,
  ): Promise<StartPaymentResult> {
    await delay(1000);
    const orderId = `CASH-dummy-${Date.now()}`;
    return {
      orderId,
      status: 'SUCCESS',
      transactionId: `txn-dummy-${Date.now()}`,
      cancelled: false,
    };
  },

  async checkPaymentStatus(orderId: string): Promise<PaymentStatus> {
    return { orderId, status: 'SUCCESS', transactionId: `txn-dummy-${Date.now()}` };
  },

  async resolveStatus(orderId: string): Promise<PaymentStatus> {
    return { orderId, status: 'SUCCESS', transactionId: `txn-dummy-${Date.now()}` };
  },
};
