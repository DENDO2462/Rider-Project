/**
 * Cashfree payment service (Rider app) — Expo Go compatible.
 *
 * Flow:
 *   1. POST /api/driver/wallet/cash-in-hand/initiate-payment → backend
 *      creates a Cashfree production order and returns
 *      { orderId, paymentSessionId, paymentUrl }.
 *
 *   2. expo-web-browser opens Cashfree's hosted checkout page inside a
 *      Chrome Custom Tab (Android) or SFSafariViewController (iOS).
 *      Chrome Custom Tabs handle UPI Intent natively — tapping GPay /
 *      PhonePe / Paytm on the Cashfree page opens those apps directly,
 *      exactly like the native Cashfree SDK would.
 *
 *   3. After payment the Cashfree page redirects to
 *      dendo-rider://payment-callback?order_id=CASH-xxx
 *      WebBrowser.openAuthSessionAsync intercepts this deep-link redirect
 *      and returns control to the app.
 *
 *   4. We poll /cash-in-hand/status/:orderId until SUCCESS / FAILED /
 *      CANCELLED (or MAX_POLL_MS elapses) to confirm the final status.
 *
 * Works in Expo Go — no native build required.
 * expo-web-browser is part of the Expo SDK and ships inside Expo Go.
 */
import * as WebBrowser from 'expo-web-browser';

import { ENV } from '@/core/config/env';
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

const POLL_MS     = 1_500;
const MAX_POLL_MS = 25_000;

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
  /**
   * Open Cashfree hosted checkout in a Chrome Custom Tab.
   *
   * The hosted checkout page shows all available UPI apps (GPay, PhonePe,
   * Paytm, BHIM, etc.).  On Android, Chrome Custom Tabs handle UPI Intents
   * natively — tapping an app button launches that app directly.
   *
   * @param amount   - Amount in rupees (e.g. 250.00)
   * @param method   - Payment method (passed to backend for logging/routing)
   * @param upiAppId - Hint only — the hosted checkout page lets the user
   *                   pick the UPI app themselves.
   */
  async startCashfreePayment(
    amount: number,
    method: PaymentMethod = 'upi',
    upiAppId?: string,
  ): Promise<StartPaymentResult> {

    // ── Step 1: ask backend to create a Cashfree order ──────────────────────
    const session = await walletService.initiateCashInHandPayment({
      amount,
      method,
      upiApp: upiAppId,
    });

    if (__DEV__) {
      console.log('[payment] session created', {
        orderId: session.orderId,
        paymentUrl: session.paymentUrl,
      });
    }

    // ── Step 2: open Cashfree hosted checkout ────────────────────────────────
    // openAuthSessionAsync watches for a redirect that starts with the
    // second argument ('dendo-rider://').  When Cashfree redirects to
    //   dendo-rider://payment-callback?order_id=CASH-xxx&order_status=PAID
    // the Custom Tab closes and result.type === 'success' with result.url.
    const result = await WebBrowser.openAuthSessionAsync(
      session.paymentUrl,
      'dendo-rider://',
    );

    if (__DEV__) console.log('[payment] browser result', result);

    // ── Step 3: handle the browser result ───────────────────────────────────
    if (result.type === 'cancel' || result.type === 'dismiss') {
      // User pressed the back button / closed the Custom Tab
      return {
        orderId   : session.orderId,
        status    : 'CANCELLED',
        cancelled : true,
      };
    }

    // result.type === 'success' — Cashfree redirected to dendo-rider://
    let orderId = session.orderId;
    if (result.type === 'success' && result.url) {
      try {
        // Extract order_id from redirect URL:
        // dendo-rider://payment-callback?order_id=CASH-42-1716600000000
        const parsed   = new URL(result.url);
        const fromUrl  = parsed.searchParams.get('order_id');
        if (fromUrl) orderId = fromUrl;
      } catch (_) {
        // URL parsing failed — fall back to session.orderId
      }
    }

    // ── Step 4: poll backend for confirmed final status ──────────────────────
    const final = await pollUntilFinal(orderId);

    return {
      orderId,
      status       : final.status,
      transactionId: final.transactionId,
      cancelled    : false,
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
