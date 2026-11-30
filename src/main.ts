import "@fontsource-variable/geist";
import "@fontsource-variable/inter";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "./style.css";

import { initBackground } from "./bg/engine";
import { initDock } from "./ui/dock";
import { initChat } from "./ui/chat";
import { initStream } from "./ui/stream";

initStream();
initDock();
initChat();
// The text is already in the served HTML and paints first. The GL field is
// decoration: start it once the browser is idle after that first paint, and
// let it fade in rather than hold anything back.
requestAnimationFrame(() =>
  "requestIdleCallback" in window ? requestIdleCallback(initBackground, { timeout: 1500 }) : setTimeout(initBackground, 200),
);
