import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database.types";
import { getSupabasePublishableKey, getSupabaseUrl } from "@/lib/supabase/env";

/**
 * Creates a Supabase client for Client Components (fail-closed if env vars missing).
 */
export function createClient() {
  const supabaseUrl = getSupabaseUrl();
  const supabaseKey = getSupabasePublishableKey();

  if (!supabaseUrl || !supabaseKey) {
    throw new Error("Supabase URL veya Publishable Key tanımlı değil.");
  }

  return createBrowserClient<Database>(supabaseUrl, supabaseKey);
}
