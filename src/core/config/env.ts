/**
 * Environment-driven configuration. Reads from `expo-constants.expoConfig.extra`
 * which is populated by the `extra` block in `app.json` (per-env via EAS).
 *
 * Driver-service runs on port 5003 in dev, realtime-service on 5004.
 * In prod everything is fronted by nginx at https://api.cravix.in.
 */
import Constants from 'expo-constants';

interface ExpoExtra {
  apiUrl?: string;
  socketUrl?: string;
  isProd?: boolean;
  googleMapsKey?: string;
}

const extra: ExpoExtra =
  (Constants.expoConfig?.extra as ExpoExtra | undefined) ??
  ((Constants.manifest2 as unknown as { extra?: ExpoExtra } | undefined)?.extra ?? {});

const isDev = __DEV__;

export const ENV = {
  // driver-service REST endpoint
  API_URL: extra.apiUrl ?? (isDev ? 'http://localhost:5003' : 'https://api.cravix.in'),
  // realtime-service Socket.IO endpoint
  SOCKET_URL: extra.socketUrl ?? (isDev ? 'http://localhost:5004' : 'https://api.cravix.in'),
  IS_PROD: extra.isProd ?? !isDev,
  VERSION: Constants.expoConfig?.version ?? '1.0.0',
  GOOGLE_MAPS_KEY: extra.googleMapsKey ?? '',
} as const;
