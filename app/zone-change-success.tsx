import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, TouchableOpacity, Dimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useThemeColor } from '@/shared/hooks/use-theme-color';
import { useSettings } from '@/core/providers/SettingsContext';

const { width } = Dimensions.get('window');

export default function ZoneChangeSuccessScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { darkMode } = useSettings();
  
  const bgColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'subtext');
  
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 8,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      })
    ]).start();
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: bgColor }]}>
      <LinearGradient
        colors={darkMode ? ['#0F172A', '#1E293B'] : ['#F8FAFC', '#F1F5F9']}
        style={StyleSheet.absoluteFillObject}
      />
      
      <SafeAreaView style={styles.content}>
        <Animated.View style={[styles.successContainer, { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }]}>
          <View style={styles.iconWrapper}>
            <LinearGradient
              colors={['#1800ad', '#2563EB']}
              style={styles.iconGradient}
            >
              <MaterialCommunityIcons name="map-marker-check" size={60} color="#FFF" />
            </LinearGradient>
            <View style={styles.pulse1} />
            <View style={styles.pulse2} />
          </View>

          <Text style={[styles.title, { color: textColor }]}>
            {t('zones.change_success_title', 'Zone Changed!')}
          </Text>
          <Text style={[styles.subtitle, { color: subtextColor }]}>
            {t('zones.change_success_msg', 'Your operational zone has been successfully updated to your current location.')}
          </Text>

          <View style={styles.detailCard}>
            <View style={styles.detailRow}>
              <Ionicons name="shield-checkmark" size={20} color="#10B981" />
              <Text style={[styles.detailText, { color: textColor }]}>
                {t('zones.protocol_active', 'Active Protocol: Priority Access')}
              </Text>
            </View>
          </View>
        </Animated.View>

        <TouchableOpacity 
          style={styles.homeBtn}
          onPress={() => router.replace('/(tabs)/home')}
        >
          <LinearGradient
            colors={['#1800ad', '#2563EB']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.btnGradient}
          >
            <Text style={styles.btnText}>{t('common.back_to_dashboard', 'Back to Dashboard')}</Text>
            <Ionicons name="arrow-forward" size={20} color="#FFF" />
          </LinearGradient>
        </TouchableOpacity>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
  successContainer: { alignItems: 'center', width: '100%' },
  iconWrapper: { width: 120, height: 120, marginBottom: 40, position: 'relative', alignItems: 'center', justifyContent: 'center' },
  iconGradient: { width: 100, height: 100, borderRadius: 50, alignItems: 'center', justifyContent: 'center', zIndex: 2, elevation: 10, shadowColor: '#1800ad', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.3, shadowRadius: 20 },
  pulse1: { position: 'absolute', width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(24, 0, 173, 0.1)', zIndex: 1 },
  pulse2: { position: 'absolute', width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(24, 0, 173, 0.05)', zIndex: 0 },
  title: { fontSize: 28, fontWeight: '900', marginBottom: 15, textAlign: 'center' },
  subtitle: { fontSize: 16, textAlign: 'center', lineHeight: 24, marginBottom: 40, opacity: 0.8 },
  detailCard: { backgroundColor: 'rgba(16, 185, 129, 0.1)', paddingHorizontal: 20, paddingVertical: 15, borderRadius: 20, width: '100%' },
  detailRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  detailText: { fontWeight: '700', fontSize: 14 },
  homeBtn: { width: '100%', height: 65, borderRadius: 20, overflow: 'hidden', marginTop: 60, elevation: 8, shadowColor: '#1800ad', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.2, shadowRadius: 15 },
  btnGradient: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  btnText: { color: '#FFF', fontSize: 16, fontWeight: '900', letterSpacing: 1 },
});
