#!/usr/bin/env node
/**
 * Fails fast when a production deployment is missing required environment.
 * Usage: npm run verify:env
 */

const required = [
  ["NEXT_PUBLIC_SUPABASE_URL", (value) => /^https:\/\/.+\.supabase\.co\/?$/.test(value) || /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(value)],
  ["NEXT_PUBLIC_SUPABASE_ANON_KEY", (value) => value.length > 20],
  ["SUPABASE_SERVICE_ROLE_KEY", (value) => value.length > 20],
  ["NEXT_PUBLIC_APP_URL", (value) => /^https?:\/\//.test(value)],
];

const optional = [
  ["LIVEKIT_API_KEY"],
  ["LIVEKIT_API_SECRET"],
  ["NEXT_PUBLIC_LIVEKIT_URL", (value) => /^wss?:\/\//.test(value)],
];

const isProduction = process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production";

if (process.env.NEXT_PUBLIC_DEMO_MODE === "true" && isProduction) {
  console.error("❌ NEXT_PUBLIC_DEMO_MODE production ortamında açık olamaz.");
  process.exit(1);
}

let failed = false;

for (const [name, validate] of required) {
  const value = process.env[name];
  if (!value) {
    console.error(`❌ Eksik zorunlu değişken: ${name}`);
    failed = true;
    continue;
  }
  if (validate && !validate(value)) {
    console.error(`❌ Geçersiz değer: ${name}`);
    failed = true;
  }
}

for (const [name, validate] of optional) {
  const value = process.env[name];
  if (!value) {
    console.warn(`⚠️  Opsiyonel değişken boş (LiveKit özellikleri kapalı): ${name}`);
    continue;
  }
  if (validate && !validate(value)) {
    console.error(`❌ Geçersiz değer: ${name}`);
    failed = true;
  }
}

if (failed) {
  console.error("\nDeploy durduruldu. .env.example ve docs/DEPLOYMENT.md dosyalarına bakın.");
  process.exit(1);
}

console.log("✅ Ortam değişkenleri doğrulandı.");
