// The Android and iOS apps ship only dist/app, so give them their own copy of the music.
import { cpSync } from "node:fs";
cpSync("music", "dist/app/music", { recursive: true });
console.log("copy-native: music copied into dist/app/");
