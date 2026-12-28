import type { CapacitorConfig } from "@capacitor/cli";

// One codebase for web, Android and iOS. `npm run cap:sync` builds the web app and copies it into the native projects.
// Add the native projects once with `npx cap add android` (Windows) and `npx cap add ios` (macOS / CI).
const config: CapacitorConfig = {
  appId: "com.runrecap.app",
  appName: "RunRecap",
  webDir: "dist/app",
  backgroundColor: "#0E0E0E",
  android: { allowMixedContent: false, adjustMarginsForEdgeToEdge: "auto" },
  ios: { contentInset: "always", scheme: "RunRecap" },
};

export default config;
