# Order alert sound

Drop an `order_alert.mp3` file in this folder to override the default
system alert tone played when a new order arrives. Recommended:

- 1–3 seconds long
- Mono / 128 kbps mp3
- Volume slightly louder than the system default

If `order_alert.mp3` is missing, the app falls back to the platform's
default notification tone via `expo-notifications`. Vibration and
haptic feedback are always triggered.
