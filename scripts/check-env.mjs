#!/usr/bin/env node
/**
 * Fails fast when a production deployment is missing required environment.
 * Supports both modern Supabase Publishable/Secret keys and legacy Anon/Service Role keys.
 * Usage: npm run verify:env
 */

const isProduction = process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production";

if (process.env.NEXT_PUBLIC_DEMO_MODE === "true" && isProduction) {
  console.error("❌ NEXT_PUBLIC_DEMO_MODE production ortamında açık olamaz.");
  process.exit(1);
}

let failed = false;

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const isProdEnv = process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production";
const isValidProdUrl = /^https:\/\/.+\.supabase\.co\/?$/.test(supabaseUrl || "");
const isValidLocalUrl = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(supabaseUrl || "");
if (!supabaseUrl || (isProdEnv ? !isValidProdUrl : !isValidProdUrl && !isValidLocalUrl)) {
  console.error("❌ Eksik veya geçersiz değişken: NEXT_PUBLIC_SUPABASE_URL");
  failed = true;
}

const pubKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY;
if (!pubKey || pubKey.length <= 20) {
  console.error("❌ Eksik veya geçersiz değişken: NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY / NEXT_PUBLIC_SUPABASE_ANON_KEY");
  failed = true;
}

const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!secretKey || secretKey.length <= 20) {
  console.error("❌ Eksik veya geçersiz değişken: SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY");
  failed = true;
}

const appUrl = process.env.NEXT_PUBLIC_APP_URL;
if (!appUrl || !/^https?:\/\//.test(appUrl)) {
  console.error("❌ Eksik veya geçersiz değişken: NEXT_PUBLIC_APP_URL");
  failed = true;
}

const optional = [
  ["LIVEKIT_API_KEY"],
  ["LIVEKIT_API_SECRET"],
  ["NEXT_PUBLIC_LIVEKIT_URL", (value) => /^wss?:\/\//.test(value)],
];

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
