// Supabase with the service role: only used on the server. Requests are tied to a user through their access token.
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { env, HttpError } from "./http.js";

let admin: SupabaseClient | null = null;

export function db(): SupabaseClient {
  admin ??= createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return admin;
}

export async function optionalUser(req: Request): Promise<User | null> {
  const m = /^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") || "");
  if (!m) return null;
  const { data, error } = await db().auth.getUser(m[1]);
  return error ? null : data.user;
}

export async function requireUser(req: Request): Promise<User> {
  const u = await optionalUser(req);
  if (!u) throw new HttpError(401, "unauthorized");
  return u;
}

// Throws on a database error, so callers do not silently continue.
export function must<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) { console.error(r.error); throw new HttpError(500, "db_error"); }
  return r.data;
}
