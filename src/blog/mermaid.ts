// Loaded only where a ```mermaid block exists: by a static post page that has
// one, and by the in-frame Blogs tab when an opened post has one. The library
// itself is a separate chunk fetched on first call.
export function renderMermaid(nodes: ArrayLike<HTMLElement>): Promise<void> {
  return import("mermaid").then(({ default: mermaid }) => {
    mermaid.initialize({
      startOnLoad: false,
      theme: "dark",
      themeVariables: { fontFamily: "Inter Variable, system-ui, sans-serif", primaryColor: "#14232a", lineColor: "#7cc4c4" },
    });
    return mermaid.run({ nodes });
  });
}
