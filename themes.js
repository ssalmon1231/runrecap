// Recap colour themes. Each card picks a slot (a, b, c, d); a theme says how each slot looks.
// bg can be a colour or a CSS gradient. fg = text, ac = big numbers / highlights, sh = shapes, mu = small text.
export const THEMES = [
  {
    id: "ember", vi: "Cam lửa", en: "Ember",
    a: { bg: "#FC4C02", fg: "#FFFFFF", ac: "#121212", sh: "#FF7A3D", mu: "rgba(255,255,255,.78)" },
    b: { bg: "#121212", fg: "#FFFFFF", ac: "#FC4C02", sh: "#2A1A12", mu: "rgba(255,255,255,.62)" },
    c: { bg: "#FFF1E6", fg: "#121212", ac: "#FC4C02", sh: "#FFD9C2", mu: "rgba(18,18,18,.6)" },
    d: { bg: "linear-gradient(160deg,#FF6A1A 0%,#E03A00 55%,#9E2500 100%)", fg: "#FFFFFF", ac: "#FFE3D3", sh: "#FF9259", mu: "rgba(255,255,255,.78)" },
  },
  {
    id: "neon", vi: "Neon", en: "Neon",
    a: { bg: "#C6F432", fg: "#101010", ac: "#5B2EFF", sh: "#B2E01A", mu: "rgba(16,16,16,.65)" },
    b: { bg: "#101010", fg: "#FFFFFF", ac: "#FF4FD8", sh: "#24112A", mu: "rgba(255,255,255,.6)" },
    c: { bg: "#FF4FD8", fg: "#101010", ac: "#FFFFFF", sh: "#FF86E5", mu: "rgba(16,16,16,.65)" },
    d: { bg: "#5B2EFF", fg: "#FFFFFF", ac: "#C6F432", sh: "#7650FF", mu: "rgba(255,255,255,.72)" },
  },
  {
    id: "ocean", vi: "Đại dương", en: "Ocean",
    a: { bg: "#0A2A4A", fg: "#FFFFFF", ac: "#4FE3C1", sh: "#103A63", mu: "rgba(255,255,255,.65)" },
    b: { bg: "#4FE3C1", fg: "#062036", ac: "#0A2A4A", sh: "#7BEFD4", mu: "rgba(6,32,54,.65)" },
    c: { bg: "#F2EBDD", fg: "#0A2A4A", ac: "#1D7FD6", sh: "#E2D6BE", mu: "rgba(10,42,74,.6)" },
    d: { bg: "linear-gradient(170deg,#1D7FD6 0%,#0A2A4A 100%)", fg: "#FFFFFF", ac: "#4FE3C1", sh: "#2C8FE6", mu: "rgba(255,255,255,.72)" },
  },
  {
    id: "sunset", vi: "Hoàng hôn", en: "Sunset",
    a: { bg: "linear-gradient(165deg,#FF8A3D 0%,#FF3D77 60%,#8E2DE2 100%)", fg: "#FFFFFF", ac: "#FFF27A", sh: "rgba(255,255,255,.18)", mu: "rgba(255,255,255,.8)" },
    b: { bg: "#2B0F3A", fg: "#FFFFFF", ac: "#FF8A3D", sh: "#3D1752", mu: "rgba(255,255,255,.62)" },
    c: { bg: "#FFE7D1", fg: "#2B0F3A", ac: "#FF3D77", sh: "#FFD0AA", mu: "rgba(43,15,58,.6)" },
    d: { bg: "linear-gradient(200deg,#8E2DE2 0%,#FF3D77 100%)", fg: "#FFFFFF", ac: "#FFF27A", sh: "rgba(255,255,255,.16)", mu: "rgba(255,255,255,.8)" },
  },
  {
    id: "mono", vi: "Đen trắng", en: "Mono",
    a: { bg: "#F4F4F0", fg: "#111111", ac: "#111111", sh: "#E3E3DC", mu: "rgba(17,17,17,.6)" },
    b: { bg: "#111111", fg: "#F4F4F0", ac: "#FFFFFF", sh: "#222222", mu: "rgba(244,244,240,.6)" },
    c: { bg: "#FFFFFF", fg: "#111111", ac: "#FC4C02", sh: "#EFEFEA", mu: "rgba(17,17,17,.6)" },
    d: { bg: "#1E1E1E", fg: "#FFFFFF", ac: "#FC4C02", sh: "#2C2C2C", mu: "rgba(255,255,255,.6)" },
  },
];

export const slotStyle = (theme, slot) => {
  const s = theme[slot];
  return `--bg:${s.bg};--bs:${solid(theme, slot)};--fg:${s.fg};--ac:${s.ac};--sh:${s.sh};--mu:${s.mu}`;
};
// Solid colour for a slot (first stop of a gradient), for swatches and the video's canvas.
export const solid = (theme, slot) => (theme[slot].bg.match(/#[0-9a-f]{6}/i) || ["#000"])[0];
