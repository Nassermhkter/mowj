import { createClient } from "@supabase/supabase-js";

const configuredUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const configuredKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

/**
 * Never let missing deployment configuration crash the entire React bundle at
 * module evaluation time. Public storefront can still render its bundled
 * showroom fallback; authenticated/database actions will fail visibly instead
 * of leaving every visitor with a blank page.
 */
export const isSupabaseConfigured = Boolean(configuredUrl && configuredKey);

const url = configuredUrl || "https://missing-supabase-config.invalid";
const key = configuredKey || "missing-public-key";

if (!isSupabaseConfigured && typeof window !== "undefined") {
  console.error(
    "[Startup] Supabase environment is missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in Vercel Production and redeploy.",
  );
}

export const supabase = createClient(url, key, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: "pkce",
  },
});
