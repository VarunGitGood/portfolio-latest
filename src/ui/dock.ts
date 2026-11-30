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
  dock.innerHTML = SECTIONS.map(
    (s) => `<button type="button" class="navlink" data-sec="${s.sec}">${s.label}</button>`,
  ).join("");
  const pills = dock.querySelectorAll<HTMLElement>(".navlink");
  pills.forEach((p) => (p.onclick = () => openSection(p.dataset.sec as Section)));

  // the stream owns which section is current - undocking clears it
  bus.on("section", (sec) => {
    pills.forEach((p) => {
      const on = p.dataset.sec === sec;
      p.classList.toggle("active", on);
      if (on) p.setAttribute("aria-current", "true");
      else p.removeAttribute("aria-current");
    });
  });
}
