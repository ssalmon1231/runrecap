// "Run 100 km with me in December": the link holds only the target its sender typed, never anyone's workouts.
export const CH_SPORTS = ["All", "Run", "Ride", "Walk"] as const;
export interface Challenge { year: number; month: number; km: number; sport: (typeof CH_SPORTS)[number] } // month 0..11

export const encodeChallenge = (c: Challenge) => `${c.year}-${String(c.month + 1).padStart(2, "0")}.${c.km}.${c.sport}`;
export function parseChallenge(s: string | null): Challenge | null {
  const m = /^(20\d\d)-(0[1-9]|1[0-2])\.(\d{1,4})\.(All|Run|Ride|Walk)$/.exec(s || "");
  if (!m || +m[3] < 1 || +m[3] > 3000) return null;
  return { year: +m[1], month: +m[2] - 1, km: +m[3], sport: m[4] as Challenge["sport"] };
}
export const isOver = (c: Challenge, now = new Date()) => now >= new Date(c.year, c.month + 1, 1);
