/**
 * Capacitor Native Wrapper Configuration (T-0153)
 * Wraps the deployed LangRoom Next.js PWA for iOS (APNs + CallKit) and Android (FCM + ConnectionService).
 */
const config = {
  appId: "com.langroom.app",
  appName: "LangRoom",
  webDir: "out",
  server: {
    url: process.env.NEXT_PUBLIC_APP_URL || "https://langroom.vercel.app",
    cleartext: false,
    allowNavigation: ["*.supabase.co", "*.livekit.cloud", "meet.google.com"],
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: "#0f172a",
      showSpinner: false,
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#4F46E5",
    },
  },
};

export default config;
