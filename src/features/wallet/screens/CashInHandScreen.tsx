import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useLocalSearchParams, useFocusEffect } from "expo-router";
import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  BackHandler,
  Alert as RNAlert,
  ActivityIndicator
} from "react-native";
import * as Linking from 'expo-linking';
import { Image } from 'expo-image';
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useThemeColor } from "@/shared/hooks/use-theme-color";
import { useSettings } from "@/core/providers/SettingsContext";
import { useTranslation } from "react-i18next";
import { useWalletBalance, useCashInHand } from "@/features/wallet/hooks/useWallet";
import { useAuthStore } from "@/features/auth/state/authStore";
import { SHADOWS } from "@/shared/theme";
import QRModal from "../components/QRModal";
import { useTourStore } from "@/shared/store/tourStore";
import { useSpotlightTour } from "@/shared/hooks/useSpotlightTour";

const { width } = Dimensions.get("window");
const PRIMARY_BLUE = "#1800ad";

type UPIApp = {
  id: string;
  name: string;
  scheme: string;
  logo: string;
  isInstalled: boolean;
};

export default function CashInHandScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { t } = useTranslation();
  const { user } = useAuthStore();
  const riderId = user?.id || 'RIDER';
  // Server-driven cash-in-hand + balance.  The legacy `useUser().walletBalance`
  // used a single hardcoded ₹4,250.34 default; we now consume the spec's
  // four-field shape via `useWalletBalance` and the COD list via `useCashInHand`.
  const { balance: walletBalanceDto, refresh: refreshBalance } = useWalletBalance();
  const { data: cashInHandData, reconcile: reconcileCash, refresh: refreshCash } = useCashInHand();
  const walletBalance = walletBalanceDto?.cashInHand ?? cashInHandData?.cashInHand ?? 0;
  const pendingCodOrders = cashInHandData?.pendingCodOrders ?? [];
  const [reconciling, setReconciling] = useState(false);
  const [isInitiating, setIsInitiating] = useState(false);
  const [amount, setAmount] = useState("");
  const [qrModal, setQrModal] = useState<{ visible: boolean; mode: 'scan' | 'receive' }>({ visible: false, mode: 'scan' });
  const scrollRef = useRef<ScrollView>(null);
  const scrollY = useRef(0);
  
  // Precision Refs
  const balanceRef = useRef<View>(null);
  const settleRef = useRef<View>(null);
  const appsRef = useRef<View>(null);

  const refs = {
    balance: balanceRef,
    settle: settleRef,
    apps: appsRef
  };

  const keys = ['balance', 'settle', 'apps'];

  const { measureAndStart } = useTourStore();

  const { onScrollBeginDrag, onMomentumScrollEnd, onLayoutTarget } = useSpotlightTour({ refs, scrollRef, keys });

  const [tourVisible, setTourVisible] = useState(params.showTour === 'true');

  useEffect(() => {
    if (!tourVisible) return;
    setTourVisible(false);
    measureAndStart([
      { id: 'balance', title: "Cash Balance", desc: "This shows the total cash you've collected from customers that needs to be settled.", icon: "cash-outline", iconType: "Ionicons", targetRef: refs.balance },
      { id: 'settle', title: "Settle Now", desc: "Use this button to quickly settle your outstanding cash balance via UPI or card.", icon: "card-outline", iconType: "Ionicons", targetRef: refs.settle },
      { id: 'apps', title: "Settlement Apps", desc: "Choose your preferred payment app to complete the transaction securely.", icon: "apps-outline", iconType: "Ionicons", targetRef: refs.apps },
    ]);
  }, [tourVisible]);

  const [availableApps, setAvailableApps] = useState<UPIApp[]>([
    {
      id: "gpay",
      name: "GPay",
      scheme: "tez://paisa/pay", 
      logo: "https://uxwing.com/wp-content/themes/uxwing/download/brands-and-social-media/google-pay-icon.png",
      isInstalled: false,
    },
    {
      id: "phonepe",
      name: "PhonePe",
      scheme: "phonepe://pay",
      logo: "https://uxwing.com/wp-content/themes/uxwing/download/brands-and-social-media/phonepe-icon.png",
      isInstalled: false,
    },
    {
      id: "paytm",
      name: "Paytm",
      scheme: "paytmmp://pay",
      logo: "https://uxwing.com/wp-content/themes/uxwing/download/brands-and-social-media/paytm-icon.png",
      isInstalled: false,
    },
    {
      id: "bhim",
      name: "BHIM",
      scheme: "upi://pay",
      logo: "https://uxwing.com/wp-content/themes/uxwing/download/brands-and-social-media/bhim-upi-icon.png",
      isInstalled: false,
    },
  ]);

  // Theme support
  const bgColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'subtext');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const cardAltColor = useThemeColor({}, 'cardSecondary');
  const { darkMode } = useSettings();
  const isDark = darkMode;

  useEffect(() => {
    const checkApps = async () => {
      const updatedApps = await Promise.all(
        availableApps.map(async (app) => {
          try {
            // For checking installation, use the base scheme (part before :)
            const baseScheme = app.scheme.split(':')[0] + '://';
            
            if (app.id === 'gpay') {
              const tez = await Linking.canOpenURL("tez://paisa");
              const gpay = await Linking.canOpenURL("googlepay://");
              return { ...app, isInstalled: tez || gpay };
            }
            
            const supported = await Linking.canOpenURL(baseScheme);
            return { ...app, isInstalled: supported };
          } catch (e) {
            return { ...app, isInstalled: true }; 
          }
        }),
      );
      setAvailableApps(updatedApps);
    };
    checkApps();
  }, []);

  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        router.back();
        return true;
      };
      const backHandler = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => backHandler.remove();
    }, [router])
  );

  // Listen for deep links (payment callbacks)
  const url = Linking.useURL();
  useEffect(() => {
    if (url) {
      const { hostname, path, queryParams } = Linking.parse(url);
      if (path === 'payment-callback' || hostname === 'payment-callback') {
        const orderId = queryParams?.order_id as string;
        if (orderId) {
          void verifyPayment(orderId);
        }
      }
    }
  }, [url]);

  // Resolve a Cashfree payment when the deep-link returns mid-session
  // (independent of `openAuthSessionAsync` resolving). Polls because the
  // Cashfree → backend webhook is async.
  const verifyPayment = async (orderId: string) => {
    try {
      const { paymentService } = await import("@/services/api/features/payment");
      const status = await paymentService.resolveStatus(orderId);

      if (status.status === 'SUCCESS') {
        RNAlert.alert('Settlement Successful', 'Your cash-in-hand has been successfully reconciled.');
        await refreshBalance();
      } else if (status.status === 'FAILED') {
        RNAlert.alert('Settlement Failed', 'The payment was not successful. Please try again.');
      } else if (status.status === 'CANCELLED') {
        RNAlert.alert('Settlement Cancelled', 'The payment was cancelled.');
      } else {
        RNAlert.alert(
          'Settlement Pending',
          'The payment is still being processed. We will update your balance once Cashfree confirms it.',
        );
      }
    } catch (e) {
      if (__DEV__) console.warn('Payment verification failed:', e);
    }
  };

  const handleWithdraw = async (app: UPIApp) => {
    const numAmt = parseFloat(amount);
    if (!amount || isNaN(numAmt) || numAmt <= 0) {
      RNAlert.alert('Invalid Amount', 'Please enter a valid amount to withdraw.');
      return;
    }
    if (numAmt > walletBalance) {
      RNAlert.alert('Insufficient Balance', 'You do not have enough funds for this withdrawal.');
      return;
    }

    try {
      setIsInitiating(true);
      const { paymentService } = await import("@/services/api/features/payment");

      // Pass app.id so Cashfree SDK opens the correct UPI app directly
      // e.g. app.id = 'gpay' → opens Google Pay
      //      app.id = 'phonepe' → opens PhonePe
      const result = await paymentService.startCashfreePayment(numAmt, 'upi', app.id);

      if (result.status === 'SUCCESS') {
        await refreshBalance();
        handlePaymentSuccess(numAmt);
      } else if (result.status === 'FAILED') {
        RNAlert.alert('Settlement Failed', 'Payment was not successful. Please try again.');
      } else if (result.cancelled) {
        // User pressed back in the UPI app — silent, no alert needed.
      } else {
        RNAlert.alert(
          'Settlement Pending',
          'Cashfree is still processing this payment. Your wallet will update automatically once confirmed.',
        );
      }
    } catch (e) {
      const msg = (e as any)?.message || 'Unknown error';
      const raw = (e as any)?.responseData;
      console.error('[payment] error:', msg, '| raw server body:', JSON.stringify(raw));
      RNAlert.alert('Payment Error', msg + (raw ? `\n\nServer: ${JSON.stringify(raw)}` : ''));
    } finally {
      setIsInitiating(false);
    }
  };

  const handlePaymentSuccess = (amt: number) => {
    void refreshBalance();
    void refreshCash();
    if (amt > 0) {
      RNAlert.alert('Wallet Updated', `₹${amt} has been successfully transacted to your wallet.`);
    }
  };

  const handleQrSuccess = (amt: number) => {
    handlePaymentSuccess(amt);
  };

  /**
   * Hub-deposit reconciliation — when the rider drops cash physically at a
   * hub (or admin manually credits), we POST /wallet/cash-in-hand/reconcile
   * to clear the COD ledger.
   */
  const handleMarkDeposited = async () => {
    const numAmt = parseFloat(amount) || walletBalance;
    if (!numAmt || numAmt <= 0) {
      RNAlert.alert('Invalid Amount', 'Please enter the amount you deposited.');
      return;
    }
    if (numAmt > walletBalance) {
      RNAlert.alert('Amount Too High', 'The deposit cannot exceed your current cash-in-hand balance.');
      return;
    }
    try {
      setReconciling(true);
      await reconcileCash({ amount: numAmt, method: 'hub_deposit' });
      await refreshBalance();
      RNAlert.alert('Reconciled', `₹${numAmt} has been recorded as deposited at the hub.`);
      setAmount('');
    } catch (e) {
      const msg = (e as { message?: string } | undefined)?.message ?? 'Reconciliation failed';
      RNAlert.alert('Error', msg);
    } finally {
      setReconciling(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: bgColor }]}>
      <StatusBar style="light" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView 
          ref={scrollRef}
          contentContainerStyle={styles.scrollContent} 
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={(e) => {
            const y = e.nativeEvent.contentOffset.y;
            scrollY.current = y;
          }}
          onScrollBeginDrag={onScrollBeginDrag}
          onMomentumScrollEnd={onMomentumScrollEnd}
        >
          {/* 🔴 HEADER */}
          <View style={styles.headerHero}>
            <LinearGradient colors={["#1800ad", "#2563EB"]} style={styles.headerGradient} />
            <SafeAreaView edges={["top"]} style={styles.headerContent}>
              <View style={styles.navRow}>
                <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                  <Ionicons name="arrow-back" size={24} color="#FFF" />
                </TouchableOpacity>
                <Text style={styles.headerTitleText}>{t('withdraw.title')}</Text>
                <View style={{ width: 44 }} />
              </View>

              <View 
                ref={balanceRef}
                onLayout={onLayoutTarget('balance')}
                style={styles.heroMain}
              >
                <Text style={styles.heroTag}>{t('withdraw.tag', 'COD SETTLEMENTS & PAYOUTS')}</Text>
                <Text style={styles.balanceValue}>₹{walletBalance.toLocaleString()}</Text>
                <Text style={styles.balanceLabel}>{t('withdraw.total_available')}</Text>
              </View>

              <View 
                ref={settleRef}
                onLayout={onLayoutTarget('settle')}
                style={styles.actionRow}
              >
                <TouchableOpacity 
                  style={styles.actionBtn} 
                  onPress={() => setQrModal({ visible: true, mode: 'receive' })}
                >
                  <View style={styles.actionIconBox}>
                    <MaterialCommunityIcons name="qrcode-edit" size={24} color="#FFF" />
                  </View>
                  <Text style={styles.actionText}>{t('withdraw.my_qr', 'MY QR')}</Text>
                </TouchableOpacity>
                
                <View style={styles.actionDivider} />
                
                <TouchableOpacity 
                  style={styles.actionBtn} 
                  onPress={() => setQrModal({ visible: true, mode: 'scan' })}
                >
                  <View style={styles.actionIconBox}>
                    <MaterialCommunityIcons name="qrcode-scan" size={24} color="#FFF" />
                  </View>
                  <Text style={styles.actionText}>{t('withdraw.scan_qr', 'SCAN QR')}</Text>
                </TouchableOpacity>
              </View>
            </SafeAreaView>
          </View>

          <View style={[styles.formCard, { backgroundColor: cardColor, borderColor: borderColor }]}>
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: subtextColor }]}>{t('withdraw.settlement_amount')}</Text>
              <View style={[styles.inputWrapper, { borderBottomColor: borderColor }]}>
                <Text style={[styles.currencyPrefix, { color: textColor }]}>₹</Text>
                <TextInput
                  style={[styles.amountInput, { color: textColor }]}
                  placeholder="0.00"
                  placeholderTextColor={subtextColor}
                  keyboardType="decimal-pad"
                  value={amount}
                  onChangeText={setAmount}
                />
              </View>
              <View style={styles.quickAmtRow}>
                {[1000, 2000, 5000].map((amt) => (
                  <TouchableOpacity
                    key={amt}
                    style={[styles.amtChip, { backgroundColor: cardAltColor, borderColor: borderColor }]}
                    onPress={() => setAmount(amt.toString())}
                  >
                    <Text style={[styles.amtChipText, { color: subtextColor }]}>+₹{amt}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View 
              ref={appsRef}
              onLayout={onLayoutTarget('apps')}
              style={styles.section}
            >
              <Text style={[styles.sectionLabel, { color: subtextColor }]}>{t('withdraw.choose_app')}</Text>
              <View style={styles.appsGrid}>
                {availableApps.map((app) => (
                  <TouchableOpacity
                    key={app.id}
                    style={[styles.appCircleItem, isInitiating && { opacity: 0.5 }]}
                    onPress={() => handleWithdraw(app)}
                    disabled={isInitiating}
                  >
                    <View style={[styles.appLogoWrapper, { backgroundColor: '#FFF', borderColor: borderColor }]}>
                      <Image 
                        source={{ uri: app.logo }} 
                        style={styles.appLogo} 
                        contentFit="contain"
                        transition={200}
                      />
                    </View>
                    <Text style={[styles.appName, { color: textColor }]}>{app.name}</Text>
                  </TouchableOpacity>
                ))}
                {isInitiating && (
                  <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,255,255,0.5)', justifyContent: 'center', alignItems: 'center', borderRadius: 20 }]}>
                    <ActivityIndicator size="large" color={PRIMARY_BLUE} />
                  </View>
                )}
              </View>
            </View>

            <View style={[styles.securityBox, { backgroundColor: isDark ? '#064e3b' : '#F0FDF4' }]}>
              <Ionicons name="shield-checkmark" size={20} color="#16A34A" />
              <Text style={[styles.securityText, { color: isDark ? '#4ade80' : '#166534' }]}>
                {t('withdraw.verified_settlement')}
              </Text>
            </View>

            <TouchableOpacity
              style={[
                styles.reconcileBtn,
                { borderColor, opacity: reconciling || walletBalance <= 0 ? 0.5 : 1 },
              ]}
              disabled={reconciling || walletBalance <= 0}
              onPress={handleMarkDeposited}
            >
              {reconciling ? (
                <ActivityIndicator size="small" color={PRIMARY_BLUE} />
              ) : (
                <>
                  <Ionicons name="cash-outline" size={18} color={PRIMARY_BLUE} />
                  <Text style={[styles.reconcileBtnText, { color: PRIMARY_BLUE }]}>
                    {t('cash_in_hand.mark_deposited', 'Mark as Deposited at Hub')}
                  </Text>
                </>
              )}
            </TouchableOpacity>

            {pendingCodOrders.length > 0 && (
              <View style={[styles.pendingCodSection, { borderColor }]}>
                <Text style={[styles.pendingCodHeader, { color: subtextColor }]}>
                  {t('cash_in_hand.pending_cod', 'Pending COD Orders')}
                </Text>
                {pendingCodOrders.map((p) => (
                  <View
                    key={p.orderId}
                    style={[styles.pendingCodRow, { backgroundColor: cardAltColor, borderColor }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.pendingCodOrderId, { color: textColor }]}>
                        #{p.orderId.slice(-6)}
                      </Text>
                      <Text style={[styles.pendingCodMeta, { color: subtextColor }]}>
                        {new Date(p.collectedAt).toLocaleString()}
                      </Text>
                    </View>
                    <Text style={[styles.pendingCodAmount, { color: textColor }]}>
                      ₹{p.amount.toLocaleString()}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <QRModal 
        visible={qrModal.visible} 
        initialMode={qrModal.mode} 
        onClose={() => setQrModal({ ...qrModal, visible: false })}
        onSuccess={handleQrSuccess}
        riderId={riderId}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  headerHero: {
    backgroundColor: PRIMARY_BLUE,
    borderBottomLeftRadius: 50,
    borderBottomRightRadius: 50,
    overflow: "hidden",
    paddingBottom: 40,
  },
  headerGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  headerContent: {
    paddingHorizontal: 25,
  },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 15,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.15)",
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitleText: {
    fontSize: 18,
    fontWeight: "900",
    color: "#FFF",
  },
  heroMain: {
    marginTop: 25,
    alignItems: "center",
  },
  heroTag: {
    fontSize: 11,
    fontWeight: "900",
    color: "rgba(255,255,255,0.6)",
    letterSpacing: 2,
    marginBottom: 8,
  },
  balanceValue: {
    fontSize: 48,
    fontWeight: "900",
    color: "#FFF",
    letterSpacing: -1,
  },
  balanceLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "rgba(255,255,255,0.8)",
    marginTop: 4,
  },
  actionRow: {
    flexDirection: "row",
    backgroundColor: "rgba(0,0,0,0.2)",
    borderRadius: 25,
    marginTop: 30,
    padding: 5,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    gap: 8,
  },
  actionIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  actionText: {
    fontSize: 12,
    fontWeight: "900",
    color: "#FFF",
    letterSpacing: 1,
  },
  actionDivider: {
    width: 1,
    backgroundColor: "rgba(255,255,255,0.1)",
    marginVertical: 10,
  },
  formCard: {
    marginTop: -30,
    marginHorizontal: 25,
    borderRadius: 35,
    padding: 25,
    ...SHADOWS.medium,
    borderWidth: 1,
  },
  section: {
    marginBottom: 30,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: 15,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 2,
    paddingBottom: 10,
  },
  currencyPrefix: {
    fontSize: 32,
    fontWeight: "800",
    marginRight: 8,
  },
  amountInput: {
    fontSize: 40,
    fontWeight: "900",
    flex: 1,
  },
  quickAmtRow: {
    flexDirection: "row",
    marginTop: 15,
    gap: 10,
  },
  amtChip: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  amtChipText: {
    fontSize: 13,
    fontWeight: "700",
  },
  appsGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 15,
  },
  appCircleItem: {
    alignItems: "center",
    width: (width - 150) / 4,
  },
  appLogoWrapper: {
    width: 54,
    height: 54,
    borderRadius: 18,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
    ...SHADOWS.soft,
  },
  appLogo: {
    width: 32,
    height: 32,
  },
  appName: {
    fontSize: 11,
    fontWeight: "700",
  },
  securityBox: {
    flexDirection: "row",
    alignItems: "center",
    padding: 15,
    borderRadius: 20,
    gap: 12,
    marginBottom: 20,
  },
  securityText: {
    fontSize: 12,
    fontWeight: "600",
    flex: 1,
  },
  reconcileBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 20,
    borderWidth: 1.5,
    borderStyle: "dashed",
    gap: 10,
    marginBottom: 25,
  },
  reconcileBtnText: {
    fontSize: 14,
    fontWeight: "800",
  },
  pendingCodSection: {
    borderTopWidth: 1,
    paddingTop: 20,
  },
  pendingCodHeader: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1,
    marginBottom: 15,
  },
  pendingCodRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 15,
    borderRadius: 20,
    marginBottom: 10,
    borderWidth: 1,
  },
  pendingCodOrderId: {
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 4,
  },
  pendingCodMeta: {
    fontSize: 11,
    fontWeight: "600",
  },
  pendingCodAmount: {
    fontSize: 16,
    fontWeight: "900",
  },
});