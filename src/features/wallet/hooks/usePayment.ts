/**
 * Cashfree payment hook.
 *
 * Replaces the legacy Razorpay hook. Opens the hosted Cashfree checkout
 * in `expo-web-browser`, listens for the redirect, and polls the backend 
 * for the final status.
 */
import { useCallback, useState } from 'react';
import { paymentService, type StartPaymentResult, type PaymentMethod } from '@/services/api/features/payment';

interface PayArgs {
  amount: number;
  method?: PaymentMethod;
}

export function usePayment() {
  const [paying, setPaying] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const pay = useCallback(async ({ amount, method = 'upi' }: PayArgs): Promise<StartPaymentResult> => {
    if (paying) {
      return { 
        orderId: '', 
        status: 'PENDING', 
        cancelled: false 
      };
    }
    
    if (!Number.isFinite(amount) || amount <= 0) {
      const msg = 'Invalid amount';
      setError(msg);
      return { orderId: '', status: 'FAILED', cancelled: false };
    }

    setPaying(true);
    setError(null);

    try {
      // 1) Server creates the Cashfree order and openAuthSessionAsync handles the checkout.
      // 2) Hook polls the backend until SUCCESS / FAILED / CANCELLED.
      const result = await paymentService.startCashfreePayment(amount, method);
      
      if (result.status === 'FAILED') {
        setError('Payment verification failed');
      }
      
      return result;
    } catch (e: unknown) {
      const msg = (e as { message?: string } | undefined)?.message ?? 'Payment failed';
      setError(msg);
      return { orderId: '', status: 'FAILED', cancelled: false };
    } finally {
      setPaying(false);
    }
  }, [paying]);

  return { pay, paying, error };
}
