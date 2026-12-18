// Small helpers shared by the Vercel functions in /api (Web Request/Response signature).

export class HttpError extends Error {
  constructor(public status: number, public code: string) { super(code); }
}

export function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new HttpError(500, `missing_env_${name}`);
  return v;
}

// The Android app runs at https://localhost, the iOS app at capacitor://localhost.
function allowedOrigin(origin: string | null): string | null {
  if (!origin) return null;
  const list = ["capacitor://localhost", "https://localhost", "http://localhost", "ionic://localhost",
    process.env.SITE_URL || "", ...(process.env.ALLOWED_ORIGINS || "").split(",")].map(s => s.trim().replace(/\/$/, "")).filter(Boolean);
  if (list.includes(origin) || /^http:\/\/localhost:\d+$/.test(origin) || /^http:\/\/127\.0\.0\.1:\d+$/.test(origin)) return origin;
  return null;
}

function withCors(req: Request, res: Response): Response {
  const o = allowedOrigin(req.headers.get("origin"));
  if (o) {
    res.headers.set("Access-Control-Allow-Origin", o);
    res.headers.set("Vary", "Origin");
    res.headers.set("Access-Control-Allow-Headers", "authorization, content-type");
    res.headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.headers.set("Access-Control-Max-Age", "600");
  }
  return res;
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });
}

export function redirect(location: string, headers: Record<string, string> = {}): Response {
  return new Response(null, { status: 302, headers: { location, "cache-control": "no-store", ...headers } });
}

// Wraps a handler: CORS for the native apps, and errors turned into { error: code } JSON.
export function route(fn: (req: Request) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    try { return withCors(req, await fn(req)); }
    catch (e) {
      if (e instanceof HttpError) return withCors(req, json({ error: e.code }, e.status));
      console.error(e);
      return withCors(req, json({ error: "server_error" }, 500));
    }
  };
}

export const preflight = async (req: Request) => withCors(req, new Response(null, { status: 204 }));

export function cookie(req: Request, name: string): string | null {
  const m = new RegExp(`(?:^|;\\s*)${name}=([^;]*)`).exec(req.headers.get("cookie") || "");
  return m ? decodeURIComponent(m[1]) : null;
}

export async function body<T = Record<string, unknown>>(req: Request): Promise<T> {
  try { return (await req.json()) as T; } catch { return {} as T; }
}
