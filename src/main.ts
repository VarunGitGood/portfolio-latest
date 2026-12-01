import "@fontsource-variable/space-grotesk";
import "@fontsource/space-mono/400.css";
import "./style.css";

import { initBackground } from "./bg/engine";
import { initDock } from "./ui/dock";
import { initChat } from "./ui/chat";
import { initStream } from "./ui/stream";
import { initWork } from "./ui/work";

initStream();
initDock();
initChat();
initWork();
// dev server only: a live font-pairing dropdown (never in a build)
if (import.meta.env.DEV) void import("./dev/fontPicker");
// The text is already in the served HTML and paints first. The GL field is
// decoration: start it once the browser is idle after that first paint, and
// let it fade in rather than hold anything back.
requestAnimationFrame(() =>
  "requestIdleCallback" in window ? requestIdleCallback(initBackground, { timeout: 1500 }) : setTimeout(initBackground, 200),
);
