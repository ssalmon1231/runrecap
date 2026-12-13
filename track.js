// Anonymous usage counts with Umami (no cookies). Only event names and coarse settings are sent,
// such as the theme or how many sports a recap has. Never file contents, workout numbers, names or photos.
export function track(name, data) {
  try { window.umami?.track(name, data); } catch { /* analytics must never break the app */ }
}
