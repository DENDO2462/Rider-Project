import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState, useRef } from 'react';
import {
  Image,
  Keyboard,
  Platform,
  StyleSheet,
  Text,
  TouchableWithoutFeedback,
  TouchableOpacity,
  View,
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Animated,
  Dimensions as RNDimensions
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeColor } from '@/shared/hooks/use-theme-color';
import { useTranslation } from 'react-i18next';
import { ms, s, vs, SCREEN_WIDTH, SCREEN_HEIGHT, isSmallDevice } from '@/shared/utils/responsive';
import { COLORS, TYPOGRAPHY, SHADOWS } from '@/shared/theme';
import { Input } from '@/shared/components/ui/Input';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { authService } from '@/services/api/features/auth';
const PRIMARY_BLUE = '#1800ad';

import { Alert } from 'react-native';

export default function LoginScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [phone, setPhone] = useState('');
  const [showOtpModal, setShowOtpModal] = useState(false);
  const shiftAnim = useRef(new Animated.Value(0)).current;

  const SLIDES = [
    // ... slides ...
    {
      id: 1,
      heading: t('auth.onboarding.slide1_heading'),
      subtitle: t('auth.onboarding.slide1_sub'),
    },
    {
      id: 2,
      heading: t('auth.onboarding.slide2_heading'),
      subtitle: t('auth.onboarding.slide2_sub'),
    },
    {
      id: 3,
      heading: t('auth.onboarding.slide3_heading'),
      subtitle: t('auth.onboarding.slide3_sub'),
    }
  ];

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % SLIDES.length);
    }, 4000);

    const keyboardShowListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        Animated.timing(shiftAnim, {
          toValue: isSmallDevice ? -120 : -80,
          duration: 300,
          useNativeDriver: true,
        }).start();
      }
    );
    const keyboardHideListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        Animated.timing(shiftAnim, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }).start();
      }
    );

    return () => {
      clearInterval(timer);
      keyboardShowListener.remove();
      keyboardHideListener.remove();
    };
  }, []);

  const [isLoading, setIsLoading] = useState(false);

  const handleContinue = async () => {
    if (phone.length === 10) {
      setIsLoading(true);
      try {
        // Persist the phone for the OTP screen first so the next screen
        // always knows which number it's verifying.
        await AsyncStorage.setItem('@temp_phone', phone);
        // Dispatch a 6-digit OTP via the real send-otp endpoint.
        await authService.sendOtp(phone);
        setShowOtpModal(true);
      } catch (error: any) {
        console.error('Login error:', error);
        alert(error?.message || 'Something went wrong. Please try again.');
      } finally {
        setIsLoading(false);
      }
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <Animated.View style={{ flex: 1, transform: [{ translateY: shiftAnim }] }}>
          {/* 🔴 PREMIUM HERO HEADER */}
          <View style={styles.headerHero}>
            <LinearGradient
              colors={['#1800ad', '#2563EB']}
              style={styles.headerGradient}
            />
            
            {/* BLOBS */}
            <View style={styles.blob1} />
            <View style={styles.blob2} />

            <SafeAreaView edges={['top']} style={styles.headerContent}>
              <View style={styles.logoRow}>
                <View style={styles.logoBox}>
                  <Image 
                    source={require('@/assets/images/logo1.png')} 
                    style={styles.logo} 
                    resizeMode="contain" 
                  />
                </View>
              </View>

              <View style={styles.heroTextSection}>
                <Text style={styles.heroTag}>{t('auth.welcome')}</Text>
                <View style={styles.slideContent}>
                  <Text style={styles.heroTitle}>
                    {SLIDES[currentSlide].heading}
                  </Text>
                    <Text style={styles.heroSub}>
                      {SLIDES[currentSlide].subtitle}
                    </Text>
                </View>
              </View>
            </SafeAreaView>
          </View>

          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.formContainer}>
              <View style={styles.mainContent}>
                <View style={styles.authCard}>
                  <Text style={styles.cardTitle}>{t('auth.ready_to_deliver')}</Text>
                  <Text style={styles.cardSub}>{t('auth.enter_mobile')}</Text>

                  <View style={styles.inputArea}>
                    <Input
                      placeholder="00000-00000"
                      keyboardType="phone-pad"
                      maxLength={10}
                      value={phone}
                      onChangeText={(v) => setPhone(v.replace(/[^0-9]/g, ''))}
                      disallowSpecialChars={true}
                      prefix="+91"
                    />

                    <TouchableOpacity 
                      disabled={phone.length < 10}
                      onPress={handleContinue}
                      style={[styles.mainBtn, phone.length < 10 && styles.btnDisabled]}
                    >
                      <LinearGradient
                        colors={phone.length < 10 ? ['#CBD5E1', '#94A3B8'] : ['#1800ad', '#2563EB']}
                        style={styles.btnGrad}
                      >
                        {isLoading ? (
                          <ActivityIndicator color="#FFF" size="small" />
                        ) : (
                          <>
                            <Text style={styles.btnText}>{t('auth.send_otp')}</Text>
                            <MaterialCommunityIcons name="arrow-right" size={20} color="#FFF" />
                          </>
                        )}
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.termsText}>
                    {t('auth.terms_privacy')}
                  </Text>
                </View>

                <View style={styles.footer}>
                  <Text style={styles.footerText}>{t('auth.footer')}</Text>
                </View>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </Animated.View>
      </KeyboardAvoidingView>

      {/* 🛡️ PREMIUM NOTIFICATION MODAL */}
      <Modal
        visible={showOtpModal}
        transparent
        animationType="fade"
      >
        <View style={styles.modalOverlay}>
          <Animated.View style={styles.modalCard}>
            <View style={styles.modalIconBox}>
              <MaterialCommunityIcons name="shield-check" size={32} color="#FFF" />
            </View>
            <Text style={styles.modalTitle}>Security Check</Text>
            <Text style={styles.modalSub}>
              A 6-digit verification code has been dispatched to your device.
            </Text>
            <View style={styles.modalPhoneBox}>
              <Text style={styles.modalPhoneText}>+91 {phone}</Text>
            </View>
            <TouchableOpacity 
              style={styles.modalBtn} 
              onPress={() => {
                setShowOtpModal(false);
                router.push('/otp');
              }}
            >
              <LinearGradient colors={['#1800ad', '#2563EB']} style={styles.modalBtnGrad}>
                <Text style={styles.modalBtnText}>CONTINUE</Text>
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  headerHero: {
    flex: Platform.OS === 'android' ? 0.42 : (isSmallDevice ? 0.45 : 0.5),
    backgroundColor: PRIMARY_BLUE,
    borderBottomLeftRadius: ms(40),
    borderBottomRightRadius: ms(40),
    overflow: 'hidden',
  },
  headerGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  blob1: {
    position: 'absolute',
    top: -ms(40),
    right: -ms(30),
    width: ms(160),
    height: ms(160),
    borderRadius: ms(80),
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  blob2: {
    position: 'absolute',
    bottom: -ms(20),
    left: -ms(40),
    width: ms(120),
    height: ms(120),
    borderRadius: ms(60),
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  headerContent: {
    flex: 1,
    paddingHorizontal: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoRow: {
    marginBottom: vs(15),
    alignItems: 'center',
  },
  logoBox: {
    width: isSmallDevice ? ms(100) : ms(120),
    height: isSmallDevice ? ms(100) : ms(120),
    borderRadius: isSmallDevice ? ms(30) : ms(40),
    backgroundColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
    padding: ms(6),
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 12,
    overflow: 'hidden',
  },
  logo: {
    width: '100%',
    height: '100%',
    borderRadius: isSmallDevice ? ms(20) : ms(25),
  },
  heroTextSection: {
    gap: vs(10),
    alignItems: 'center',
  },
  heroTag: {
    fontSize: ms(10),
    fontWeight: '900',
    color: 'rgba(255,255,255,0.6)',
    letterSpacing: 2.5,
    textAlign: 'center',
  },
  slideContent: {
    alignItems: 'center',
    gap: vs(4),
    width: '100%',
  },
  heroTitle: {
    fontSize: isSmallDevice ? 24 : 28,
    fontWeight: '900',
    color: '#FFF',
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  heroSub: {
    fontSize: isSmallDevice ? 12 : 13,
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
    fontWeight: '600',
    lineHeight: 18,
    maxWidth: '90%',
  },
  formContainer: {
    flex: Platform.OS === 'android' ? 0.58 : (isSmallDevice ? 0.55 : 0.5),
  },
  mainContent: {
    flex: 1,
    paddingHorizontal: 25,
    marginTop: Platform.OS === 'android' ? -vs(30) : -vs(40),
    justifyContent: 'space-between', // Push footer to bottom
  },
  authCard: {
    backgroundColor: '#FFF',
    borderRadius: ms(35),
    padding: isSmallDevice ? ms(20) : ms(30),
    ...SHADOWS.high,
  },
  cardTitle: {
    ...TYPOGRAPHY.h2,
    fontSize: isSmallDevice ? 20 : 22,
    color: COLORS.textPrimary,
    marginBottom: vs(4),
  },
  cardSub: {
    ...TYPOGRAPHY.body,
    fontSize: isSmallDevice ? 13 : 14,
    color: COLORS.textSecondary,
    marginBottom: vs(isSmallDevice ? 20 : 30),
  },
  inputArea: {
    gap: vs(isSmallDevice ? 15 : 20),
  },
  mainBtn: {
    height: isSmallDevice ? 64 : 68,
    borderRadius: 22,
    overflow: 'hidden',
    shadowColor: PRIMARY_BLUE,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 8,
  },
  btnDisabled: {
    shadowOpacity: 0,
    elevation: 0,
  },
  btnGrad: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  btnText: {
    color: '#FFF',
    fontSize: isSmallDevice ? 16 : 18,
    fontWeight: '900',
    letterSpacing: 1,
  },
  termsText: {
    marginTop: vs(isSmallDevice ? 15 : 25),
    fontSize: 10,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 16,
    fontWeight: '600',
  },
  footer: {
    paddingVertical: vs(20),
    alignItems: 'center',
  },
  footerText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 25,
  },
  modalCard: {
    width: '100%',
    backgroundColor: '#FFF',
    borderRadius: 24,
    padding: 30,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.4,
    shadowRadius: 30,
    elevation: 24,
  },
  modalIconBox: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: PRIMARY_BLUE,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 8,
  },
  modalSub: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
    fontWeight: '600',
    marginBottom: 20,
  },
  modalPhoneBox: {
    backgroundColor: '#F1F5F9',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginBottom: 30,
  },
  modalPhoneText: {
    fontSize: 18,
    fontWeight: '800',
    color: PRIMARY_BLUE,
    letterSpacing: 1,
  },
  modalBtn: {
    width: '100%',
    height: 56,
    borderRadius: 16,
    overflow: 'hidden',
  },
  modalBtnGrad: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1,
  },
});
