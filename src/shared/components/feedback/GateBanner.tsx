/**
 * GateBanner — informational strip rendered at the top of HomeScreen and
 * OrdersScreen when the rider is gated from receiving orders.
 *
 * Two reasons trigger this banner today:
 *   1. KYC pending admin verification — `kycStatus !== 'verified'`
 *   2. Wallet in deficit — `availableForWithdrawal < 0`
 *
 * The component is purely presentational; the gating decision is taken in
 * `useDutyGate`.  Tapping the banner triggers the supplied `onAction`
 * callback (open settle modal, deep-link to KYC hub, etc.).
 */
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

export type GateReason = 'kyc_under_review' | 'kyc_rejected' | 'kyc_not_started' | 'wallet_negative';

interface GateBannerProps {
  reason: GateReason;
  amountDue?: number;
  onAction?: () => void;
  style?: any;
}

const COPY: Record<GateReason, { title: string; body: string; cta: string; tone: 'info' | 'warn' | 'error' }> = {
  kyc_under_review: {
    title: 'KYC under admin review',
    body: 'Your documents are being verified. You will start receiving orders once the admin approves.',
    cta: 'View KYC status',
    tone: 'info',
  },
  kyc_rejected: {
    title: 'KYC rejected',
    body: 'Some of your documents need attention. Please re-submit to continue.',
    cta: 'Re-submit KYC',
    tone: 'error',
  },
  kyc_not_started: {
    title: 'Complete your KYC',
    body: 'Submit your details and documents to start receiving orders.',
    cta: 'Start KYC',
    tone: 'warn',
  },
  wallet_negative: {
    title: 'Settle your wallet to resume orders',
    body: 'Your wallet is in deficit. Top up via Razorpay to start getting new orders.',
    cta: 'Pay now',
    tone: 'error',
  },
};

const TONES: Record<'info' | 'warn' | 'error', [string, string]> = {
  info: ['#1E40AF', '#2563EB'],
  warn: ['#B45309', '#F59E0B'],
  error: ['#991B1B', '#DC2626'],
};

const ICON: Record<GateReason, keyof typeof Ionicons.glyphMap> = {
  kyc_under_review: 'time',
  kyc_rejected: 'alert-circle',
  kyc_not_started: 'document-text',
  wallet_negative: 'wallet',
};

export const GateBanner: React.FC<GateBannerProps> = ({ reason, amountDue, onAction, style }) => {
  const copy = COPY[reason];
  const colors = TONES[copy.tone];
  const body = reason === 'wallet_negative' && typeof amountDue === 'number' && amountDue > 0
    ? `Pay ₹${Math.abs(amountDue).toLocaleString('en-IN')} to resume receiving orders.`
    : copy.body;

  const Wrapper: any = onAction ? TouchableOpacity : View;

  return (
    <Wrapper
      activeOpacity={0.9}
      onPress={onAction}
      style={[styles.container, style]}
    >
      <LinearGradient colors={colors} style={StyleSheet.absoluteFill} />
      <View style={styles.iconWrap}>
        <Ionicons name={ICON[reason]} size={20} color="#FFF" />
      </View>
      <View style={styles.textCol}>
        <Text style={styles.title}>{copy.title}</Text>
        <Text style={styles.body} numberOfLines={2}>{body}</Text>
      </View>
      {onAction ? (
        <View style={styles.ctaWrap}>
          <Text style={styles.ctaText}>{copy.cta}</Text>
          <Ionicons name="chevron-forward" size={14} color="#FFF" />
        </View>
      ) : null}
    </Wrapper>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    gap: 12,
    marginBottom: 14,
    overflow: 'hidden',
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  textCol: { flex: 1 },
  title: { color: '#FFF', fontSize: 13, fontWeight: '900' },
  body: { color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: '600', marginTop: 2, lineHeight: 16 },
  ctaWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 10,
  },
  ctaText: { color: '#FFF', fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
});
