import { createRoot } from "react-dom/client";
import "../fonts.css";
import "../cards.css";
import "./app.css";
import { App } from "./App";
import { init } from "./lib/actions";
import { isNative } from "./lib/platform";

createRoot(document.getElementById("root")!).render(<App />);
void init();

// Offline shell for the installed web app (the native apps ship their files inside the app).
if (import.meta.env.PROD && !isNative && "serviceWorker" in navigator) {
  addEventListener("load", () => navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(() => {}));
}
