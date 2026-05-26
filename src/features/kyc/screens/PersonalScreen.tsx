import React, { useEffect, useRef, memo, useState, useMemo, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image, ScrollView, Animated, BackHandler, Dimensions, ActivityIndicator } from 'react-native';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { COLORS, TYPOGRAPHY, SHADOWS, SPACING, RADIUS } from '@/shared/theme';
import { vs, ms, s } from '@/shared/utils/responsive';
import { Input } from '@/shared/components/ui/Input';
import { Modal, TextInput, KeyboardAvoidingView, Platform, Keyboard, TouchableWithoutFeedback, Alert } from 'react-native';

// Custom Components & Hooks
import LocationPicker from '@/features/kyc/components/LocationPicker';
import DobPicker from '@/features/kyc/components/DobPicker';
import { useTranslation } from 'react-i18next';
import { usePersonalForm } from '@/features/kyc/components/usePersonalForm';
import { riderService, EMERGENCY_OTP_LENGTH } from '@/services/api/features/rider';

const { width } = Dimensions.get('window');

type ComponentState = 'idle' | 'loading' | 'success' | 'error';

const KYCPersonalScreen = () => {
  const router = useRouter();
  const params = useLocalSearchParams();
  const fromProfile = params.from === 'profile';
  const { t } = useTranslation();
  const { form, errors, updateForm, loadData, saveData } = usePersonalForm();
  
  // States
  const [saveState, setSaveState] = useState<ComponentState>('idle');
  const [photoState, setPhotoState] = useState<ComponentState>('idle');
  const [lastSync, setLastSync] = useState(0);

  const memoizedAddress = useMemo(() => ({
    address: form.address,
    city: form.city,
    district: form.district,
    state: form.state,
    pincode: form.pincode
  }), [form.address, form.city, form.district, form.state, form.pincode]);

  const handleAddressChange = useCallback((data: any) => {
    updateForm(data);
  }, [updateForm]);

  // OTP Verification States
  // 6-digit OTP for the rider's emergency / secondary mobile number.
  // The code is dispatched via POST /api/driver/auth/send-otp and
  // validated via POST /api/driver/auth/verify-otp (riderService wraps both).
  const ALT_OTP_LENGTH = EMERGENCY_OTP_LENGTH;
  const [isOtpModalVisible, setIsOtpModalVisible] = useState(false);
  const [altOtp, setAltOtp] = useState<string[]>(Array(ALT_OTP_LENGTH).fill(''));
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const otpInputs = useRef<(TextInput | null)[]>([]);

  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, tension: 50, friction: 10, useNativeDriver: true }),
    ]).start();

    loadData();
    const timer = setInterval(() => setLastSync((prev: number) => prev + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useFocusEffect(
    useCallback(() => {
      const backAction = () => { router.back(); return true; };
      const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
      return () => backHandler.remove();
    }, [router])
  );

  const onPressIn = () => Animated.spring(scaleAnim, { toValue: 0.97, useNativeDriver: true }).start();
  const onPressOut = () => Animated.spring(scaleAnim, { toValue: 1, friction: 4, useNativeDriver: true }).start();

  const captureImage = async () => {
    setPhotoState('loading');
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      setPhotoState('error');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ allowsEditing: true, quality: 0.7, aspect: [1, 1] });
    if (!result.canceled) {
      const uri = result.assets[0].uri;
      updateForm({ profilePhoto: uri });
      await AsyncStorage.setItem('@kyc_profile_photo', uri);
      setPhotoState('success');
      setTimeout(() => setPhotoState('idle'), 2000);
    } else {
      setPhotoState('idle');
    }
  };

  // Friendly labels for the fields that can fail validation. Keys match the
  // error keys produced by usePersonalForm.validate().
  const FIELD_LABELS: Record<string, string> = {
    profilePhoto: 'Profile photo',
    fullName: 'Full name',
    email: 'Email address',
    dob: 'Date of birth',
    age: 'Age',
    gender: 'Gender',
    alternativePhone: 'Alternative phone (with OTP)',
    address: 'Street address',
    city: 'City',
    state: 'State',
    pincode: 'Pincode',
  };

  const showMissingFields = (validationErrors: Record<string, string>) => {
    const missing: string[] = [];
    
    // We check both the form fields and the errors object passed from validate()
    if (!form.profilePhoto) missing.push(FIELD_LABELS.profilePhoto);
    if (!form.fullName || form.fullName.length < 3) missing.push(FIELD_LABELS.fullName);
    if (!form.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) missing.push(FIELD_LABELS.email);
    if (!form.dob) missing.push(FIELD_LABELS.dob);
    if (!form.gender) missing.push(FIELD_LABELS.gender);
    if (!form.alternativePhone || form.alternativePhone.length !== 10) missing.push(FIELD_LABELS.alternativePhone);
    if (!form.altOtpVerified) missing.push('Phone verification (OTP)');
    if (!form.address) missing.push(FIELD_LABELS.address);
    if (!form.city) missing.push(FIELD_LABELS.city);
    if (!form.state) missing.push(FIELD_LABELS.state);
    if (!form.pincode || form.pincode.length !== 6) missing.push(FIELD_LABELS.pincode);

    // Also include any other validation errors (like pincode/state mismatch)
    Object.keys(validationErrors).forEach(key => {
      const label = FIELD_LABELS[key] || key;
      if (!missing.includes(label)) missing.push(label);
    });

    if (missing.length === 0) return;

    const message = `Please complete the following:\n\n• ${missing.join('\n• ')}`;
    if (Platform.OS === 'web') {
      window.alert(message);
    } else {
      Alert.alert('Missing Information', message);
    }
  };

  const handleSave = async () => {
    // ─── Terminal log of the personal info on Save click ─────────────────
    // These appear in the Metro / Expo terminal where the dev server runs
    // (e.g. the window where you ran `npm start` or `expo start`). On a
    // physical device they also show up in `adb logcat` (Android) or via
    // Xcode's console (iOS).
    console.log('\n=========== PERSONAL INFO — SAVE CLICKED ===========');
    console.log('Profile Photo      :', form.profilePhoto || '(none)');
    console.log('Full Name          :', form.fullName);
    console.log('Email              :', form.email);
    console.log('Date of Birth (ISO):', form.dob);
    console.log('Age (auto-calc)    :', form.age);
    console.log('Gender             :', form.gender);
    console.log('Alternative Phone  :', form.alternativePhone);
    console.log('Alt Phone Verified :', form.altOtpVerified);
    console.log('Address            :', form.address);
    console.log('City               :', form.city);
    console.log('District           :', form.district);
    console.log('State              :', form.state);
    console.log('Pincode            :', form.pincode);
    console.log('Form valid?        :', isFormValid);
    console.log('Current errors     :', errors);
    console.log('Full form snapshot :');
    console.log(JSON.stringify(form, null, 2));
    console.log('====================================================\n');
    // ─────────────────────────────────────────────────────────────────────

    // If form is visually disabled, clicking it should show what's missing
    if (!isFormValid) {
      console.log('[Personal] Save blocked — form invalid. Showing missing fields.');
      showMissingFields(errors);
      return;
    }

    setSaveState('loading');
    try {
      const isClean = await saveData();
      console.log('[Personal] saveData returned:', isClean ? 'CLEAN ✓' : 'WITH WARNINGS');
      if (isClean) {
        setSaveState('success');
        console.log('[Personal] Navigating to', fromProfile ? '/(tabs)/profile' : '/kyc');
        setTimeout(() => router.replace(fromProfile ? '/(tabs)/profile' : '/kyc'), 400);
      } else {
        setSaveState('idle');
        showMissingFields(errors);
      }
    } catch (e) {
      console.warn('[Personal] handleSave error:', (e as Error)?.message);
      setSaveState('error');
      setTimeout(() => setSaveState('idle'), 3000);
      const msg = (e as Error)?.message || 'Could not save. Please try again.';
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert('Save failed', msg);
      }
    }
  };

  const handleSendOtp = async () => {
    if (form.alternativePhone.length !== 10) return;
    setIsSendingOtp(true);
    setOtpError(null);
    try {
      // Dispatch the 6-digit OTP through the real send-otp endpoint.
      await riderService.sendEmergencyOtp(form.alternativePhone);
      setAltOtp(Array(ALT_OTP_LENGTH).fill(''));
      setIsOtpModalVisible(true);
      // Focus the first OTP cell once the modal is up.
      setTimeout(() => otpInputs.current[0]?.focus(), 150);
    } catch (e) {
      const msg = (e as { message?: string })?.message ?? 'Could not start verification. Please try again.';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Verification failed', msg);
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    const otpString = altOtp.join('');
    if (otpString.length !== ALT_OTP_LENGTH) return;
    setIsVerifyingOtp(true);
    setOtpError(null);
    try {
      // Validate the 6-digit code through the real verify-otp endpoint.
      await riderService.verifyEmergencyOtp(form.alternativePhone, otpString);
      updateForm({ altOtpVerified: true });
      setIsOtpModalVisible(false);
    } catch (e) {
      const msg = (e as { message?: string })?.message ?? 'Invalid OTP code';
      setOtpError(msg);
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleOtpChange = (text: string, index: number) => {
    const newOtp = [...altOtp];
    newOtp[index] = text.slice(-1).replace(/[^0-9]/g, '');
    setAltOtp(newOtp);
    if (text && index < ALT_OTP_LENGTH - 1) {
      otpInputs.current[index + 1]?.focus();
    }
  };

  const progress = useMemo(() => {
    let count = 0;
    if (form.profilePhoto) count += 1;
    if (form.fullName && form.email && form.age) count += 1;
    if (form.address) count += 1;
    return Math.round((count / 3) * 100);
  }, [form]);

  const missingInfo = useMemo(() => {
    if (!form.profilePhoto) return "PROFILE PHOTO";
    if (!form.fullName || !form.email || !form.age || !form.gender || !form.dob) return "BASIC DETAILS";
    if (!form.address || !form.pincode) return "ADDRESS DETAILS";
    return null;
  }, [form]);

  const isFormValid = useMemo(() => {
    return !!(
      form.profilePhoto && form.fullName && form.email && form.age && form.gender && 
      form.dob && form.altOtpVerified && form.address && form.state && form.city && form.pincode &&
      Object.keys(errors).length === 0
    );
  }, [form, errors]);

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      
      <ScrollView 
        contentContainerStyle={styles.scrollContent} 
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
          {/* 🚀 COMMAND CENTER HERO */}
          <View style={styles.heroSection}>
            <LinearGradient colors={['#1800ad', '#2563EB']} style={StyleSheet.absoluteFillObject} />
            <SafeAreaView edges={['top']} style={styles.heroContent}>
              <View style={styles.heroHeader}>
                <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                  <Ionicons name="chevron-back" size={24} color="#FFF" />
                </TouchableOpacity>
                <View style={styles.securityTag}>
                  <Ionicons name="lock-closed" size={10} color="#10B981" />
                  <Text style={styles.securityText}>SSL 256-BIT</Text>
                </View>
              </View>

              <View style={styles.heroBody}>
                <View style={styles.avatarStack}>
                  <TouchableOpacity
                    style={[styles.mainAvatar, errors.profilePhoto && styles.mainAvatarError]}
                    onPress={captureImage}
                    activeOpacity={0.9}
                  >
                    {form.profilePhoto ? (
                      <Image source={{ uri: form.profilePhoto }} style={styles.avatarImg} />
                    ) : (
                      <View style={styles.avatarPlaceholder}>
                        <Ionicons name="person" size={32} color="rgba(255,255,255,0.4)" />
                      </View>
                    )}
                    <View style={[styles.avatarStatus, { backgroundColor: errors.profilePhoto ? '#EF4444' : photoState === 'loading' ? COLORS.primary : photoState === 'success' ? COLORS.success : COLORS.primary }]}>
                      {photoState === 'loading' ? <ActivityIndicator size="small" color="#FFF" /> : <Ionicons name={errors.profilePhoto ? 'alert' : form.profilePhoto ? 'checkmark' : 'camera'} size={14} color="#FFF" />}
                    </View>
                  </TouchableOpacity>
                  <View style={styles.heroInfo}>
                    <Text style={styles.heroTitle}>{t('kyc.personal', 'Personal Protocol')}</Text>
                    <View style={styles.statusRow}>
                      <Text style={styles.statusLabel}>STATUS:</Text>
                      <Text style={[styles.statusValue, { color: progress === 100 ? '#4ADE80' : '#FBBF24' }]}>
                        {progress === 100 ? t('kyc.status_verified', 'VALIDATED').toUpperCase() : t('kyc.action_required', 'ACTION REQUIRED').toUpperCase()}
                      </Text>
                      <Text style={styles.syncText}>• Sync {lastSync}s ago</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.progressContainer}>
                  <View style={styles.progressLabelRow}>
                    <Text style={styles.progressLabel}>{t('kyc.progress_tag', 'VERIFICATION PROGRESS').toUpperCase()}</Text>
                    <Text style={styles.progressValue}>{progress}%</Text>
                  </View>
                  <View style={styles.progressBarBase}>
                    <View style={[styles.progressBarFill, { width: `${progress}%` }]} />
                  </View>
                </View>
              </View>
            </SafeAreaView>
          </View>

          <View style={styles.contentWrapper}>
            {/* CORE DATA */}
            <View style={styles.mattePanel}>
              <View style={styles.panelHeader}>
                <Text style={styles.panelTitle}>{t('kyc.personal', 'CORE IDENTITY').toUpperCase()}</Text>
                <Ionicons name="finger-print" size={16} color={COLORS.slate[300]} />
              </View>

              <Input 
                label={t('kyc.full_name', 'LEGAL FULL NAME').toUpperCase()} 
                value={form.fullName} 
                onChangeText={(v: string) => updateForm({ fullName: v })} 
                placeholder="As per Aadhar Card" 
                error={errors.fullName}  
              />
              <Input 
                label={t('kyc.email', 'EMAIL ADDRESS').toUpperCase()} 
                value={form.email} 
                onChangeText={(v: string) => updateForm({ email: v })} 
                placeholder="name@company.com" 
                keyboardType="email-address" 
                error={errors.email} 
              />
              
              <DobPicker
                label={t('kyc.dob', 'DATE OF BIRTH').toUpperCase()}
                value={form.dob}
                onChange={(iso: string) => updateForm({ dob: iso })}
                error={errors.dob}
                placeholder="Select date of birth"
              />

              <View style={styles.gridRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputMicroLabel}>{t('kyc.age', 'AGE').toUpperCase()}</Text>
                  <View style={styles.calculatedBox}>
                    <Text style={styles.calculatedText}>
                      {form.age ? `${form.age} ${t('common.years', 'Years')}` : '--'}
                    </Text>
                  </View>
                </View>
                <View style={{ width: 12 }} />
                <View style={{ flex: 1.5 }}>
                   <Text style={styles.inputMicroLabel}>{t('kyc.gender', 'GENDER').toUpperCase()}</Text>
                   <View style={[styles.genderGrid, errors.gender && styles.genderGridError]}>
                      {['male', 'female', 'other'].map((g) => (
                        <TouchableOpacity
                          key={g}
                          style={[styles.genderBox, form.gender === g && styles.genderBoxActive, errors.gender && styles.genderBoxError]}
                          onPress={() => {
                            updateForm({ gender: g as any });
                          }}
                          activeOpacity={0.7}
                        >
                          <Text style={[styles.genderBoxText, form.gender === g && styles.genderBoxTextActive]}>{t(`kyc.${g}`, g).toUpperCase()}</Text>
                        </TouchableOpacity>
                      ))}
                   </View>
                   {errors.gender ? <Text style={styles.fieldErrorText}>{errors.gender}</Text> : null}
                </View>
              </View>

              <View style={{ marginTop: 20 }}>
                <Text style={styles.inputMicroLabel}>{t('kyc.blood_group', 'BLOOD GROUP').toUpperCase()}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bloodGrid}>
                  {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                    <TouchableOpacity
                      key={bg}
                      style={[styles.bloodBox, form.bloodGroup === bg && styles.bloodBoxActive, errors.bloodGroup && styles.bloodBoxError]}
                      onPress={() => updateForm({ bloodGroup: bg })}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.bloodBoxText, form.bloodGroup === bg && styles.bloodBoxTextActive]}>{bg}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
                {errors.bloodGroup ? <Text style={styles.fieldErrorText}>{errors.bloodGroup}</Text> : null}
              </View>
            </View>

            {/* SECONDARY CONTACT */}
            <View style={styles.mattePanel}>
              <View style={styles.panelHeader}>
                <Text style={styles.panelTitle}>{t('kyc.emergency_contact', 'SECONDARY CONTACT').toUpperCase()}</Text>
                <Ionicons name="call-outline" size={16} color={COLORS.slate[300]} />
              </View>

              <View style={styles.phoneInputRow}>
                <View style={{ flex: 1 }}>
                  <Input
                    label={t('kyc.mobile', 'ALTERNATIVE PHONE').toUpperCase()}
                    value={form.alternativePhone}
                    onChangeText={(v: string) => updateForm({ alternativePhone: v, altOtpVerified: false })}
                    placeholder="Secondary contact number"
                    keyboardType="phone-pad"
                    maxLength={10}
                    editable={!form.altOtpVerified}
                    error={errors.alternativePhone}
                    containerStyle={{ marginBottom: 0 }} // Remove margin so it doesn't affect row alignment
                  />
                </View>
                <TouchableOpacity 
                  style={[
                    styles.otpBtn, 
                    form.altOtpVerified && styles.otpBtnSuccess, 
                    (isSendingOtp || isVerifyingOtp) && styles.otpBtnDisabled,
                    { marginTop: vs(24) } // Aligns button center with the Input box center (Label 18 + offset 6)
                  ]} 
                  onPress={handleSendOtp}
                  disabled={form.altOtpVerified || isSendingOtp || isVerifyingOtp || form.alternativePhone.length !== 10}
                >
                  {isSendingOtp ? (
                    <ActivityIndicator size="small" color={COLORS.primary} />
                  ) : (
                    <Text style={styles.otpBtnText}>{form.altOtpVerified ? t('kyc.status_verified', 'VERIFIED').toUpperCase() : t('kyc.send_otp', 'GET OTP').toUpperCase()}</Text>
                  )}
                </TouchableOpacity>
              </View>
              {form.alternativePhone.length === 10 && !form.altOtpVerified && (
                <Text style={styles.helperText}>Tap GET OTP to verify this number</Text>
              )}
            </View>



            {/* GEOLOCATION PROTOCOL */}
            <LocationPicker
              initialAddress={memoizedAddress}
              onAddressChange={handleAddressChange}
              errorPincode={errors.pincode}
              errorAddress={errors.address}
              errorCity={errors.city}
              errorState={errors.state}
            />

            <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
              <TouchableOpacity
                style={[styles.primaryCTA, !isFormValid && styles.primaryCTADisabled]}
                onPress={handleSave}
                onPressIn={onPressIn}
                onPressOut={onPressOut}
                disabled={saveState === 'loading'}
                activeOpacity={1}
              >
                <LinearGradient
                  colors={!isFormValid ? ['#E2E8F0', '#CBD5E1'] : saveState === 'error' ? ['#EF4444', '#B91C1C'] : ['#1800ad', '#2563EB']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.ctaGradient}
                >
                  {saveState === 'loading' ? (
                    <ActivityIndicator color="#FFF" />
                  ) : (
                    <>
                      <Text style={styles.ctaText}>{t('kyc.save_personal', 'SAVE & CONTINUE').toUpperCase()}</Text>
                      <Ionicons name="arrow-forward-circle" size={22} color="#FFF" />
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </Animated.View>

            <View style={styles.footerInfo}>
               <Ionicons name="shield-checkmark" size={12} color={COLORS.slate[300]} />
               <Text style={styles.footerText}>ENCRYPTED END-TO-END CONNECTION</Text>
            </View>
          </View>
        </Animated.View>
      </ScrollView>

      {/* OTP MODAL */}
      <Modal visible={isOtpModalVisible} transparent animationType="fade" onRequestClose={() => setIsOtpModalVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.otpModal}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>VERIFY NUMBER</Text>
                <TouchableOpacity onPress={() => setIsOtpModalVisible(false)}>
                  <Ionicons name="close" size={24} color={COLORS.slate[400]} />
                </TouchableOpacity>
              </View>
              <Text style={styles.modalSub}>Enter the 6-digit code to verify {form.alternativePhone}</Text>

              <View style={styles.otpInputRow}>
                {altOtp.map((digit: string, i: number) => (
                  <TextInput
                    key={i}
                    ref={(ref: any) => { otpInputs.current[i] = ref; }}
                    style={styles.modalOtpInput}
                    keyboardType="number-pad"
                    maxLength={1}
                    value={digit}
                    onChangeText={(text: string) => handleOtpChange(text, i)}
                    onKeyPress={({ nativeEvent }: { nativeEvent: any }) => {
                      if (nativeEvent.key === 'Backspace' && !digit && i > 0) {
                        otpInputs.current[i - 1]?.focus();
                      }
                    }}
                  />
                ))}
              </View>
              {otpError ? (
                <Text style={styles.otpErrorText}>{otpError}</Text>
              ) : null}

              <TouchableOpacity
                style={[styles.verifyBtn, isVerifyingOtp && styles.verifyBtnDisabled]}
                onPress={handleVerifyOtp}
                disabled={isVerifyingOtp || altOtp.join('').length !== ALT_OTP_LENGTH}
              >
                {isVerifyingOtp ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.verifyBtnText}>CONFIRM & VERIFY</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity style={styles.resendLink} onPress={handleSendOtp} disabled={isSendingOtp}>
                <Text style={styles.resendLinkText}>Resend Code</Text>
              </TouchableOpacity>
            </View>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  heroSection: { minHeight: vs(280), backgroundColor: '#1800ad', borderBottomLeftRadius: RADIUS.xl, borderBottomRightRadius: RADIUS.xl, overflow: 'hidden', paddingBottom: vs(20) },
  heroContent: { flex: 1, paddingHorizontal: SPACING.l },
  heroHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: SPACING.m },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center' },
  securityTag: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(16, 185, 129, 0.1)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  securityText: { fontSize: 9, fontWeight: '900', color: '#10B981', letterSpacing: 1 },
  
  heroBody: { marginTop: vs(25) },
  avatarStack: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  mainAvatar: { width: 70, height: 70, borderRadius: 35, backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 2, borderColor: 'rgba(255,255,255,0.2)', padding: 2 },
  avatarImg: { flex: 1, borderRadius: 35 },
  avatarPlaceholder: { flex: 1, borderRadius: 35, backgroundColor: '#1E293B', justifyContent: 'center', alignItems: 'center' },
  avatarStatus: { position: 'absolute', bottom: -2, right: -2, width: 24, height: 24, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#0F172A' },
  
  heroInfo: { flex: 1 },
  heroTitle: { fontSize: 20, fontWeight: '900', color: '#FFF' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  statusLabel: { fontSize: 10, fontWeight: '900', color: 'rgba(255,255,255,0.5)' },
  statusValue: { fontSize: 10, fontWeight: '900', color: '#4ADE80' },
  syncText: { fontSize: 10, color: 'rgba(255,255,255,0.4)', fontWeight: '600' },

  progressContainer: { marginTop: vs(20) },
  progressLabelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  progressLabel: { fontSize: 9, fontWeight: '900', color: 'rgba(255,255,255,0.8)', letterSpacing: 1 },
  progressValue: { fontSize: 11, fontWeight: '900', color: '#FFF' },
  progressBarBase: { height: 6, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 3, overflow: 'hidden' },
  progressBarFill: { height: '100%', backgroundColor: '#FFF', borderRadius: 3 },

  scrollContent: { paddingBottom: vs(100) },
  contentWrapper: { paddingHorizontal: SPACING.l, marginTop: vs(20) },

  mattePanel: { backgroundColor: '#FFF', borderRadius: RADIUS.xl, padding: SPACING.l, marginBottom: SPACING.m, ...SHADOWS.soft, borderWidth: 1, borderColor: '#EDF2F7' },
  panelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.l },
  panelTitle: { fontSize: 11, fontWeight: '900', color: COLORS.slate[500], letterSpacing: 1.5 },

  gridRow: { flexDirection: 'row' },
  inputMicroLabel: { fontSize: 9, fontWeight: '900', color: COLORS.slate[400], marginBottom: 8, letterSpacing: 1 },
  genderGrid: { flexDirection: 'row', gap: 8 },
  genderGridError: {},
  genderBox: { flex: 1, height: 48, borderRadius: RADIUS.md, backgroundColor: COLORS.slate[50], justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#EDF2F7' },
  genderBoxActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  genderBoxError: { borderColor: '#EF4444' },
  genderBoxText: { fontWeight: '900', color: COLORS.slate[400], fontSize: 12 },
  genderBoxTextActive: { color: '#FFF' },
  bloodGrid: { gap: 8, paddingBottom: 5 },
  bloodBox: { width: 50, height: 48, borderRadius: RADIUS.md, backgroundColor: COLORS.slate[50], justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#EDF2F7' },
  bloodBoxActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  bloodBoxError: { borderColor: '#EF4444' },
  bloodBoxText: { fontWeight: '900', color: COLORS.slate[400], fontSize: 12 },
  bloodBoxTextActive: { color: '#FFF' },
  fieldErrorText: { fontSize: 11, color: '#EF4444', marginTop: 6, marginLeft: 4, fontWeight: '600' },
  readOnlyInput: { color: COLORS.slate[500], backgroundColor: 'transparent' },
  calculatedBox: {
    height: vs(56),
    borderRadius: RADIUS.lg,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    paddingHorizontal: ms(16),
  },
  calculatedText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.slate[500],
  },
  mainAvatarError: { borderColor: '#EF4444' },

  primaryCTA: { height: 64, borderRadius: RADIUS.xl, overflow: 'hidden', marginTop: SPACING.l, ...SHADOWS.medium },
  primaryCTADisabled: { opacity: 0.6 },
  ctaGradient: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  ctaText: { color: '#FFF', fontWeight: '900', fontSize: 15, letterSpacing: 1 },

  footerInfo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: SPACING.xl },
  footerText: { fontSize: 9, color: COLORS.slate[400], fontWeight: '800', letterSpacing: 1 },
  
  phoneInputRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  otpBtn: { height: 48, paddingHorizontal: 16, backgroundColor: 'rgba(24, 0, 173, 0.05)', borderRadius: RADIUS.md, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#EDF2F7' },
  otpBtnSuccess: { backgroundColor: '#10B981', borderColor: '#10B981' },
  otpBtnText: { fontSize: 10, fontWeight: '900', color: COLORS.primary, letterSpacing: 1 },
  otpBtnDisabled: { opacity: 0.5 },
  helperText: { fontSize: 10, color: COLORS.slate[400], marginTop: 8, fontStyle: 'italic' },
  
  // Modal Styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  otpModal: { backgroundColor: '#FFF', borderRadius: RADIUS.xl, padding: SPACING.xl, width: '100%', maxWidth: 400, ...SHADOWS.high },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.m },
  modalTitle: { fontSize: 13, fontWeight: '900', color: COLORS.slate[600], letterSpacing: 1 },
  modalSub: { fontSize: 12, color: COLORS.slate[400], marginBottom: SPACING.l, lineHeight: 18 },
  otpInputRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 6, marginBottom: SPACING.l },
  modalOtpInput: { flex: 1, height: 52, borderRadius: RADIUS.md, backgroundColor: COLORS.slate[50], borderWidth: 1.5, borderColor: '#EDF2F7', fontSize: 18, fontWeight: '900', textAlign: 'center', color: COLORS.primary, paddingHorizontal: 0 },
  otpErrorText: { fontSize: 11, color: '#EF4444', textAlign: 'center', marginBottom: SPACING.m, fontWeight: '700' },
  verifyBtn: { height: 54, borderRadius: RADIUS.md, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', ...SHADOWS.medium },
  verifyBtnDisabled: { backgroundColor: COLORS.slate[300] },
  verifyBtnText: { color: '#FFF', fontWeight: '900', fontSize: 14, letterSpacing: 1 },
  resendLink: { marginTop: SPACING.l, alignItems: 'center' },
  resendLinkText: { fontSize: 12, color: COLORS.primary, fontWeight: '700' },
});

export default memo(KYCPersonalScreen);
