// Calls to our own /api functions with the user's access token.
import { supabase } from "./supabase";
import { API_BASE } from "./platform";

export class ApiError extends Error {
  constructor(public status: number, public code: string) { super(code); }
}

export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (init.auth !== false && supabase) {
    const { data } = await supabase.auth.getSession();
    if (data.session) headers.authorization = `Bearer ${data.session.access_token}`;
  }
  let res: Response;
  try {
    res = await fetch(API_BASE + path, { method: init.method || "POST", headers, body: init.body === undefined ? undefined : JSON.stringify(init.body), credentials: "same-origin" });
  } catch { throw new ApiError(0, "network"); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error || `http_${res.status}`);
  return data as T;
}
