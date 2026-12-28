// Copies the live year-recap site (plain ES modules, no build step) into dist/ next to the bundled app,
// so runrecap.site/ keeps working exactly as before and runrecap.site/app/ serves RunRecap 2.0.
import { cpSync, existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd(), out = join(root, "dist");
if (!existsSync(out)) throw new Error("dist/ not found: run vite build first");

const FILE = /\.(html|js|css|txt|xml|webmanifest|ico)$/i;
const SKIP = new Set(["vite.config.js"]);
const DIRS = ["img", "fonts", "music", "vendor"];

let n = 0;
for (const name of readdirSync(root)) {
  const p = join(root, name);
  if (statSync(p).isFile() && FILE.test(name) && !SKIP.has(name)) { cpSync(p, join(out, name)); n++; }
}
for (const d of DIRS) if (existsSync(join(root, d))) { cpSync(join(root, d), join(out, d), { recursive: true }); n++; }
console.log(`copy-legacy: ${n} files/folders copied into dist/`);
