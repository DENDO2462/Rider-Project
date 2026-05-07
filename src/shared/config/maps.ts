/**
 * Google Maps configuration.
 *
 * The key is read from ENV (which reads from .env EXPO_PUBLIC_GOOGLE_MAPS_KEY
 * first, then app.json extra.googleMapsKey as a fallback).
 *
 * Enable these APIs in your Google Cloud project:
 *   - Maps SDK for Android
 *   - Maps SDK for iOS
 *   - Directions API   (turn-by-turn navigation)
 *   - Geocoding API    (address → coordinates)
 *   - Places API       (optional — autocomplete search)
 *
 * Get your key: https://console.cloud.google.com/apis/credentials
 * Restrict the key to your app's bundle ID (com.cravix.rider) in production.
 */
import { ENV } from '@/core/config/env';

export const GOOGLE_MAPS_API_KEY = ENV.GOOGLE_MAPS_KEY;
