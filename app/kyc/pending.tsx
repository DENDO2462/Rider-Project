import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COLORS, SHADOWS, RADIUS, SPACING } from '@/shared/theme';
import { useAuthStore } from '@/features/auth/state/authStore';
import { Alert } from 'react-native';

export default function KycPendingScreen() {
  const router = useRouter();
  const scaleAnim = React.useRef(new Animated.Value(0.8)).current;
  const opacityAnim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    Animated.parallel([
      Animated.spring(scaleAnim, { toValue: 1, friction: 8, useNativeDriver: true }),
      Animated.timing(opacityAnim, { toValue: 1, duration: 800, useNativeDriver: true })
    ]).start();
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <LinearGradient
        colors={['#F8FAFC', '#F1F5F9']}
        style={StyleSheet.absoluteFillObject}
      />

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.content}>
          <Animated.View style={[styles.iconBox, { opacity: opacityAnim, transform: [{ scale: scaleAnim }] }]}>
            <LinearGradient
              colors={['#1800ad', '#2563EB']}
              style={styles.iconGradient}
            >
              <MaterialCommunityIcons name="clock-check-outline" size={60} color="#FFF" />
            </LinearGradient>

            {/* Pulsing rings decoration */}
            <View style={styles.ring1} />
            <View style={styles.ring2} />
          </Animated.View>

          <Text style={styles.title}>Verification Under Review</Text>
          <Text style={styles.subtitle}>
            Great job! You've submitted all the required documents. Our team is now validating your proofs.
          </Text>

          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.bullet}>
                <Ionicons name="time-outline" size={18} color="#1800ad" />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>Estimated Waiting Time</Text>
                <Text style={styles.rowSub}>Typically takes around 24 hours</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.row}>
              <View style={styles.bullet}>
                <Ionicons name="notifications-outline" size={18} color="#1800ad" />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>Push Notifications</Text>
                <Text style={styles.rowSub}>We'll alert you once it's verified</Text>
              </View>
            </View>
          </View>

          <View style={styles.tipsBox}>
            <Text style={styles.tipsTitle}>What's next?</Text>
            <Text style={styles.tipsText}>
              • Keep your notifications ON{"\n"}
              • Check your email for any updates{"\n"}
              • You can close the app for now
            </Text>
          </View>
        </View>

        <View style={styles.footerRow}>
          <TouchableOpacity
            style={styles.skipButton}
            onPress={() => {
              Alert.alert(
                "Skip admin verification?",
                "This will bypass the verification wait and take you straight into the app. For testing only.",
                [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Skip",
                    onPress: async () => {
                      // Local override read by useDutyGate / SplashScreen so
                      // the app treats this rider as if the admin had marked
                      // their kycStatus = 'verified'.
                      await AsyncStorage.setItem('@kyc_skipped', 'true');
                      router.replace('/(tabs)/home');
                    }
                  }
                ]
              );
            }}
          >
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.linkButton}
            onPress={() => {
              Alert.alert(
                "Log Out?",
                "Are you sure you want to log out?",
                [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Log Out",
                    style: "destructive",
                    onPress: async () => {
                      await useAuthStore.getState().logout();
                      router.replace('/login');
                    }
                  }
                ]
              );
            }}
          >
            <Text style={styles.linkText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: 30,
    paddingBottom: 20,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20, // Moved lower
  },
  iconBox: {
    width: 120,
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 40,
    position: 'relative',
  },
  iconGradient: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
    ...SHADOWS.medium,
  },
  ring1: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 1,
    borderColor: 'rgba(24, 0, 173, 0.1)',
  },
  ring2: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 1,
    borderColor: 'rgba(24, 0, 173, 0.05)',
  },
  title: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 16,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 15,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 24,
    fontWeight: '600',
    marginBottom: 40,
  },
  card: {
    width: '100%',
    backgroundColor: '#FFF',
    borderRadius: 24,
    padding: 24,
    ...SHADOWS.soft,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    marginBottom: 30,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bullet: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(24, 0, 173, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 2,
  },
  rowSub: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 20,
  },
  tipsBox: {
    width: '100%',
    padding: 20,
    backgroundColor: 'rgba(24, 0, 173, 0.03)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(24, 0, 173, 0.05)',
  },
  tipsTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#1800ad',
    marginBottom: 10,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  tipsText: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 22,
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  linkButton: {
    padding: 10,
  },
  linkText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  skipButton: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(24, 0, 173, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(24, 0, 173, 0.18)',
  },
  skipText: {
    color: '#1800ad',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
});
