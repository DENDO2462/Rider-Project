/**
 * Razorpay payment hook.
 *
 * Opens the hosted Razorpay checkout in `expo-web-browser`, listens for the
 * `cravix-rider://razorpay/callback?...` redirect, and forwards the signed
 * fields to the backend for verification.  Returns a single async `pay()`
 * function so screens can `await` the result and surface success / failure
 * via the existing Alert pattern.
 */
import { useCallback, useState } from 'react';
import { Linking } from 'react-native';
import * as WebBrowser from 'expo-web-browser';

import { paymentService, type RazorpayVerifyResult } from '@/services/api/features/payment';

type PayPurpose = 'wallet_topup' | 'cod_settlement';

interface PayArgs {
  amount: number; // rupees (positive)
  purpose: PayPurpose;
}

interface PayOutcome {
  status: 'paid' | 'cancelled' | 'failed';
  result?: RazorpayVerifyResult;
  error?: string;
}

/** Pull `razorpay_payment_id` etc. out of the redirect URL Razorpay sends back. */
function parseCallback(url: string): { paymentId: string; orderId: string; signature: string } | null {
  try {
    const u = new URL(url);
    const paymentId = u.searchParams.get('razorpay_payment_id');
    const orderId = u.searchParams.get('razorpay_order_id');
    const signature = u.searchParams.get('razorpay_signature');
    if (!paymentId || !orderId || !signature) return null;
    return { paymentId, orderId, signature };
  } catch {
    return null;
  }
}

export function usePayment() {
  const [paying, setPaying] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const pay = useCallback(async ({ amount, purpose }: PayArgs): Promise<PayOutcome> => {
    if (paying) return { status: 'failed', error: 'A payment is already in progress' };
    if (!Number.isFinite(amount) || amount <= 0) {
      return { status: 'failed', error: 'Invalid amount' };
    }

    setPaying(true);
    setError(null);

    try {
      // 1) Server creates the Razorpay order and gives us the hosted URL.
      const order = await paymentService.createOrder({ amount, purpose });

      // 2) Open hosted checkout.  We rely on Razorpay's redirect= param
      //    embedded server-side in `checkoutUrl` to bring the user back to
      //    `cravix-rider://razorpay/callback?...`.
      const result = await WebBrowser.openAuthSessionAsync(
        order.checkoutUrl,
        'cravix-rider://razorpay/callback',
      );

      if (result.type === 'cancel' || result.type === 'dismiss') {
        // Best-effort cancel server-side so the order doesn't linger.
        try { await paymentService.cancel(order.orderId); } catch { /* ignore */ }
        return { status: 'cancelled' };
      }
      if (result.type !== 'success' || !result.url) {
        return { status: 'failed', error: 'Payment did not complete' };
      }

      const cb = parseCallback(result.url);
      if (!cb) {
        // Sometimes Razorpay redirects to an error URL — treat as failure.
        return { status: 'failed', error: 'Missing Razorpay signature in callback' };
      }

      // 3) Verify signature server-side and credit the wallet.
      const verified = await paymentService.verify({
        razorpayPaymentId: cb.paymentId,
        razorpayOrderId: cb.orderId,
        razorpaySignature: cb.signature,
      });
      return { status: 'paid', result: verified };
    } catch (e: unknown) {
      const msg = (e as { message?: string } | undefined)?.message ?? 'Payment failed';
      setError(msg);
      return { status: 'failed', error: msg };
    } finally {
      setPaying(false);
    }
  }, [paying]);

  return { pay, paying, error };
}

/**
 * Foreground deep-link listener — useful if the rider closes the in-app
 * browser and the OS routes the redirect via the system browser instead.
 * Screens that mount this listener get the same signed payload they would
 * have received from the in-app `WebBrowser.openAuthSessionAsync`.
 */
export function attachRazorpayCallbackListener(handler: (cb: { paymentId: string; orderId: string; signature: string }) => void) {
  const sub = Linking.addEventListener('url', ({ url }) => {
    if (!url.startsWith('cravix-rider://razorpay/callback')) return;
    const parsed = parseCallback(url);
    if (parsed) handler(parsed);
  });
  return () => sub.remove();
}
