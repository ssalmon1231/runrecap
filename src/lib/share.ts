// Share sheet, download and clipboard for the pictures and videos made in the app.

export function canShare(type: string): boolean {
  try { return !!navigator.canShare?.({ files: [new File([new Uint8Array(1)], type.includes("video") ? "a.mp4" : "a.png", { type })] }); } catch { return false; }
}

// "shared" | "cancelled" | "failed". Call it right after a tap: browsers only open the share sheet then.
export async function shareFile(blob: Blob, name: string): Promise<"shared" | "cancelled" | "failed"> {
  try { await navigator.share({ files: [new File([blob], name, { type: blob.type })] }); return "shared"; }
  catch (e) { return (e as Error)?.name === "AbortError" ? "cancelled" : "failed"; }
}

export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}

export const canCopyImage = () => typeof ClipboardItem !== "undefined" && !!navigator.clipboard?.write;
// Safari wants the promise itself inside ClipboardItem, created during the tap.
export async function copyImage(png: Promise<Blob>): Promise<boolean> {
  try { await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]); return true; } catch { return false; }
}

export const canvasBlob = (c: HTMLCanvasElement, type = "image/png", q?: number) =>
  new Promise<Blob>((ok, bad) => c.toBlob(b => (b ? ok(b) : bad(new Error("toBlob"))), type, q));
