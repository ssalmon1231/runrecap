// Strava tokens are encrypted at rest (AES-256-GCM); OAuth state is signed (HMAC-SHA256). Key: TOKEN_ENCRYPTION_KEY (32 bytes hex).
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env, HttpError } from "./http.js";

function key(): Buffer {
  const k = Buffer.from(env("TOKEN_ENCRYPTION_KEY"), "hex");
  if (k.length !== 32) throw new HttpError(500, "bad_encryption_key");
  return k;
}

export function encrypt(text: string): string {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), enc.toString("base64url")].join(".");
}

export function decrypt(s: string): string {
  const [v, iv, tag, enc] = s.split(".");
  if (v !== "v1" || !iv || !tag || !enc) throw new HttpError(500, "bad_token_format");
  const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(enc, "base64url")), d.final()]).toString("utf8");
}

export interface OAuthState { n: string; u?: string; p: "web" | "native"; e: number }

const mac = (payload: string) => createHmac("sha256", key()).update("state." + payload).digest();

export function signState(s: OAuthState): string {
  const p = Buffer.from(JSON.stringify(s)).toString("base64url");
  return `${p}.${mac(p).toString("base64url")}`;
}

export function verifyState(raw: string | null): OAuthState {
  const [p, sig] = (raw || "").split(".");
  if (!p || !sig) throw new HttpError(400, "bad_state");
  const want = mac(p), got = Buffer.from(sig, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) throw new HttpError(400, "bad_state");
  const s = JSON.parse(Buffer.from(p, "base64url").toString("utf8")) as OAuthState;
  if (!s.e || s.e < Date.now()) throw new HttpError(400, "state_expired");
  return s;
}

export const nonce = () => randomBytes(16).toString("base64url");
