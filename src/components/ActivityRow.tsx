import { useMemo } from "react";
import type { ActivityRecord } from "../lib/types";
import { openStudio, useApp } from "../lib/store";
import { deleteRecord } from "../lib/actions";
import { duration, fmtUnits, groupName, pace, when } from "../lib/format";
import { decodePolyline } from "../../polyline.js";
import { RouteThumb } from "./RouteThumb";
import { ITrash } from "./Icons";

export function useRoute(r: ActivityRecord | undefined) {
  const { routes } = useApp();
  return useMemo(() => (r ? routes.get(r.uid) || (r.polyline ? decodePolyline(r.polyline) : null) : null), [r, routes]);
}

export function ActivityRow({ r }: { r: ActivityRecord }) {
  const { t, lang, mi } = useApp();
  const u = fmtUnits(mi, lang), pts = useRoute(r);
  return (
    <li className="act">
      <button className="act-open" aria-label={`${t.makeContent}: ${r.name || groupName(r.group, lang)}`} onClick={() => openStudio(r.uid)} />
      <RouteThumb pts={pts} size={56} stroke={2.5} />
      <div className="act-main">
        <b>{r.name || groupName(r.group, lang)}</b>
        <small>{when(r.dateMs, lang)} · {groupName(r.group, lang)}</small>
        <span className="act-nums">
          {r.dist > 0 && <span><b>{u.d(r.dist, 2)}</b> {u.short}</span>}
          {r.moving > 0 && <span><b>{duration(r.moving)}</b></span>}
          {pace(r, mi) && <span>{pace(r, mi)}</span>}
        </span>
      </div>
      <div className="act-side">
        <span className={`src src-${r.source}`}>{t.src[r.source]}</span>
        {r.source === "strava"
          ? <a className="strava-link" href={`https://www.strava.com/activities/${r.externalId}`} target="_blank" rel="noopener">{t.viewOnStrava}</a>
          : <button className="icon-btn" aria-label={t.del} onClick={() => { if (confirm(t.delConfirm)) void deleteRecord(r); }}><ITrash /></button>}
      </div>
    </li>
  );
}
