// Only post pages that contain a ```mermaid block include this script, and the
// library itself is fetched as a separate chunk once the page is parsed.
import("mermaid").then(({ default: mermaid }) => {
  mermaid.initialize({
    startOnLoad: false,
    theme: "dark",
    themeVariables: { fontFamily: "Inter Variable, system-ui, sans-serif", primaryColor: "#14232a", lineColor: "#7cc4c4" },
  });
  return mermaid.run({ querySelector: "pre.mermaid" });
});
