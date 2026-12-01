// Selected work as an auto-hiding drawer: on screens where it fits it stays up
// for 4s, then tucks below the bottom edge and leaves a small chevron tab.
// Hover (or keyboard focus) brings it back; leaving tucks it again. A tap on the
// tab toggles it, since touch has no hover. Phones keep it in the page flow.

const SHOW_MS = 4000;
const LEAVE_MS = 400;

export function initWork(): void {
  const work = document.getElementById("work");
  if (!work) return;
  const fits = matchMedia("(min-width: 641px) and (min-height: 600px)");

  const tab = document.createElement("button");
  tab.type = "button";
  tab.className = "work-tab";
  tab.setAttribute("aria-label", "Show selected work");
  tab.innerHTML = `<svg viewBox="0 0 18 10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 9 9 1l8 8"/></svg>`;
  work.prepend(tab);

  let timer = 0;
  let inside = false;
  const tuck = (ms: number) => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (!inside && !work.contains(document.activeElement)) work.classList.add("tucked");
    }, ms);
  };
  const show = () => {
    clearTimeout(timer);
    work.classList.remove("tucked");
  };

  work.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "mouse") return;
    inside = true;
    show();
  });
  work.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "mouse") return;
    inside = false;
    tuck(LEAVE_MS);
  });
  work.addEventListener("focusin", show);
  work.addEventListener("focusout", () => tuck(LEAVE_MS));
  tab.addEventListener("click", () => (work.classList.contains("tucked") ? show() : tuck(0)));
  // a tap anywhere else puts it away again
  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" && !work.contains(e.target as Node)) tuck(0);
  });

  const apply = () => {
    work.classList.toggle("autohide", fits.matches);
    if (fits.matches) tuck(SHOW_MS);
    else show();
  };
  fits.addEventListener("change", apply);
  apply();
}
