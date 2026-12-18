import { connectStrava } from "../lib/actions";

// Styled after Strava's "Connect with Strava" button (orange, white text).
// Before submitting for Strava review, swap in the official asset from https://developers.strava.com/guidelines/
export function StravaButton({ label, mode, wide }: { label: string; mode: "login" | "link"; wide?: boolean }) {
  return (
    <button className={`strava-btn${wide ? " wide" : ""}`} onClick={() => void connectStrava(mode)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.4 17.9 13.3 13.8h-3.1L15.4 24l5.1-10.2h-3.1M10.2 0 3.3 13.8h4.1l2.8-5.5 2.8 5.5h4.1z" /></svg>
      <span>{label}</span>
    </button>
  );
}

export const PoweredByStrava = ({ text }: { text: string }) => <p className="powered">{text}</p>;
