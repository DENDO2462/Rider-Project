/**
 * Platform-aware re-export of `react-native-maps` configured to render
 * Google Maps on both iOS and Android.
 *
 * IMPORTANT: every MapView in this codebase passes `provider={PROVIDER_GOOGLE}`,
 * which forces react-native-maps to use the native Google Maps SDK
 * (Maps SDK for Android / Maps SDK for iOS). This is the recommended way to
 * embed Google Maps in a React Native / Expo app -- the underlying tiles,
 * geocoding, and turn-by-turn rendering are all provided by Google.
 *
 * The Google Maps API key is wired in three places:
 *   - app.json -> ios.config.googleMapsApiKey
 *   - app.json -> android.config.googleMaps.apiKey
 *   - .env     -> EXPO_PUBLIC_GOOGLE_MAPS_KEY  (used by the Directions API
 *                 client in src/services/location/directions.ts)
 *
 * On native (iOS / Android) Metro resolves this file and we re-export the
 * real react-native-maps API.
 *
 * On web, Metro picks `MapView.web.tsx` (the `.web.tsx` extension wins) which
 * provides lightweight stubs so the bundler never hits the native-only
 * `codegenNativeCommands` import inside react-native-maps.
 */
export {
  Circle, default as MapView,
  Marker,
  Polyline, PROVIDER_DEFAULT, PROVIDER_GOOGLE
} from "react-native-maps";

