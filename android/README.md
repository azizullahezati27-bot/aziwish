# AZi Gaop Offline Android prototype

This is the first native Android prototype for nearby, internet-independent text messaging.

## Current scope
- Android native app (minimum Android 7.0 / API 24).
- Nearby Connections with the P2P_CLUSTER strategy.
- Bluetooth and peer-to-peer Wi-Fi transports managed by Google Play services.
- Nearby device discovery, direct connection, and UTF-8 text messages.
- No SIM card or mobile-data connection is required for a direct nearby session. Turn on Bluetooth and Wi-Fi on both phones and grant Nearby Devices permissions.

## Important limits
- This first milestone is direct nearby messaging, not a long-distance village network.
- It does not yet relay messages through multiple phones, persist an offline message queue, or implement voice/video calls.
- Nearby Connections requires compatible Android devices and Google Play services. Devices must be within practical radio range.
- Long-distance village coverage needs additional relay nodes / radio hardware and a separate network design. Do not advertise this prototype as unlimited-range communication.

## Build
The GitHub Actions workflow `.github/workflows/gaop-android.yml` builds a debug APK when Android files change or when manually dispatched. Download the artifact named `azi-gaop-offline-debug-apk` from the workflow run.

This is a debug build, not a Play Store release APK. It is not yet signed for production distribution.
