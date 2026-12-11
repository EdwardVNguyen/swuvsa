// Behavior of the homepage accordion (SPEC §05 Accordion row): one row open at a time. Clicking
// a closed row opens it and closes the open one; clicking the open row closes it. Each button's
// aria-expanded is the only state: the CSS opens the panel and turns the + into an X from it.

export function initAccordion(root: HTMLElement): void {
  const buttons = [...root.querySelectorAll<HTMLButtonElement>("button[aria-controls]")];
  for (const button of buttons) {
    button.addEventListener("click", () => {
      const opening = button.getAttribute("aria-expanded") !== "true";
      for (const other of buttons) other.setAttribute("aria-expanded", String(opening && other === button));
    });
  }
}
