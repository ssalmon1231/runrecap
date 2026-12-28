# HANDOFF: RunRecap 2.0 App Expansion (Phase 1 Done, Preview Ready)
Generated: 2026-12-18 12:32 +07:00 · Session focus: RunRecap 2.0 expansion (Web/PWA/Android/iOS), Phase 1 implementation & Vercel Preview branch

## Goal
Transform **RunRecap** (`runrecap.site`, currently a seasonal Year-in-Sport static web tool) into a year-round sports content creation app (**80% Content Studio + 20% emotional progress stats**) across **Web, PWA, Android, and iOS** from a single codebase, with **Strava Auto-Sync** and **Strava / Google / Email / Apple** authentication.

## Why This Matters
Currently, users visit once a year in December, lose all data on tab close, and mobile users face a wall because the Strava mobile app cannot export ZIP archives. Retaining users 3–5x/week requires local persistence, Strava auto-sync, single-file/quick workout input, and post-workout creative tools (stickers, photo overlays, route videos, weekly/monthly recaps).

## Current State
- **Branch:** `app-v2` at commit `4dc383f` (`update app`), branched from `main` (`5313ddb`). Working tree is clean. Production (`main`) is untouched.
- **Vercel Preview:** User deployed `app-v2` to `https://yearrecap-5uny1isff-momocontest.vercel.app/app/#/home` (not yet verified live due to sandbox network restriction).
- **Phase 1 (Implemented):**
  - Dual-site build: legacy Year Recap remains intact at `/` (plain ES modules, copied to `dist/` by `scripts/copy-legacy.mjs` + `/?vault=1` bridge & `App` nav link); new **RunRecap 2.0** app lives at `/app/` (Vite 6 + React 19 + TypeScript + PWA + Capacitor 7 config).
  - **Local Vault (`vault.js`, `polyline.js`):** IndexedDB storage (`runrecap-vault`) with deduplication (`sameWorkout`: ±60s start, ±2% dist) and two-way Supabase sync.
  - **Imports:** `readActivityFiles` added to `parse.js` for multi-file `.fit/.gpx/.tcx/.gz` import; 5-second `QuickAddSheet` modal built.
  - **Backend & Auth (`api/`, `supabase/migrations/001_init.sql`):** 5-table RLS schema (`profiles`, `strava_connections` server-only, `activities`, `activity_streams_cache`, `user_goals`), Strava OAuth2 (encrypted AES-256-GCM tokens), incremental sync, webhook (`create`/`update`/`delete`/`deauthorize`), lazy streams fetch, and `/api/account/delete`. Guest mode works with zero env keys.
  - **App Shell:** 4 tabs (`HomePage`, `StudioPage` placeholder for Phase 2, `RecapsPage` using existing `cards.js`/`story.js`, `ProfilePage` with Strava/device/account controls).
- **Phases 2–5:** Planned in detail under `plans/261218-0843-runrecap-full-app-expansion/`.

## Key Decisions and Why
1. **80% Content Studio + 20% "Storytelling Stats" (Not deep analytics):** Avoids competing head-on with Garmin/Coros/Intervals.icu; preserves viral growth loop (`runrecap.site` watermark on shared media).
2. **Legacy modules kept at repo root (not moved to `src/core/`):** Root `index.html` runs live without a build step; keeping `parse.js`, `stats.js`, `cards.js`, `themes.js`, `i18n.js`, etc. at root lets both `/` and `/app/` share them cleanly.
3. **Auth & Strava-first data + 2 fallback layers:** Strava OAuth + Webhook (`per_page=200` with `summary_polyline`, lazy-fetch `/streams`), backed by IndexedDB/FIT/GPX/Quick Input and future HealthKit/Health Connect (Phase 5) to mitigate Strava API quota/review limits.
4. **Single codebase with Capacitor 7 (`com.runrecap.app`):** Relative `base: "./"` in Vite; OAuth uses `@capacitor/browser` + `runrecap://auth/callback` deep link; iOS builds from Windows via GitHub Actions `macos-latest` + Fastlane (Phase 5).
5. **Store compliance built early:** `/api/account/delete`, updated bilingual `privacy.html`, `VITE_APPLE_SIGNIN` flag for iOS, and `StravaButton` / `PoweredByStrava` placeholders.

## Rejected Approaches and Traps
- **No deep training-load analytics (CTL/ATL/TSB):** Rejected — narrow niche, no viral sharing loop.
- **Do not embed Google/Strava OAuth in mobile WebViews:** Rejected — Google blocks WebViews (`disallowed_useragent`); use `@capacitor/browser`.
- **Do not expose Strava data of user A to user B:** Prohibited by Strava API Agreement; challenges/leaderboards must not share Strava API data across users.
- **Strava CSS button:** `src/components/StravaButton.tsx` currently uses a styled button; must be replaced with official Strava Brand Guidelines button asset before Strava Production quota review.
- **Do not push `app-v2` to `main` yet:** Needs Preview verification + env keys first.

## Verification Status
- **Passed (before commit `4dc383f`):**
  - `npx tsc --noEmit -p tsconfig.json` (0 errors)
  - `npm run build` (Vite bundle + `copy-legacy.mjs` copied 27 items into `dist/`)
  - `npm test` (`tests/core.test.mjs`: 9/9 passed — polyline, dedupe, `toRecapData`, `readActivityFiles` GPX)
  - Headless Chrome smoke test on `/app/` (guest + seeded vault + quick add + recaps + desktop) and `/` (`?vault=1`), 0 console errors.
- **Not yet verified:**
  - Live Vercel Preview URL (`https://yearrecap-5uny1isff-momocontest.vercel.app/app/#/home`) — sandbox blocked outbound check.
  - End-to-end Supabase Auth (Google/Email/Strava) & Strava Webhook — awaiting user's Supabase/Google/Strava keys in `.env.local` / Vercel Preview env.

## Relevant Files and Pointers
- Master plan & setup guide: `plans/261218-0843-runrecap-full-app-expansion/plan.md`, `setup-checklist.md`
- Phase specs: `phase-01-foundation-auth-strava-sync.md` through `phase-05-native-mobile-app-and-monetization.md`
- Environment template: `.env.example`
- Database & API: `supabase/migrations/001_init.sql`, `api/_lib/{http,crypto,supabase,strava}.ts`, `api/strava/{auth,callback,sync,webhook,disconnect}.ts`, `api/strava/streams/[id].ts`, `api/account/delete.ts`
- Shared core & App UI: `vault.js`, `polyline.js`, `parse.js`, `src/App.tsx`, `src/lib/{actions,store,records,platform,supabase,api,format,types}.ts`, `src/pages/{HomePage,StudioPage,RecapsPage,ProfilePage}.tsx`
- Build & Capacitor: `package.json`, `vite.config.ts`, `vercel.json`, `capacitor.config.ts`, `scripts/copy-legacy.mjs`

## Open Work and Dependencies
1. **Verify Vercel Preview:** Check `/` (legacy site) and `/app/#/home` (guest mode, PWA, layout) on `https://yearrecap-5uny1isff-momocontest.vercel.app`.
2. **External Credentials (`setup-checklist.md`):** User needs to create Supabase project (run `001_init.sql`), Google OAuth Client, and Strava API app, then add env vars to Vercel **Preview** (and `.env.local` for `npx vercel dev`).
3. **E2E Cloud & Strava Test:** Test Google, Email OTP, Strava login/link, sync, webhook (`npm run strava:webhook -- create ...`), and account delete; swap in official Strava button asset before Strava quota review.
4. **Phase 2 (`phase-02-post-workout-creative-studio.md`):** Build `splits.ts`, Canvas 2D `studio-canvas.ts` (5 transparent PNG stickers, 6 photo overlays including Workout Receipt / Editorial / Race Finisher), `video-route.ts` (10s GPS route MP4), and 1-tap share.
5. **Phases 3–5:** Weekly/Monthly recaps + PR Trophy + City Heatmap (200m privacy zone) → Dynamic Cloud templates + notifications + OCR → Capacitor Android & iOS builds (HealthKit, Health Connect, Sign in with Apple, Widgets, RevenueCat).

---

**Prompt for the next agent:**
Read `plans/261218-0843-runrecap-full-app-expansion/plan.md`, `setup-checklist.md`, `phase-01-foundation-auth-strava-sync.md`, and `phase-02-post-workout-creative-studio.md`, then verify `git status` and `package.json` against this handoff before proceeding.
