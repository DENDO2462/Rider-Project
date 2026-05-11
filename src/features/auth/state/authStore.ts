/**
 * Auth store — holds the in-memory user + JWT pair.
 * Tokens are persisted in expo-secure-store (iOS Keychain / Android Keystore).
 *
 * Flow:
 *   setAuth()     → called after login/verify — persists + opens socket
 *   setTokens()   → called after silent refresh — persists + re-handshakes socket
 *   logout()      → wipes store, SecureStore, socket
 *   initialize()  → called on app launch — re-hydrates from SecureStore
 */
import { create } from 'zustand';

import { secureTokenStore, type TokenBundle } from '@/services/storage/secureTokenStore';
import socketClient from '@/services/socket/socketClient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { registerForPushNotifications } from '@/services/notifications/push';

const PURGE_KEYS = [
  '@rider_name', '@profile_image', '@kyc_profile_photo',
  '@personal_data', '@bank_data', '@order_stats',
  '@wallet_balance', '@seconds_online',
  // NOTE: '@kyc_skipped' is intentionally NOT purged here. If the rider
  // chose Skip on /kyc/pending we want that override to survive the
  // background-401-driven logouts the local-only token can trigger,
  // otherwise they get bounced to /login between screens.
];

export interface User {
  id: string;
  phone: string;
  name?: string | null;
  profileImage?: string | null;
  isKycComplete?: boolean;
  consentAccepted?: boolean;
}

export interface AuthSetPayload {
  token: string;             // access token
  refreshToken: string;      // refresh token
  expiresIn: number;         // seconds until access expires
  refreshExpiresIn: number;  // seconds until refresh expires
  user: User;
}

interface AuthState {
  token: string | null;
  refreshToken: string | null;
  accessTokenExpiresAt: number | null;
  user: User | null;
  isAuthenticated: boolean;
  isHydrating: boolean;

  setAuth: (payload: AuthSetPayload) => Promise<void>;
  setTokens: (args: {
    token: string;
    refreshToken: string;
    expiresIn: number;
    refreshExpiresIn: number;
  }) => Promise<void>;
  logout: () => Promise<void>;
  initialize: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()((set) => ({
  token: null,
  refreshToken: null,
  accessTokenExpiresAt: null,
  user: null,
  isAuthenticated: false,
  isHydrating: true,

  setAuth: async (payload) => {
    const now = Date.now();
    const bundle: TokenBundle = {
      accessToken: payload.token,
      refreshToken: payload.refreshToken,
      accessTokenExpiresAt: now + payload.expiresIn * 1000,
      refreshTokenExpiresAt: now + payload.refreshExpiresIn * 1000,
    };
    await secureTokenStore.save(bundle);
    
    // Persist user object
    await AsyncStorage.setItem('@auth_user', JSON.stringify(payload.user));

    set({
      token: bundle.accessToken,
      refreshToken: bundle.refreshToken,
      accessTokenExpiresAt: bundle.accessTokenExpiresAt,
      user: payload.user,
      isAuthenticated: true,
    });
    // Open the realtime channel with the fresh access token
    socketClient.connect(bundle.accessToken);
    // Register device push token — best-effort, never blocks
    void registerForPushNotifications();
  },

  setTokens: async ({ token, refreshToken, expiresIn, refreshExpiresIn }) => {
    const now = Date.now();
    const bundle: TokenBundle = {
      accessToken: token,
      refreshToken,
      accessTokenExpiresAt: now + expiresIn * 1000,
      refreshTokenExpiresAt: now + refreshExpiresIn * 1000,
    };
    await secureTokenStore.save(bundle);
    set({
      token: bundle.accessToken,
      refreshToken: bundle.refreshToken,
      accessTokenExpiresAt: bundle.accessTokenExpiresAt,
    });
    // Re-handshake socket with the rotated access token
    socketClient.refreshAuthToken(bundle.accessToken);
  },

  logout: async () => {
    socketClient.disconnect();
    await secureTokenStore.clear();
    try {
      await AsyncStorage.multiRemove([...PURGE_KEYS, '@auth_user']);
    } catch {
      /* best-effort */
    }
    set({
      token: null,
      refreshToken: null,
      accessTokenExpiresAt: null,
      user: null,
      isAuthenticated: false,
    });
  },

  initialize: async () => {
    try {
      const bundle = await secureTokenStore.load();
      if (!bundle) {
        set({ isHydrating: false });
        return;
      }
      // If the refresh token is already expired, force a fresh login
      if (Date.now() >= bundle.refreshTokenExpiresAt) {
        await secureTokenStore.clear();
        set({ isHydrating: false });
        return;
      }

      // Rehydrate user object
      let user = null;
      try {
        const userJson = await AsyncStorage.getItem('@auth_user');
        if (userJson) user = JSON.parse(userJson);
      } catch (e) {
        console.error('Failed to rehydrate user', e);
      }

      set({
        token: bundle.accessToken,
        refreshToken: bundle.refreshToken,
        accessTokenExpiresAt: bundle.accessTokenExpiresAt,
        user,
        isAuthenticated: true,
        isHydrating: false,
      });
      // Re-open the realtime channel
      socketClient.connect(bundle.accessToken);
      // Re-register push token on cold start
      void registerForPushNotifications();
    } catch {
      set({ isHydrating: false });
    }
  },
}));

export const authSnapshot = () => useAuthStore.getState();
