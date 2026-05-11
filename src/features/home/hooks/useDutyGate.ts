/**
 * Single source of truth for whether the rider is allowed to go on duty
 * and accept orders.
 *
 * Gating rules (in priority order):
 *   1. `kycStatus !== 'verified'`              → blocked, banner reason kyc_*
 *   2. `wallet.availableForWithdrawal < 0`     → blocked, banner reason wallet_negative
 *   3. otherwise                               → free to go online
 *
 * The hook re-evaluates on focus (via `useFocusEffect`) and whenever the
 * underlying API hooks refetch; it never blocks navigation by itself.
 */
import { useEffect, useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { riderService, type KycStatus } from '@/services/api/features/rider';
import { walletService, type WalletBalance } from '@/services/api/features/wallet';
import type { GateReason } from '@/shared/components/feedback/GateBanner';

interface DutyGate {
  loading: boolean;
  canGoOnline: boolean;
  kycStatus: KycStatus | null;
  walletBalance: WalletBalance | null;
  reason: GateReason | null;
  amountDue: number;
  refresh: () => Promise<void>;
}

export function useDutyGate(): DutyGate {
  const [kycStatus, setKycStatus] = useState<KycStatus | null>(null);
  const [walletBalance, setWalletBalance] = useState<WalletBalance | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      // Local override — Skip button on /kyc/pending sets this so the rider
      // can use the app without waiting for admin verification.
      const skipped = await AsyncStorage.getItem('@kyc_skipped').catch(() => null);
      if (skipped === 'true') {
        setKycStatus('verified');
        const balance = await walletService.getBalance().catch(() => null);
        if (balance) setWalletBalance(balance);
        return;
      }

      const [profile, balance] = await Promise.all([
        riderService.getProfile().catch(() => null),
        walletService.getBalance().catch(() => null),
      ]);
      if (profile) setKycStatus(profile.kycStatus);
      if (balance) setWalletBalance(balance);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  // Decide gating reason — return the highest-priority blocker.
  let reason: GateReason | null = null;
  let amountDue = 0;

  if (kycStatus === 'under_review') reason = 'kyc_under_review';
  else if (kycStatus === 'rejected') reason = 'kyc_rejected';
  else if (kycStatus === 'not_started' || kycStatus === 'in_progress' || kycStatus === 'disabled') {
    reason = 'kyc_not_started';
  }

  if (!reason && walletBalance && walletBalance.availableForWithdrawal < 0) {
    reason = 'wallet_negative';
    amountDue = Math.ceil(Math.abs(walletBalance.availableForWithdrawal));
  }

  const canGoOnline = reason === null;

  return { loading, canGoOnline, kycStatus, walletBalance, reason, amountDue, refresh };
}
