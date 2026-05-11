import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  BackHandler,
  Image,
  Animated
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useState, useCallback, memo, useEffect, useRef } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTranslation } from 'react-i18next';
import { COLORS, TYPOGRAPHY, SHADOWS, SPACING, RADIUS } from '@/shared/theme';
import { ms, vs } from '@/shared/utils/responsive';
import { Button } from '@/shared/components/ui/Button';
import { kycService } from '@/services/api/features/kyc';
import { Alert } from 'react-native';
import { useAuthStore } from '@/features/auth/state/authStore';

export default function KYCHub() {
  const router = useRouter();
  const { t } = useTranslation();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  const [docStatuses, setDocStatuses] = useState({
    personal: false,
    documents: false,
    category: { done: false, type: '' }
  });

  const checkStatus = async () => {
    try {
      console.log('[ReviewScreen] checkStatus() running — reading AsyncStorage…');
      const personal = await AsyncStorage.getItem('@personal_data');
      const docs = await AsyncStorage.getItem('@document_verification_data');
      const cat = await AsyncStorage.getItem('@kyc_subcategory');

      let personalDone = false;
      if (personal) {
        const parsed = JSON.parse(personal);
        personalDone = !!parsed.completed;
        console.log('[ReviewScreen] @personal_data parsed.completed =', parsed.completed);
      } else {
        console.log('[ReviewScreen] @personal_data is null — never written');
      }

      let docsDone = false;
      if (docs) {
        const parsed = JSON.parse(docs);
        docsDone = !!parsed.completed;
      }

      let catDone = false;
      if (cat === 'professional') {
        catDone = true;
      } else if (cat === 'student') {
        const studentData = await AsyncStorage.getItem('@student_data');
        if (studentData) {
          const parsed = JSON.parse(studentData);
          catDone = !!parsed.completed;
        }
      } else if (cat === 'disabled') {
        const disabledData = await AsyncStorage.getItem('@disabled_data');
        if (disabledData) {
          const parsed = JSON.parse(disabledData);
          catDone = !!parsed.completed;
        }
      }

      const next = {
        personal: personalDone,
        documents: docsDone,
        category: { done: catDone, type: cat || '' },
      };
      console.log('[ReviewScreen] computed docStatuses:', next);
      setDocStatuses(next);
    } catch (e) {
      console.error('[ReviewScreen] checkStatus error:', e);
    }
  };

  useFocusEffect(
    useCallback(() => {
      checkStatus();
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.spring(slideAnim, { toValue: 0, tension: 50, friction: 10, useNativeDriver: true }),
      ]).start();
    }, [])
  );

  useFocusEffect(
    useCallback(() => {
      const backAction = () => { router.back(); return true; };
      const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
      return () => backHandler.remove();
    }, [router])
  );

  const isPersonalDone = docStatuses.personal;
  const isDocsDone = docStatuses.documents;
  const isCategoryDone = docStatuses.category.done;
  const completedSteps = [isPersonalDone, isDocsDone, isCategoryDone].filter(Boolean).length;
  const totalSteps = 3;
  const progressPercent = Math.round((completedSteps / totalSteps) * 100);
  const isAllDone = completedSteps === totalSteps;

  const DocCard = ({ icon, title, sub, status, onPress }: any) => (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={[styles.iconContainer, status ? styles.iconSuccess : styles.iconPending]}>
        <MaterialCommunityIcons
          name={icon}
          size={24}
          color={status ? '#10B981' : COLORS.primary}
        />
      </View>
      <View style={styles.cardContent}>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={[styles.cardSub, status && { color: '#10B981' }]}>{sub}</Text>
      </View>
      <Ionicons
        name={status ? "checkmark-circle" : "chevron-forward"}
        size={22}
        color={status ? '#10B981' : COLORS.slate[300]}
      />
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.heroSection}>
          <LinearGradient colors={['#1800ad', '#2563EB']} style={StyleSheet.absoluteFillObject} />
          <SafeAreaView edges={['top']} style={styles.heroContent}>
            <View style={styles.headerRow}>
              <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
                <Ionicons name="chevron-back" size={24} color="#FFF" />
              </TouchableOpacity>
              <Text style={styles.headerTitle}>{t('kyc.hub_title', 'KYC HUB').toUpperCase()}</Text>
              <TouchableOpacity
                style={styles.logoutButton}
                onPress={() => {
                  Alert.alert(
                    t('profile.logout_confirm_title', 'Log Out'),
                    t('profile.logout_confirm_sub', 'Are you sure you want to exit?'),
                    [
                      { text: t('common.cancel', 'Cancel'), style: 'cancel' },
                      {
                        text: t('settings.logout', 'Log Out'),
                        style: 'destructive',
                        onPress: async () => {
                          await useAuthStore.getState().logout();
                          router.replace('/login');
                        }
                      }
                    ]
                  );
                }}
              >
                <MaterialCommunityIcons name="logout" size={20} color="#FFF" />
              </TouchableOpacity>
            </View>

            <View style={styles.progressSection}>
              <View style={styles.progressInfo}>
                <View>
                  <Text style={styles.progressLabel}>{t('kyc.progress_tag', 'Verification Progress')}</Text>
                  <Text style={styles.progressCount}>{isAllDone ? t('kyc.status_verified', 'Verified') : t('kyc.status_pending', 'In Progress')}</Text>
                </View>
                <View style={styles.percentageBox}>
                  <Text style={styles.percentageText}>{progressPercent}%</Text>
                </View>
              </View>
              <View style={styles.progressBarBg}>
                <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
              </View>
            </View>
          </SafeAreaView>
        </View>

        <Animated.View style={[styles.body, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
          <Text style={styles.sectionTitle}>{t('kyc.action_required', 'REQUIRED DOCUMENTS').toUpperCase()}</Text>

          <DocCard
            icon="account-details-outline"
            title={t('kyc.personal', 'Personal Information')}
            sub={isPersonalDone ? t('kyc.status_verified', 'Verified') : t('kyc.action_required', 'Requires basic details')}
            status={isPersonalDone}
            onPress={() => router.push('/kyc/personal')}
          />

          <DocCard
            icon="file-document-outline"
            title={t('kyc.document_verification', 'Identity Documents')}
            sub={isDocsDone ? t('kyc.status_verified', 'Verified') : t('kyc.action_required', 'Requires documentation')}
            status={isDocsDone}
            onPress={() => router.push('/kyc/document-verification')}
          />

          <DocCard
            icon="briefcase-outline"
            title={t('kyc.rider_category', 'Employment Category')}
            sub={isCategoryDone ? t('kyc.status_verified', 'Verified') : t('kyc.action_required', 'Select work profile')}
            status={isCategoryDone}
            onPress={() => router.push('/kyc/category')}
          />

          <View style={styles.infoBox}>
            <Ionicons name="shield-checkmark-outline" size={20} color={COLORS.primary} />
            <Text style={styles.infoText}>
              {t('kyc.sub', 'Your data is encrypted and stored securely.')}
            </Text>
          </View>
        </Animated.View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.submitBtn, !isAllDone && styles.submitBtnDisabled]}
          disabled={!isAllDone}
          onPress={async () => {
            try {
              // Attempt to finalize (will fail if backend not connected)
              await kycService.finalize();
              router.replace('/kyc/pending');
            } catch (e: unknown) {
              // Fallback for UI review without backend
              if (__DEV__) {
                console.warn('Backend not connected, bypassing to pending screen');
                router.replace('/kyc/pending');
              } else {
                const msg = (e as { message?: string } | undefined)?.message ?? 'Could not submit KYC';
                Alert.alert('Verification failed', msg);
              }
            }
          }}
        >
          <LinearGradient
            colors={['#1800ad', '#2563EB']}
            style={styles.btnGradient}
          >
            <Text style={styles.btnText}>{t('kyc.verify_continue', 'FINALIZE VERIFICATION').toUpperCase()}</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  scrollContent: { paddingBottom: vs(120) },
  heroSection: { borderBottomLeftRadius: RADIUS.xl, borderBottomRightRadius: RADIUS.xl, overflow: 'hidden', paddingBottom: 30 },
  heroContent: { paddingHorizontal: SPACING.l },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: SPACING.m },
  backButton: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center' },
  logoutButton: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { color: '#FFF', fontSize: 16, fontWeight: '900', letterSpacing: 1 },
  progressSection: { marginTop: vs(30) },
  progressInfo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 12 },
  progressLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '700' },
  progressCount: { color: '#FFF', fontSize: 20, fontWeight: '900', marginTop: 2 },
  percentageBox: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)' },
  percentageText: { color: '#FFF', fontSize: 12, fontWeight: '900' },
  progressBarBg: { height: 8, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 4, overflow: 'hidden' },
  progressBarFill: { height: '100%', backgroundColor: '#FFF', borderRadius: 4 },
  body: { padding: SPACING.l, marginTop: -20 },
  sectionTitle: { fontSize: 10, fontWeight: '900', color: COLORS.slate[400], letterSpacing: 1.5, marginBottom: 20 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', padding: 16, borderRadius: RADIUS.xl, marginBottom: 12, ...SHADOWS.soft, borderWidth: 1, borderColor: '#EDF2F7' },
  iconContainer: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  iconSuccess: { backgroundColor: '#10B98115' },
  iconPending: { backgroundColor: COLORS.primary + '10' },
  cardContent: { flex: 1, marginLeft: 16 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: COLORS.slate[800] },
  cardSub: { fontSize: 12, color: '#10B981', fontWeight: '600', marginTop: 2 },
  infoBox: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COLORS.primary + '08', padding: 16, borderRadius: RADIUS.lg, marginTop: 10 },
  infoText: { flex: 1, fontSize: 12, color: COLORS.slate[600], lineHeight: 18 },
  footer: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: SPACING.l, backgroundColor: '#FFF', borderTopWidth: 1, borderTopColor: '#EDF2F7' },
  submitBtn: { height: 56, borderRadius: RADIUS.xl, overflow: 'hidden', ...SHADOWS.medium },
  submitBtnDisabled: { opacity: 0.6 },
  btnGradient: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  btnText: { color: '#FFF', fontSize: 14, fontWeight: '900', letterSpacing: 1 },
});
