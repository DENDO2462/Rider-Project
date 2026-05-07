/**
 * Environment configuration.
 *
 * Priority order (first defined wins):
 *   1. EXPO_PUBLIC_* variables from .env  (loaded automatically by Expo Metro)
 *   2. app.json  extra block              (fallback / EAS build overrides)
 *   3. Hard-coded dev defaults            (last resort so the app always runs)
 *
 * .env is the recommended approach for local dev.
 * app.json extra is used for EAS Build / CI where .env is not checked in.
 *
 * NEVER put secrets in EXPO_PUBLIC_* — they are bundled into the JS and
 * visible to anyone who downloads the app.  These are all public config
 * values (URLs, non-secret API keys).
 */
import Constants from 'expo-constants';

interface ExpoExtra {
  apiUrl?: string;
  socketUrl?: string;
  isProd?: boolean;
  googleMapsKey?: string;
}

// app.json extra block (populated by EAS profiles or manual edit)
const extra: ExpoExtra =
  (Constants.expoConfig?.extra as ExpoExtra | undefined) ??
  ((Constants.manifest2 as unknown as { extra?: ExpoExtra } | undefined)?.extra ?? {});

const isDev = __DEV__;

export const ENV = {
  /**
   * driver-service REST base URL.
   * Dev:  http://localhost:5003  (direct to driver-service)
   * Prod: https://api.cravix.in  (via Nginx → driver-service:5003)
   */
  API_URL:
    process.env.EXPO_PUBLIC_API_URL ??
    extra.apiUrl ??
    (isDev ? 'http://localhost:5003' : 'https://api.cravix.in'),

  /**
   * realtime-service Socket.IO URL.
   * Dev:  http://localhost:5004  (direct to realtime-service)
   * Prod: https://api.cravix.in  (via Nginx → realtime-service:5004)
   */
  SOCKET_URL:
    process.env.EXPO_PUBLIC_SOCKET_URL ??
    extra.socketUrl ??
    (isDev ? 'http://localhost:5004' : 'https://api.cravix.in'),

  IS_PROD:
    (process.env.EXPO_PUBLIC_IS_PROD === 'true') ||
    extra.isProd ||
    !isDev,

  VERSION:
    process.env.EXPO_PUBLIC_APP_VERSION ??
    Constants.expoConfig?.version ??
    '1.0.0',

  /**
   * Google Maps API key.
   * Required for: Maps SDK (Android/iOS), Directions API, Geocoding API.
   * Get key from: https://console.cloud.google.com/apis/credentials
   * Also set this same key in app.json under:
   *   ios.config.googleMapsApiKey
   *   android.config.googleMaps.apiKey
   */
  GOOGLE_MAPS_KEY:
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY ??
    extra.googleMapsKey ??
    '',
} as const;
