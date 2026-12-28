// App state: a tiny external store (no library). Components read it with useApp().
import { useSyncExternalStore } from "react";
import type { Session } from "@supabase/supabase-js";
import type { ActivityRecord, Profile, Pt, Tab } from "./types";
import type { Lang } from "../i18n";
import { DICT } from "../i18n";
import { encodeChallenge, parseChallenge, type Challenge } from "./challenge";

export const RECAP_VIEWS = ["week", "month", "wallpaper", "pr", "heatmap", "challenge", "year"] as const;
export type RecapView = (typeof RECAP_VIEWS)[number];

export interface State {
  ready: boolean;
  tab: Tab;
  lang: Lang;
  mi: boolean;
  records: ActivityRecord[];
  routes: Map<string, Pt[]>;
  firstName: string;
  session: Session | null;
  profile: Profile | null;
  syncing: boolean;
  busy: string; // progress text for long tasks (file import)
  toast: { text: string; kind: "ok" | "err"; id: number } | null;
  sheet: null | "auth" | "quick" | "goal";
  studioUid: string; // workout open in the studio ("" = the latest)
  recapView: RecapView;
  prKey: string; // record shown in the recaps tab ("" = the newest)
  goals: Record<number, number>; // year -> metres
  invite: Challenge | null; // from a link a friend sent
  challenge: Challenge | null; // accepted
}

const initialLang = (localStorage.getItem("yr-lang") as Lang) || (navigator.language?.startsWith("vi") ? "vi" : "en");
const tabFromHash = (): Tab => { const h = location.hash.replace(/^#\/?/, ""); return (["home", "studio", "recaps", "profile"].includes(h) ? h : "home") as Tab; };

function loadGoals(): Record<number, number> {
  try { return Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem("rr-goals") || "{}") as Record<string, unknown>).filter(([y, m]) => +y > 2000 && Number(m) > 0).map(([y, m]) => [+y, Number(m)])); }
  catch { return {}; }
}

const invite = parseChallenge(new URLSearchParams(location.search).get("c"));
if (new URLSearchParams(location.search).has("c")) { const u = new URL(location.href); u.searchParams.delete("c"); history.replaceState(null, "", u); }

let state: State = {
  ready: false, tab: tabFromHash(), lang: initialLang === "en" ? "en" : "vi", mi: localStorage.getItem("rr-mi") === "1",
  records: [], routes: new Map(), firstName: "", session: null, profile: null, syncing: false, busy: "", toast: null, sheet: null, studioUid: "",
  recapView: "week", prKey: "", goals: loadGoals(),
  invite, challenge: parseChallenge(localStorage.getItem("rr-challenge")),
};
const listeners = new Set<() => void>();

export const getState = () => state;
export function setState(patch: Partial<State>) { state = { ...state, ...patch }; listeners.forEach(l => l()); }
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };

export function useApp() {
  const s = useSyncExternalStore(subscribe, getState);
  return { ...s, t: DICT[s.lang] };
}

let toastId = 0, toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(text: string, kind: "ok" | "err" = "ok") {
  clearTimeout(toastTimer);
  setState({ toast: { text, kind, id: ++toastId } });
  toastTimer = setTimeout(() => setState({ toast: null }), 4200);
}

export function goTab(tab: Tab) {
  if (location.hash !== `#/${tab}`) history.replaceState(null, "", `#/${tab}`);
  setState({ tab });
  scrollTo(0, 0);
}
// Open one workout in the studio.
export function openStudio(uid: string) { setState({ studioUid: uid }); goTab("studio"); }
export function openRecap(recapView: RecapView, prKey = "") { setState({ recapView, prKey }); goTab("recaps"); }
export function setChallenge(c: Challenge | null) {
  if (c) localStorage.setItem("rr-challenge", encodeChallenge(c)); else localStorage.removeItem("rr-challenge");
  setState({ challenge: c, invite: null });
}
export function setGoal(year: number, metres: number) {
  const goals = { ...state.goals };
  if (metres > 0) goals[year] = metres; else delete goals[year];
  localStorage.setItem("rr-goals", JSON.stringify(goals));
  setState({ goals });
}
addEventListener("hashchange", () => setState({ tab: tabFromHash() }));

export function setLang(lang: Lang) { localStorage.setItem("yr-lang", lang); document.documentElement.lang = lang; setState({ lang }); }
export function setUnits(mi: boolean) { localStorage.setItem("rr-mi", mi ? "1" : "0"); setState({ mi }); }
