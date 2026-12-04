const PLACEHOLDER_TOKENS = [
  "your-anon-key-here",
  "your-service-role-key-here",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.dummy",
  "dummy",
  "invalid-anon-key",
];

export function isRealSupabaseKey(val: string | undefined | null): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  if (trimmed.length < 20) return false;
  return !PLACEHOLDER_TOKENS.some((token) => trimmed.includes(token));
}

export function getSupabaseUrl(): string {
  const pubUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (pubUrl) return pubUrl;
  const serverUrl = process.env.SUPABASE_URL?.trim();
  return serverUrl || "";
}

export function getSupabasePublishableKey(): string {
  const pubKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (isRealSupabaseKey(pubKey)) return pubKey!;

  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (isRealSupabaseKey(anonKey)) return anonKey!;

  const serverPubKey = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  if (isRealSupabaseKey(serverPubKey)) return serverPubKey!;

  return pubKey || anonKey || serverPubKey || "";
}

export function getSupabaseSecretKey(): string {
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  if (isRealSupabaseKey(secretKey)) return secretKey!;

  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (isRealSupabaseKey(serviceRole)) return serviceRole!;

  return secretKey || serviceRole || "";
}

export function isSupabaseConfigured(): boolean {
  const url = getSupabaseUrl();
  if (!url.startsWith("http://") && !url.startsWith("https://")) return false;
  return isRealSupabaseKey(getSupabasePublishableKey());
}

export function hasSupabaseSecretKey(): boolean {
  return isRealSupabaseKey(getSupabaseSecretKey());
}
