// Change these two lines to brand the site and the cards.
export const APP_NAME = "RunRecap";
export const SITE_URL = "runrecap2026.vercel.app"; // e.g. "runrecap2026.vercel.app" — printed at the bottom of each card

// Background music for the exported video (and the preview while editing).
// "Tech House" by aurec, from Pixabay (Pixabay Content License).
export const MUSIC = { src: "music/tech-house.mp3", length: 211.5, credit: "Tech House · aurec (Pixabay)" };
// Video timing: seconds per card, plus a short tail on the last card.
export const CARD_SEC = 4.4, TAIL_SEC = 1.4;

// Donate box at the bottom of the page. Set qr to "" to hide it.
export const DONATE = {
  qr: "img/donate.png",       // VietQR / Napas 247 image
};
