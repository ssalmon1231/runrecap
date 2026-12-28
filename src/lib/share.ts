// Share sheet, download and clipboard for the pictures and videos made in the app.

import { isNative, platform } from "./platform";

// Android's web view has neither a share sheet nor downloads, so the apps go through native plugins instead.
async function nativeFile(blob: Blob, name: string): Promise<string> {
  const { Filesystem, Directory } = await import("@capacitor/filesystem");
  const data = await new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok((r.result as string).split(",")[1]); r.onerror = () => bad(r.error); r.readAsDataURL(blob); });
  return (await Filesystem.writeFile({ path: `share/${name}`, data, directory: Directory.Cache, recursive: true })).uri;
}

// Into the phone's photo library. Android keeps app pictures in an album of their own.
async function saveToGallery(blob: Blob, name: string) {
  const [{ Media }, path] = await Promise.all([import("@capacitor-community/media"), nativeFile(blob, name)]);
  let albumIdentifier: string | undefined;
  if (platform === "android") {
    const base = (await Media.getAlbumsPath()).path, find = async () => (await Media.getAlbums()).albums.find(a => a.name === "RunRecap" && a.identifier.startsWith(base))?.identifier;
    albumIdentifier = await find();
    if (!albumIdentifier) { await Media.createAlbum({ name: "RunRecap" }); albumIdentifier = await find() ?? `${base}/RunRecap`; }
  }
  const o = { path, albumIdentifier, fileName: name.replace(/\.\w+$/, "") };
  if (blob.type.startsWith("video")) await Media.saveVideo(o); else await Media.savePhoto(o);
}

export function canShare(type: string): boolean {
  if (isNative) return true;
  try { return !!navigator.canShare?.({ files: [new File([new Uint8Array(1)], type.includes("video") ? "a.mp4" : "a.png", { type })] }); } catch { return false; }
}

// "shared" | "cancelled" | "failed". Call it right after a tap: browsers only open the share sheet then.
export async function shareFile(blob: Blob, name: string): Promise<"shared" | "cancelled" | "failed"> {
  if (isNative) {
    try { const [{ Share }, uri] = await Promise.all([import("@capacitor/share"), nativeFile(blob, name)]); await Share.share({ files: [uri] }); return "shared"; }
    catch (e) { return /cancel/i.test((e as Error)?.message || "") ? "cancelled" : "failed"; }
  }
  try { await navigator.share({ files: [new File([blob], name, { type: blob.type })] }); return "shared"; }
  catch (e) { return (e as Error)?.name === "AbortError" ? "cancelled" : "failed"; }
}

// A message with a link. false = this device has no share sheet for it.
export async function shareText(text: string, url: string): Promise<boolean> {
  if (isNative) { const { Share } = await import("@capacitor/share"); await Share.share({ text, url }).catch(() => {}); return true; }
  if (!navigator.share || !matchMedia("(pointer:coarse)").matches) return false;
  try { await navigator.share({ text, url }); return true; } catch (e) { return (e as Error)?.name === "AbortError"; }
}

export async function download(blob: Blob, name: string) {
  if (isNative) return saveToGallery(blob, name);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}

export const canCopyImage = () => !isNative && typeof ClipboardItem !== "undefined" && !!navigator.clipboard?.write;
// Safari wants the promise itself inside ClipboardItem, created during the tap.
export async function copyImage(png: Promise<Blob>): Promise<boolean> {
  try { await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]); return true; } catch { return false; }
}

export const canvasBlob = (c: HTMLCanvasElement, type = "image/png", q?: number) =>
  new Promise<Blob>((ok, bad) => c.toBlob(b => (b ? ok(b) : bad(new Error("toBlob"))), type, q));
