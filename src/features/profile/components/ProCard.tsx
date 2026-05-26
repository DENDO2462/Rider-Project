import React, { forwardRef, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COLORS, TYPOGRAPHY, SPACING, RADIUS, SHADOWS } from '@/shared/theme';
import { ms, vs } from '@/shared/utils/responsive';
import { earningsService } from '@/services/api/features/earnings';

const { width } = Dimensions.get('window');

type ProCardProps = {
  onLayout?: (event: any) => void;
};

export const ProCard = forwardRef<View, ProCardProps>((props, ref) => {
  const { onLayout } = props;
  const router = useRouter();
  const { t } = useTranslation();
  const [weekEarnings, setWeekEarnings] = useState<number>(0);
  const [workModel, setWorkModel] = useState<string>('Freelancer');

  useEffect(() => {
    let cancelled = false;
    
    // Fetch Earnings
    earningsService
      .getSummary('week')
      .then((s) => { if (!cancelled) setWeekEarnings(s.totalEarnings || 0); })
      .catch(() => { /* keep default 0 */ });

    // Fetch Work Model from Storage
    AsyncStorage.getItem('@kyc_category').then((val) => {
      if (!cancelled && val) {
        // Map 'fulltime' -> 'Full Time', 'freelancer' -> 'Freelancer'
        const mapped = val === 'fulltime' ? 'Full Time' : 'Freelancer';
        setWorkModel(mapped);
      }
    });

    return () => { cancelled = true; };
  }, []);

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      style={[styles.proCardContainer, { ...SHADOWS.medium }]}
      ref={ref}
      onLayout={onLayout}
      onPress={() => router.push('/(tabs)/earnings')}
    >
      <LinearGradient
        colors={['#1800ad', '#2563EB']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.proCardGradient}
      />
      
      {/* Decorative blobs */}
      <View style={styles.blob1} />
      <View style={styles.blob2} />

      <View style={styles.cardHeader}>
        <View style={styles.brandRow}>
          <View style={styles.logoCircle}>
            <Text style={styles.logoText}>D</Text>
          </View>
          <View>
            <Text style={styles.brandName}>DENDO <Text style={styles.brandSuffix}>ACTIVE</Text></Text>
            <View style={styles.statusBadge}>
              <View style={styles.statusDot} />
              <Text style={styles.statusText}>{t("profile.active").toUpperCase()}</Text>
            </View>
          </View>
        </View>
        <TouchableOpacity style={styles.infoBtn}>
           <Ionicons name="shield-checkmark" size={24} color="#FFF" />
        </TouchableOpacity>
      </View>

      <View style={styles.earningsSection}>
        <View style={styles.earningsMain}>
           <Text style={styles.earningsLabel}>{t("profile.earned_7_days").toUpperCase()}</Text>
           <Text style={styles.earningsValue}>₹{weekEarnings.toLocaleString('en-IN')}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.statsRow}>
           <View style={styles.statItem}>
              <MaterialCommunityIcons name="clock-outline" size={18} color="#A5B4FC" />
              <Text style={styles.statText}>{workModel}</Text>
           </View>
        </View>
      </View>
    </TouchableOpacity>
  );
});

ProCard.displayName = 'ProCard';

const styles = StyleSheet.create({
  proCardContainer: {
    borderRadius: 25,
    marginBottom: SPACING.m,
    marginTop: 35,
    overflow: 'hidden',
    minHeight: 140,
  },
  proCardGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  blob1: {
    position: 'absolute',
    top: -50,
    right: -20,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  blob2: {
    position: 'absolute',
    bottom: -30,
    left: -20,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 10,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#1800ad',
  },
  brandName: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFF',
    letterSpacing: 1,
  },
  brandSuffix: {
    color: 'rgba(255, 255, 255, 0.7)',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#10B981',
  },
  statusText: {
    fontSize: 8,
    fontWeight: '900',
    color: '#10B981',
    letterSpacing: 1,
  },
  infoBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  earningsSection: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  earningsMain: {
    marginBottom: 8,
  },
  earningsLabel: {
    fontSize: 8,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.6)',
    letterSpacing: 1.2,
  },
  earningsValue: {
    fontSize: 26,
    fontWeight: '900',
    color: '#FFF',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginBottom: 10,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 20,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFF',
  },
});