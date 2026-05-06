/**
 * Settle-balance modal — shown when the rider's wallet has gone negative
 * (COD shortfall, deduction, or service charge > earnings) and they need
 * to top up via Razorpay before being eligible for new orders.
 *
 * UX is pinned to the same visual language as the rest of the wallet
 * surfaces (LinearGradient brand header, white card body) so it feels at
 * home without introducing any new style tokens.
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';

import { usePayment } from '@/features/wallet/hooks/usePayment';
import { useWalletBalance } from '@/features/wallet/hooks/useWallet';

interface SettleBalanceModalProps {
  visible: boolean;
  onClose: () => void;
  /** Optional — if omitted the modal pulls the live wallet balance and uses
   *  the absolute deficit (i.e. any negative `availableForWithdrawal`). */
  amount?: number;
  /** Why the rider is being asked to pay — flows into Razorpay metadata. */
  purpose?: 'wallet_topup' | 'cod_settlement';
  onPaid?: () => void;
}

const PRIMARY_BLUE = '#1800ad';

export const SettleBalanceModal: React.FC<SettleBalanceModalProps> = ({
  visible,
  onClose,
  amount,
  purpose = 'cod_settlement',
  onPaid,
}) => {
  const { t } = useTranslation();
  const { pay, paying } = usePayment();
  const { balance, refresh } = useWalletBalance();
  const [outcome, setOutcome] = useState<'idle' | 'success' | 'failed'>('idle');

  // Default settle amount = absolute negative balance, rounded up to whole rupee.
  const settleAmount = useMemo(() => {
    if (typeof amount === 'number' && amount > 0) return Math.ceil(amount);
    const negative = balance?.availableForWithdrawal ?? 0;
    return negative < 0 ? Math.ceil(Math.abs(negative)) : 0;
  }, [amount, balance]);

  useEffect(() => {
    if (visible) setOutcome('idle');
  }, [visible]);

  const handlePay = async () => {
    if (settleAmount <= 0) {
      Alert.alert(t('common.success', 'Success'), t('wallet.no_settlement_needed', 'Your wallet is already in good standing.'));
      onClose();
      return;
    }
    const r = await pay({ amount: settleAmount, purpose });
    if (r.status === 'paid') {
      setOutcome('success');
      await refresh();
      onPaid?.();
    } else if (r.status === 'cancelled') {
      // No-op — user backed out; modal stays open so they can retry.
      setOutcome('idle');
    } else {
      setOutcome('failed');
      Alert.alert(t('common.error', 'Error'), r.error ?? t('wallet.payment_failed', 'Payment failed. Please try again.'));
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={paying ? undefined : onClose}>
        <Pressable style={styles.card} onPress={() => { /* swallow */ }}>
          <LinearGradient colors={[PRIMARY_BLUE, '#2563EB']} style={styles.header}>
            <View style={styles.iconCircle}>
              <MaterialCommunityIcons name="wallet-outline" size={26} color="#FFF" />
            </View>
            <Text style={styles.title}>{t('wallet.settle_title', 'Settle Wallet')}</Text>
            <Text style={styles.subtitle}>
              {outcome === 'success'
                ? t('wallet.settle_success', 'Your wallet has been topped up. You can resume receiving orders.')
                : t('wallet.settle_blurb', 'Your wallet is in deficit. Pay via Razorpay to resume receiving orders.')}
            </Text>
          </LinearGradient>

          <View style={styles.body}>
            <View style={styles.amountBox}>
              <Text style={styles.amountLabel}>{t('wallet.amount_due', 'AMOUNT DUE')}</Text>
              <Text style={styles.amountValue}>₹{settleAmount.toLocaleString('en-IN')}</Text>
            </View>

            <View style={styles.metaRow}>
              <Ionicons name="shield-checkmark" size={16} color="#10B981" />
              <Text style={styles.metaText}>{t('wallet.razorpay_secure', 'Secure payment via Razorpay (PCI-DSS).')}</Text>
            </View>
            <View style={styles.metaRow}>
              <Ionicons name="card-outline" size={16} color={PRIMARY_BLUE} />
              <Text style={styles.metaText}>{t('wallet.razorpay_methods', 'UPI, cards, net-banking, and wallets supported.')}</Text>
            </View>

            {outcome === 'success' ? (
              <TouchableOpacity style={styles.primaryBtn} onPress={onClose}>
                <Text style={styles.primaryBtnText}>{t('common.done', 'Done')}</Text>
              </TouchableOpacity>
            ) : (
              <>
                <TouchableOpacity
                  style={[styles.primaryBtn, paying && { opacity: 0.7 }]}
                  onPress={handlePay}
                  disabled={paying}
                  activeOpacity={0.85}
                >
                  {paying ? (
                    <ActivityIndicator color="#FFF" />
                  ) : (
                    <Text style={styles.primaryBtnText}>
                      {t('wallet.pay_now', 'Pay ₹{{amount}} via Razorpay', { amount: settleAmount.toLocaleString('en-IN') })}
                    </Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity style={styles.secondaryBtn} onPress={onClose} disabled={paying}>
                  <Text style={styles.secondaryBtnText}>{t('common.later', 'Later')}</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#FFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.18,
    shadowRadius: 30,
    elevation: 14,
  },
  header: { padding: 22, paddingTop: 26, alignItems: 'center' },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: { color: '#FFF', fontSize: 20, fontWeight: '900', letterSpacing: 0.3 },
  subtitle: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  body: { padding: 22, gap: 16 },
  amountBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
  },
  amountLabel: { fontSize: 10, fontWeight: '900', color: '#64748B', letterSpacing: 1.5 },
  amountValue: { fontSize: 32, fontWeight: '900', color: '#0F172A', marginTop: 6 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  metaText: { fontSize: 12, fontWeight: '600', color: '#475569', flex: 1 },
  primaryBtn: {
    height: 52,
    borderRadius: 16,
    backgroundColor: PRIMARY_BLUE,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnText: { color: '#FFF', fontSize: 14, fontWeight: '900', letterSpacing: 0.5 },
  secondaryBtn: { height: 44, justifyContent: 'center', alignItems: 'center' },
  secondaryBtnText: { color: '#64748B', fontSize: 13, fontWeight: '700' },
});
