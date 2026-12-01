// Dev-only font picker: main.ts imports this behind import.meta.env.DEV, so a
// production build never contains it. Swaps the three font variables live and
// remembers the pick across reloads. Fonts come from Google Fonts here only;
// the chosen one ships via @fontsource like Geist does.

type Pair = { label: string; display: string; body: string; mono: string };

const PAIRS: Pair[] = [
  { label: "1 · Geist + JetBrains Mono", display: "Geist", body: "Geist", mono: "JetBrains Mono" },
  { label: "2 · Inter Tight + JetBrains Mono", display: "Inter Tight", body: "Inter Tight", mono: "JetBrains Mono" },
  { label: "3 · IBM Plex Sans + Plex Mono", display: "IBM Plex Sans", body: "IBM Plex Sans", mono: "IBM Plex Mono" },
  { label: "4 · Geist + Geist Mono", display: "Geist", body: "Geist", mono: "Geist Mono" },
  { label: "5 · Instrument Sans + Geist Mono", display: "Instrument Sans", body: "Instrument Sans", mono: "Geist Mono" },
  { label: "6 · Schibsted Grotesk + JetBrains Mono", display: "Schibsted Grotesk", body: "Schibsted Grotesk", mono: "JetBrains Mono" },
  { label: "7 · Space Grotesk + Space Mono (current)", display: "Space Grotesk", body: "Space Grotesk", mono: "Space Mono" },
  { label: "8 · Bricolage name + Geist", display: "Bricolage Grotesque", body: "Geist", mono: "Geist Mono" },
  { label: "9 · Newsreader name + Geist", display: "Newsreader", body: "Geist", mono: "Geist Mono" },
];

const families = [...new Set(PAIRS.flatMap((p) => [p.display, p.body, p.mono]))];
const link = document.createElement("link");
link.rel = "stylesheet";
link.href =
  "https://fonts.googleapis.com/css2?" +
  families.map((f) => `family=${f.replace(/ /g, "+")}:wght@400;500;600`).join("&") +
  "&display=swap";
document.head.appendChild(link);

const KEY = "dev_font_pair";
const root = document.documentElement.style;
const apply = (i: number) => {
  const p = PAIRS[i];
  root.setProperty("--font-display", `"${p.display}", system-ui, sans-serif`);
  root.setProperty("--font-body", `"${p.body}", system-ui, sans-serif`);
  root.setProperty("--font-mono", `"${p.mono}", ui-monospace, monospace`);
  localStorage.setItem(KEY, String(i));
};

const select = document.createElement("select");
select.setAttribute("aria-label", "Font pairing (dev only)");
select.innerHTML = PAIRS.map((p, i) => `<option value="${i}">${p.label}</option>`).join("");
select.style.cssText =
  "position:fixed;left:12px;bottom:12px;z-index:9999;font:12px/1.4 system-ui,sans-serif;" +
  "color:#eceef2;background:#14161a;border:1px solid #2a2d33;border-radius:6px;padding:6px 8px;";
const saved = Number(localStorage.getItem(KEY) ?? 6);
select.value = String(saved);
apply(saved);
select.onchange = () => apply(Number(select.value));
document.body.appendChild(select);
