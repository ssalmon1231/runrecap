// Reads a screenshot on this device. The recogniser (a few MB) is downloaded the first time it is used; the picture is never uploaded.
import { parseWorkoutText, type Scan } from "./ocr-parse";
import { loadPhoto } from "../studio/draw";

export async function scanScreenshot(file: Blob, onProgress: (p: number) => void): Promise<Scan> {
  const { img } = await loadPhoto(file, 2000), ctx = img.getContext("2d")!, d = ctx.getImageData(0, 0, img.width, img.height), p = d.data;
  // dark text on white reads best, and most of these apps are light text on black
  let sum = 0, pass = 0; for (let i = 0; i < p.length; i += 4) { const v = p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11; p[i] = p[i + 1] = p[i + 2] = v; sum += v; }
  if (sum / (p.length / 4) < 115) for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = 255 - p[i];
  ctx.putImageData(d, 0, 0);
  const { createWorker, PSM } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, { logger: m => { if (m.status === "recognizing text") { onProgress((pass + m.progress) / 2); if (m.progress === 1 && !pass) pass = 1; } } });
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
    // twice: small labels read best at full size, huge numbers when scaled down
    const small = document.createElement("canvas"); small.width = Math.round(img.width * 0.6); small.height = Math.round(img.height * 0.6);
    small.getContext("2d")!.drawImage(img, 0, 0, small.width, small.height);
    const a = (await worker.recognize(img)).data.text, b = (await worker.recognize(small)).data.text;
    return parseWorkoutText(`${a}\n${b}`);
  } finally { await worker.terminate(); }
}
