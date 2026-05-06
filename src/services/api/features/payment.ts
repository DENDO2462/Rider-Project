/**
 * Payment service.
 *
 * Driver-service does NOT expose Razorpay endpoints — those live in the
 * customer-app's user-service and are intentionally not wired into the
 * rider app. Rider payments are handled via direct bank withdrawal (UPI/
 * IMPS) through `walletService.withdraw`. This module preserves the
 * exported surface so existing UI code keeps compiling, but every method
 * returns a clear "not supported in this app" error so no traffic ever
 * reaches a non-existent endpoint.
 */

export interface RazorpayOrder {
  orderId: string;
  amount: number;
  currency: 'INR';
  keyId: string;
  checkoutUrl: string;
  prefill: {
    name?: string | null;
    email?: string | null;
    contact?: string | null;
  };
}

export interface RazorpayVerifyResult {
  paymentId: string;
  orderId: string;
  signatureValid: true;
  walletBalanceAfter: number;
}

const NOT_SUPPORTED =
  'In-app top-up is not available in the rider app. Use bank withdrawal instead.';

export const paymentService = {
  async createOrder(_args: { amount: number; purpose: 'wallet_topup' | 'cod_settlement' }): Promise<RazorpayOrder> {
    throw new Error(NOT_SUPPORTED);
  },

  async verify(_args: {
    razorpayPaymentId: string;
    razorpayOrderId: string;
    razorpaySignature: string;
  }): Promise<RazorpayVerifyResult> {
    throw new Error(NOT_SUPPORTED);
  },

  async cancel(_orderId: string): Promise<{ cancelled: true }> {
    return { cancelled: true };
  },
};
