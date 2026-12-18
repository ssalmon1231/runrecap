import { useEffect, type ReactNode } from "react";
import { IClose } from "./Icons";

// Bottom sheet on phones, centred dialog on larger screens.
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", k);
    document.body.classList.add("noscroll");
    return () => { removeEventListener("keydown", k); document.body.classList.remove("noscroll"); };
  }, [onClose]);
  return (
    <div className="sheet-bg" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <header><h3>{title}</h3><button className="icon-btn" onClick={onClose} aria-label="Close"><IClose /></button></header>
        {children}
      </div>
    </div>
  );
}
