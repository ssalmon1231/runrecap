// Supabase client for the browser / apps (anon key + the user's session). Null when not configured: guest mode.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase: SupabaseClient | null = url && key
  ? createClient(url, key, { auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "rr-auth" } })
  : null;

export const cloudEnabled = !!supabase;
export const appleEnabled = import.meta.env.VITE_APPLE_SIGNIN === "true";
