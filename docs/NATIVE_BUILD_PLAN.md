# Capacitor Native Mobil Paketleme Planı (iOS & Android)

> **Task:** T-0153 | **Config:** `capacitor.config.ts`

## 1. Neden Capacitor Sarmalayıcı?
LangRoom PWA olarak tüm mobil tarayıcılarda çalışır; ancak iOS Safari'nin arka plan sesli oda (LiveKit) ve kilit ekranı çağrı zili (VoIP Push / CallKit) kısıtlamalarını aşmak için Capacitor native kabuğu hazırlanmıştır.

## 2. Kurulum ve Derleme Adımları
```bash
npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android @capacitor/push-notifications
npx cap add ios
npx cap add android
npx cap sync
```

## 3. Native Yetenekler
- **iOS:**
  - `Background Modes`: Audio, AirPlay, Voice over IP.
  - `PushKit` + `CallKit` entegrasyonu ile `POST /api/calls` tetiklendiğinde kilit ekranında gerçek telefon zili açılır.
  - `NSMicrophoneUsageDescription` & `NSCameraUsageDescription` Info.plist izinleri.
- **Android:**
  - `FCM High-Priority Data Message` + `ConnectionService` tam ekran gelen çağrı ekranı.
  - `FOREGROUND_SERVICE_MICROPHONE` izni ile Speaking Club arka planda kesintisiz devam eder.
