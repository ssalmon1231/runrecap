import { useRef } from "react";
import { importFiles } from "../lib/actions";
import { useApp } from "../lib/store";
import { IUpload } from "./Icons";

const ACCEPT = ".zip,.csv,.fit,.gpx,.tcx,.gz,application/zip,application/gzip,application/gpx+xml,text/csv";

export function ImportButton({ className = "btn ghost" }: { className?: string }) {
  const { t, busy } = useApp();
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button className={className} disabled={!!busy} onClick={() => ref.current?.click()} title={t.importHint}><IUpload />{t.importFiles}</button>
      <input ref={ref} type="file" multiple accept={ACCEPT} hidden onChange={e => { const f = [...(e.target.files || [])]; e.target.value = ""; void importFiles(f); }} />
    </>
  );
}
