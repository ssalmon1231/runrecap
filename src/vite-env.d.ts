/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SITE_URL?: string;
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_API_BASE?: string;
  readonly VITE_APPLE_SIGNIN?: string;
  readonly VITE_TEMPLATES_URL?: string;
}
interface ImportMeta { readonly env: ImportMetaEnv }
