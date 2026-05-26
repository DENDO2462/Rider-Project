import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-safe-area-context';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import 'react-native-reanimated';
import { useEffect } from 'react';
import { useRouter } from 'expo-router';

import { AppProvider } from '@/core/providers/AppProvider';
import { ThemeProvider } from '@/core/providers/ThemeProvider';
import { useSettings } from '@/core/providers/SettingsContext';
import AppTour from '@/shared/components/feedback/AppTour';
import { usePushHandler, setPendingSocketOffer } from '@/services/notifications/pushHandler';
import socketClient from '@/services/socket/socketClient';
import '@/i18n';

function ThemedApp() {
  const { darkMode } = useSettings();

  // Handle FCM push notifications (background tap + cold-start tap)
  usePushHandler();

  // ── Global order:request listener ──────────────────────────────────────
  // When backend dispatches an order to this rider, automatically navigate
  // to the delivery request popup regardless of which screen is active.
  const router = useRouter();
  useEffect(() => {
    console.log('[layout] Registering order:request listener');
    const unsub = socketClient.on('order:request', (payload) => {
      console.log('[layout] Received order:request payload:', payload?.orderId);
      if (payload?.expired) {
        console.log('[layout] Payload expired, skipping');
        return;
      }
      
      // Store the offer in shared state so /delivery-request can pick it up on mount
      setPendingSocketOffer(payload);
      console.log('[layout] Navigating to /(orders)/delivery-request');
      router.push('/(orders)/delivery-request');
    });
    return () => {
      console.log('[layout] Unsubscribing order:request listener');
      unsub();
    };
  }, [router]);

  return (
    <ThemeProvider>
      <Stack screenOptions={{ headerShown: false, gestureEnabled: true }}>
        <Stack.Screen name="index" options={{ gestureEnabled: false }} />
        <Stack.Screen name="login" options={{ gestureEnabled: false }} />
        <Stack.Screen name="otp" />
        <Stack.Screen name="kyc" options={{ gestureEnabled: false }} />
        <Stack.Screen name="(tabs)" options={{ gestureEnabled: false }} />
        <Stack.Screen name="warning" />
        <Stack.Screen name="(orders)/instructions" options={{ presentation: 'modal' }} />
        <Stack.Screen name="heatmap" options={{ presentation: 'modal' }} />
        <Stack.Screen name="(wallet)/cashinhand" options={{ presentation: 'modal' }} />
        <Stack.Screen name="alerts" />
        <Stack.Screen name="incentives" options={{ presentation: 'card' }} />
        <Stack.Screen name="leaderboard" options={{ presentation: 'card' }} />
        <Stack.Screen name="operating-zones" options={{ presentation: 'card' }} />
        <Stack.Screen name="zone-change-success" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="(orders)/active-navigation" />
        <Stack.Screen name="(orders)/delivery-request" />
        <Stack.Screen name="(profile)/profile-details" options={{ presentation: 'card' }} />
        <Stack.Screen name="(profile)/digital-documents" options={{ presentation: 'card' }} />
        <Stack.Screen name="(profile)/vehicle-info" options={{ presentation: 'card' }} />
        <Stack.Screen name="(profile)/settings" options={{ presentation: 'card' }} />
        <Stack.Screen name="(wallet)/payment-history" options={{ presentation: 'card' }} />
        <Stack.Screen name="emergency-contacts" options={{ presentation: 'card' }} />
        <Stack.Screen name="(wallet)/bank-accounts" options={{ presentation: 'card' }} />
        <Stack.Screen name="(profile)/help-center" options={{ presentation: 'card' }} />
        <Stack.Screen name="(profile)/privacy-policy" options={{ presentation: 'card' }} />
        <Stack.Screen name="(profile)/terms-of-service" options={{ presentation: 'card' }} />
        <Stack.Screen name="(profile)/app-guide" options={{ presentation: 'card' }} />
      </Stack>
      <AppTour />
      <StatusBar style={darkMode ? 'light' : 'dark'} translucent />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <AppProvider>
      <ThemedApp />
    </AppProvider>
  );
}
