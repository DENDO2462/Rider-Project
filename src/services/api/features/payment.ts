/**
 * Cashfree payment service (Rider app).
 *
 * Flow:
 *   1. POST /api/driver/wallet/cash-in-hand/initiate-payment → backend
 *      returns { orderId, paymentSessionId, paymentUrl }.
 *   2. Open the Cashfree hosted checkout via `WebBrowser.openAuthSessionAsync`.
 *      Cashfree redirects back to `cravix-rider://payment-callback?order_id=…`.
 *   3. Poll `/cash-in-hand/status/:orderId` until SUCCESS / FAILED / CANCELLED
 *      (or `MAX_POLL_MS` elapses) so we don't show "pending" forever.
 */
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import apiClient from '../client';
import { walletService } from './wallet';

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

const POLL_MS = 1_500;
const MAX_POLL_MS = 25_000;
const REDIRECT_SCHEME = 'cravix-rider://payment-callback';

const decorateReturnUrl = (url: string, orderId: string): string => {
  const sep = url.includes('?') ? '&' : '?';
  const returnUrl = `${REDIRECT_SCHEME}?order_id=${encodeURIComponent(orderId)}`;
  return `${url}${sep}return_url=${encodeURIComponent(returnUrl)}`;
};

const pollUntilFinal = async (orderId: string): Promise<PaymentStatus> => {
  const started = Date.now();
  let last: PaymentStatus | null = null;
  while (Date.now() - started < MAX_POLL_MS) {
    try {
      const s = await paymentService.checkPaymentStatus(orderId);
      last = s;
      if (s.status === 'SUCCESS' || s.status === 'FAILED' || s.status === 'CANCELLED') {
        return s;
      }
    } catch (e) {
      if (__DEV__) console.warn('[payment] poll failed', (e as Error).message);
    }
    await new Promise<void>((r) => setTimeout(r, POLL_MS));
  }
  return last ?? { orderId, status: 'PENDING', transactionId: '' };
};

export const paymentService = {
  async startCashfreePayment(
    amount: number,
    method: PaymentMethod = 'upi',
  ): Promise<StartPaymentResult> {
    const session = await walletService.initiateCashInHandPayment({ amount, method });

    const checkoutUrl = decorateReturnUrl(session.paymentUrl, session.orderId);
    const result = await WebBrowser.openAuthSessionAsync(checkoutUrl, REDIRECT_SCHEME);

    if (result.type === 'cancel' || result.type === 'dismiss') {
      const final = await pollUntilFinal(session.orderId);
      return {
        orderId: session.orderId,
        status: final.status,
        transactionId: final.transactionId,
        cancelled: final.status !== 'SUCCESS',
      };
    }

    let parsedOrderId = session.orderId;
    if ('url' in result && typeof result.url === 'string') {
      try {
        const { queryParams } = Linking.parse(result.url);
        parsedOrderId = (queryParams?.order_id as string | undefined) || session.orderId;
      } catch { /* keep default */ }
    }

    const final = await pollUntilFinal(parsedOrderId);
    return {
      orderId: parsedOrderId,
      status: final.status,
      transactionId: final.transactionId,
      cancelled: false,
    };
  },

  async checkPaymentStatus(orderId: string): Promise<PaymentStatus> {
    const { data } = await apiClient.get<{ success: true; data: PaymentStatus }>(
      `/api/driver/wallet/cash-in-hand/status/${encodeURIComponent(orderId)}`,
    );
    return data.data;
  },

  async resolveStatus(orderId: string): Promise<PaymentStatus> {
    return pollUntilFinal(orderId);
  },
};
