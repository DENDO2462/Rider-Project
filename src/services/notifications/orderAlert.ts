/**
 * Order-arrival audio + haptic feedback.
 *
 * Plays a short alert tone and vibrates the device whenever a new
 * `order:request` socket payload comes in.  Notifications are
 * intentionally not user-disable-able (see `SettingsContext`), so this
 * file unconditionally fires.
 *
 * Sound resolution order:
 *   1. Local asset at `assets/sounds/order_alert.mp3` if present
 *   2. Otherwise the default alert tone provided by `expo-notifications`
 *      (Android channel sound / iOS default)
 *
 * Vibration always fires regardless of audio outcome.
 */
import { Platform, Vibration } from 'react-native';
import { Audio, InterruptionModeAndroid, InterruptionModeIOS } from 'expo-av';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Haptics from 'expo-haptics';

const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

const VIBRATION_PATTERN_MS = Platform.OS === 'android'
  ? [0, 600, 250, 600, 250, 600] // wait, vibrate, pause, vibrate, ...
  : [0, 600, 250, 600];

let cachedSound: Audio.Sound | null = null;

async function getOrLoadSound(): Promise<Audio.Sound | null> {
  if (cachedSound) return cachedSound;
  try {
    // The `require` is wrapped in try because the asset may not ship in
    // every build (e.g. during early dev).  If it's missing, fall back to
    // the system notification tone path below.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const moduleRef = require('@/assets/sounds/order_alert.mp3');
    const { sound } = await Audio.Sound.createAsync(moduleRef, {
      shouldPlay: false,
      volume: 1.0,
    });
    cachedSound = sound;
    return cachedSound;
  } catch {
    return null;
  }
}

async function playLocalSound() {
  const sound = await getOrLoadSound();
  if (!sound) throw new Error('local sound unavailable');
  await sound.setPositionAsync(0);
  await sound.playAsync();
}

async function playFallbackSystemTone() {
  // ⚠️ SDK 53+ restriction: Local/Remote notifications have limited support in Expo Go on Android.
  if (Platform.OS === 'android' && isExpoGo) {
    if (__DEV__) console.info('[orderAlert] Skipping system tone (notification) in Expo Go on Android');
    return;
  }

  // Schedule an immediate local notification with the platform's default
  // tone — works without any bundled audio asset.
  const Notifications = require('expo-notifications');
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'New order request',
      body: 'A new delivery offer is waiting for you.',
      sound: 'default',
      priority: Notifications.AndroidNotificationPriority.MAX,
      vibrate: VIBRATION_PATTERN_MS as unknown as number[],
    },
    trigger: null,
  });
}

/**
 * Fire the full alert: sound + vibration + tactile haptic burst.
 */
export async function triggerOrderAlert(): Promise<void> {
  // 1. VIBRATION - Fire immediately and aggressively
  try { Vibration.vibrate(VIBRATION_PATTERN_MS); } catch { /* noop */ }
  try { void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch { /* noop */ }

  // 2. AUDIO - Configure for foreground ducking
  try {
    await Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      shouldDuckAndroid: true,
      staysActiveInBackground: true,
      interruptionModeAndroid: InterruptionModeAndroid.DoNotMix,
      interruptionModeIOS: InterruptionModeIOS.DoNotMix,
    });
  } catch { /* ignore */ }

  // 3. PLAYBACK - Try local first, then system
  try {
    await playLocalSound();
  } catch {
    // If local sound fails (missing asset), we use the system fallback.
    // On Android, we also try to play a system sound directly if possible.
    try { 
      await playFallbackSystemTone(); 
    } catch { /* swallow */ }
  }
}

/**
 * Stop any currently-playing alert audio.  Useful when the rider
 * accepts/rejects the offer before the loop finishes.
 */
export async function stopOrderAlert(): Promise<void> {
  try { Vibration.cancel(); } catch { /* noop */ }
  if (cachedSound) {
    try { await cachedSound.stopAsync(); } catch { /* noop */ }
  }
}
