// Seasonal themes for the photo cards. The list is data: the bundled copy is always there, and a newer one
// can be served from VITE_TEMPLATES_URL (for example Supabase Storage) without releasing the app again.
import bundled from "./templates.json" with { type: "json" };

export const MOTIFS = ["blossom", "star", "moon", "snow", "contour", "confetti"] as const;
export type Motif = (typeof MOTIFS)[number];
export interface Theme { id: string; name: { vi: string; en: string }; seasons: [string, string][]; fg: string; ac: string; bg: [string, string]; motif: Motif; motifColor: string }

const colour = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const label = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 40;
const day = (v: unknown): v is string => typeof v === "string" && /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v);

// Keeps the themes this version of the app can draw and drops the rest, so a bad file can never break the studio.
export function parseThemes(data: unknown): Theme[] {
  const d = data as { version?: unknown; themes?: unknown } | null;
  if (!d || d.version !== 1 || !Array.isArray(d.themes)) return [];
  const seen = new Set<string>();
  return (d.themes as Theme[]).filter(t => {
    const ok = !!t && typeof t === "object" && typeof t.id === "string" && /^[a-z0-9-]{1,30}$/.test(t.id) && !seen.has(t.id) && label(t.name?.vi) && label(t.name?.en)
      && colour(t.fg) && colour(t.ac) && colour(t.motifColor) && Array.isArray(t.bg) && t.bg.length === 2 && t.bg.every(colour) && MOTIFS.includes(t.motif)
      && Array.isArray(t.seasons) && t.seasons.every(s => Array.isArray(s) && s.length === 2 && s.every(day));
    if (ok) seen.add(t.id);
    return ok;
  }).slice(0, 40);
}

// "from" may be later in the year than "to": 12-20 to 01-05 runs over New Year.
export function inSeason(t: Theme, now = new Date()): boolean {
  const k = `${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  return t.seasons.some(([a, b]) => (a <= b ? k >= a && k <= b : k >= a || k <= b));
}
// What is in season comes first.
export const ordered = (list: Theme[], now = new Date()) => [...list].sort((a, b) => Number(inSeason(b, now)) - Number(inSeason(a, now)));

const KEY = "rr-themes";
export function localThemes(): Theme[] {
  try { const t = parseThemes(JSON.parse(localStorage.getItem(KEY) || "null")); if (t.length) return t; } catch { /* use the bundled list */ }
  return parseThemes(bundled);
}
export async function fetchThemes(url: string | undefined): Promise<Theme[] | null> {
  if (!url) { localStorage.removeItem(KEY); return null; }
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) }); if (!r.ok) return null;
    const raw: unknown = await r.json(), list = parseThemes(raw);
    if (!list.length) return null;
    localStorage.setItem(KEY, JSON.stringify(raw));
    return list;
  } catch { return null; } // offline: the last copy stays in use
}
