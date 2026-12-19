// Web vs. Android/iOS (Capacitor). Native plugins load only inside the apps.
import { Capacitor } from "@capacitor/core";
import { MUSIC } from "../../config.js";

export const isNative = Capacitor.isNativePlatform();
export const platform = Capacitor.getPlatform(); // "web" | "android" | "ios"

export const SITE_URL = (import.meta.env.VITE_SITE_URL || "https://runrecap.site").replace(/\/$/, "");
// The apps call the live API; the web app calls its own origin (or VITE_API_BASE in dev).
export const API_BASE = isNative ? SITE_URL : (import.meta.env.VITE_API_BASE || "").replace(/\/$/, "");
// On the web the music sits next to /app/; the apps carry their own copy (scripts/copy-native.mjs).
export const MUSIC_URL = (isNative ? "./" : "../") + MUSIC.src;
export const NATIVE_CALLBACK = "runrecap://auth/callback";
export const authRedirect = () => (isNative ? NATIVE_CALLBACK : `${location.origin}${location.pathname.replace(/[^/]*$/, "")}`);

// OAuth must run in the system browser on phones (Google blocks embedded web views).
export async function openAuthUrl(url: string) {
  if (isNative) { const { Browser } = await import("@capacitor/browser"); await Browser.open({ url, presentationStyle: "popover" }); }
  else location.assign(url);
}

export async function closeAuthBrowser() {
  if (isNative) { const { Browser } = await import("@capacitor/browser"); await Browser.close().catch(() => {}); }
}

export async function onDeepLink(cb: (url: string) => void) {
  if (!isNative) return;
  const { App } = await import("@capacitor/app");
  App.addListener("appUrlOpen", e => cb(e.url));
}

export async function onResume(cb: () => void) {
  if (isNative) { const { App } = await import("@capacitor/app"); App.addListener("resume", cb); }
  else document.addEventListener("visibilitychange", () => { if (!document.hidden) cb(); });
}
