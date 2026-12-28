export type Source = "strava" | "file" | "manual" | "healthkit" | "healthconnect";

// One workout, as stored in the local vault (/vault.js) and mirrored in the Supabase `activities` table.
export interface ActivityRecord {
  uid: string;
  source: Source;
  externalId: string;
  dateMs: number;
  type: string;
  group: string;
  name: string;
  dist: number; // metres
  moving: number; // seconds
  elapsed: number;
  elev: number; // metres
  hr: number;
  cal: number;
  polyline?: string;
  hasRoute?: boolean;
  cloud?: boolean; // stored in the account
  cloudId?: string; // activities.id in Supabase
}

export type Pt = [number, number, ...(number | null)[]];

export interface Profile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  unit_mi: boolean;
  lang: "vi" | "en";
  strava_athlete_id: number | null;
  strava_connected: boolean;
  strava_last_synced_at: string | null;
  is_pro: boolean;
}

export type Tab = "home" | "studio" | "recaps" | "profile";
