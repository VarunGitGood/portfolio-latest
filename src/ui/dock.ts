import { bus } from "../bus";
import { openSection, type Section } from "./stream";
import { content } from "../data";

const SECTIONS: { sec: Section; label: string }[] = [
  { sec: "about", label: "About" },
  { sec: "projects", label: "Projects" },
  { sec: "skills", label: "Skills" },
  { sec: "experience", label: "Experience" },
  { sec: "blog", label: content.blog.title },
  { sec: "contact", label: "Contact" },
];

/** The section tabs. */
export function initDock(): void {
  const dock = document.getElementById("dock")!;
  dock.setAttribute("role", "tablist");
  dock.innerHTML = SECTIONS.map(
    (s) => `<div class="pill" role="tab" tabindex="0" aria-selected="false" data-sec="${s.sec}">${s.label}</div>`,
  ).join("");
  const pills = dock.querySelectorAll<HTMLElement>(".pill");
  pills.forEach((p) => {
    p.onclick = () => openSection(p.dataset.sec as Section);
    p.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openSection(p.dataset.sec as Section);
      }
    };
  });

  // the stream owns which section is current - undocking clears it
  bus.on("section", (sec) => {
    pills.forEach((p) => {
      const on = p.dataset.sec === sec;
      p.classList.toggle("active", on);
      p.setAttribute("aria-selected", String(on));
    });
  });
}
