import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useThemeColor } from '@/shared/hooks/use-theme-color';
import { useSettings } from '@/core/providers/SettingsContext';
import Animated, { FadeInUp, ZoomIn } from 'react-native-reanimated';

const { width } = Dimensions.get('window');
const PRIMARY_BLUE = '#1800ad';
const SUCCESS_GREEN = '#10B981';

export default function DeliverySuccessScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { darkMode } = useSettings();
  const isDark = darkMode;

  // Theme support
  const bgColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'subtext');
  const cardColor = useThemeColor({}, 'card');

  const params = useLocalSearchParams<{ earnings?: string }>();
  const earnings = params.earnings || '0.00';

  return (
    <View style={[styles.container, { backgroundColor: bgColor }]}>
      <LinearGradient
        colors={[isDark ? '#064e3b' : '#ECFDF5', bgColor]}
        style={StyleSheet.absoluteFillObject}
      />
      
      <SafeAreaView style={styles.content}>
        <Animated.View entering={ZoomIn.duration(600)} style={styles.iconCircle}>
          <LinearGradient
            colors={[SUCCESS_GREEN, '#059669']}
            style={styles.gradientCircle}
          >
            <Ionicons name="checkmark-done-outline" size={80} color="#FFF" />
          </LinearGradient>
          <View style={styles.sparkle1} />
          <View style={styles.sparkle2} />
          <View style={styles.sparkle3} />
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(300).duration(600)} style={styles.textContainer}>
          <Text style={[styles.title, { color: textColor }]}>{t('ops.delivered_success', 'Mission Accomplished!')}</Text>
          <Text style={[styles.subtitle, { color: subtextColor }]}>
            {t('ops.success_sub', 'Order has been delivered successfully. Your earnings have been updated in the financial hub.')}
          </Text>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(600).duration(600)} style={styles.summaryCard}>
          <View style={[styles.card, { backgroundColor: cardColor }]}>
            <View style={styles.statRow}>
              <View style={styles.stat}>
                <Text style={[styles.statLabel, { color: subtextColor }]}>{t('common.status', 'STATUS')}</Text>
                <View style={styles.statusBadge}>
                  <Text style={styles.statusText}>{t('orders.delivered', 'DELIVERED')}</Text>
                </View>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.stat}>
                <Text style={[styles.statLabel, { color: subtextColor }]}>{t('payment.status.success', 'SETTLEMENT')}</Text>
                <Text style={[styles.statValue, { color: SUCCESS_GREEN }]}>+ ₹{earnings}</Text>
              </View>
            </View>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(800).duration(600)} style={styles.buttonContainer}>
          <TouchableOpacity 
            style={styles.primaryBtn}
            onPress={() => router.replace('/(tabs)/home')}
            activeOpacity={0.8}
          >
            <LinearGradient colors={[PRIMARY_BLUE, '#4338CA']} style={styles.btnGrad}>
              <Text style={styles.primaryBtnText}>{t('warning.return_dashboard', 'RETURN TO DASHBOARD')}</Text>
              <MaterialCommunityIcons name="home-outline" size={20} color="#FFF" />
            </LinearGradient>
          </TouchableOpacity>
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
  iconCircle: { width: 160, height: 160, marginBottom: 40, alignItems: 'center', justifyContent: 'center' },
  gradientCircle: { width: 140, height: 140, borderRadius: 70, alignItems: 'center', justifyContent: 'center', elevation: 15, shadowColor: SUCCESS_GREEN, shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.4, shadowRadius: 20 },
  sparkle1: { position: 'absolute', top: 0, right: 10, width: 12, height: 12, borderRadius: 6, backgroundColor: SUCCESS_GREEN, opacity: 0.6 },
  sparkle2: { position: 'absolute', bottom: 20, left: -10, width: 8, height: 8, borderRadius: 4, backgroundColor: SUCCESS_GREEN, opacity: 0.4 },
  sparkle3: { position: 'absolute', top: 40, left: 10, width: 6, height: 6, borderRadius: 3, backgroundColor: SUCCESS_GREEN, opacity: 0.8 },
  textContainer: { alignItems: 'center', marginBottom: 40 },
  title: { fontSize: 28, fontWeight: '900', textAlign: 'center', marginBottom: 12 },
  subtitle: { fontSize: 15, textAlign: 'center', lineHeight: 22, opacity: 0.7 },
  summaryCard: { width: '100%', marginBottom: 50 },
  card: { borderRadius: 24, padding: 24, elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 10 },
  statRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stat: { flex: 1, alignItems: 'center' },
  statLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 1.5, marginBottom: 8 },
  statusBadge: { backgroundColor: 'rgba(16, 185, 129, 0.1)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 8 },
  statusText: { color: SUCCESS_GREEN, fontSize: 11, fontWeight: '900' },
  statValue: { fontSize: 20, fontWeight: '900' },
  statDivider: { width: 1, height: 30, backgroundColor: 'rgba(0,0,0,0.05)' },
  buttonContainer: { width: '100%' },
  primaryBtn: { height: 64, borderRadius: 20, overflow: 'hidden', elevation: 8, shadowColor: PRIMARY_BLUE, shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.3, shadowRadius: 15 },
  btnGrad: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  primaryBtnText: { color: '#FFF', fontSize: 16, fontWeight: '900', letterSpacing: 0.5 },
});
