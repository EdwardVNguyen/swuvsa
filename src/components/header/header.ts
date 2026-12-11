// Behavior of the shared Header (SPEC §05 Nav dropdowns and Mobile menu, §06 Nav).
//
// Desktop: hovering Resources previews its menu; clicking it (or Enter/Space) pins it open;
// clicking it again, clicking outside, Esc, moving focus away or choosing an item closes it.
// Compact (below 48em, or whenever the row of links does not fit, as at a 24 px default font or
// 200% zoom): the menu button opens a full-screen panel that keeps focus inside it and locks
// page scroll; Resources expands in place; Esc, the X or any link closes it.

const DESKTOP_QUERY = "(min-width: 48em)";
/** Smallest space left between the logo and the row of links before the header goes compact. */
const MIN_LOGO_GAP_REM = 2;

export function initHeader(header: HTMLElement): void {
  const nav = header.querySelector<HTMLElement>(".nav")!;
  const logo = header.querySelector<HTMLElement>(".logo")!;
  const links = header.querySelector<HTMLElement>(".links")!;
  const panel = header.querySelector<HTMLElement>(".panel")!;
  const menuButton = header.querySelector<HTMLButtonElement>(".menu-button")!;
  const dropdown = header.querySelector<HTMLElement>(".dropdown")!;
  const dropdownButton = header.querySelector<HTMLButtonElement>(".dropdown-button")!;
  const desktop = window.matchMedia(DESKTOP_QUERY);

  const isCompact = () => !desktop.matches || header.hasAttribute("data-compact");
  const isMenuOpen = () => nav.hasAttribute("data-open");
  const isDropdownOpen = () => dropdownButton.getAttribute("aria-expanded") === "true";

  // --- Resources ---------------------------------------------------------------------------

  /** True when the desktop menu was opened by a click or key, not by hovering. */
  let pinned = false;

  function setDropdown(open: boolean, pin = false): void {
    dropdownButton.setAttribute("aria-expanded", String(open));
    pinned = open && pin;
  }

  dropdownButton.addEventListener("click", () => {
    if (isCompact()) setDropdown(!isDropdownOpen());
    else if (isDropdownOpen() && pinned) setDropdown(false);
    else setDropdown(true, true);
  });

  // Button and menu share one hover area: the menu is inside the <li>, joined by its padding.
  // Touch has no hover: a tap is a click, which pins the menu.
  dropdown.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "touch" && !isCompact() && !isDropdownOpen()) setDropdown(true);
  });
  dropdown.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "touch" && !isCompact() && isDropdownOpen() && !pinned) setDropdown(false);
  });

  document.addEventListener("pointerdown", (event) => {
    if (!isCompact() && isDropdownOpen() && !dropdown.contains(event.target as Node)) setDropdown(false);
  });

  // A click into an embedded frame (the homepage hero video, #6) never reaches this document,
  // but focus moves into the frame: treat that as a click outside.
  window.addEventListener("blur", () => {
    if (!isCompact() && isDropdownOpen() && document.activeElement instanceof HTMLIFrameElement) setDropdown(false);
  });

  // Keyboard users leave the menu with Tab; close it behind them as a click outside would.
  dropdown.addEventListener("focusout", (event) => {
    const next = event.relatedTarget;
    if (!isCompact() && next instanceof Node && !dropdown.contains(next)) setDropdown(false);
  });

  // --- Mobile menu -------------------------------------------------------------------------

  function openMenu(): void {
    // The panel is fixed to the viewport, starting under the header wherever the page is scrolled.
    header.style.setProperty("--menu-top", `${Math.max(0, header.getBoundingClientRect().bottom)}px`);
    nav.setAttribute("data-open", "");
    menuButton.setAttribute("aria-expanded", "true");
    menuButton.setAttribute("aria-label", "Close menu");
    document.documentElement.style.overflow = "hidden";
  }

  function closeMenu(): void {
    nav.removeAttribute("data-open");
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open menu");
    document.documentElement.style.overflow = "";
    setDropdown(false);
  }

  menuButton.addEventListener("click", () => (isMenuOpen() ? closeMenu() : openMenu()));

  // Choosing any link closes the menu and returns focus to the menu button (and, on desktop,
  // closes the Resources menu).
  panel.addEventListener("click", (event) => {
    if (!(event.target instanceof Element) || !event.target.closest("a")) return;
    if (isMenuOpen()) {
      closeMenu();
      // After the link's own navigation: a same-page link such as /#about has scrolled to its
      // section and moved the focus start point there; keep that scroll.
      requestAnimationFrame(() => menuButton.focus({ preventScroll: true }));
    } else setDropdown(false);
  });

  /** The menu button and every link or button in the open panel that can take focus. */
  function menuFocusables(): HTMLElement[] {
    const inPanel = [...panel.querySelectorAll<HTMLElement>("a[href], button")].filter((element) =>
      element.checkVisibility({ visibilityProperty: true }),
    );
    return [menuButton, ...inPanel];
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (isMenuOpen()) {
        closeMenu();
        menuButton.focus();
      } else if (isDropdownOpen()) {
        const hadFocus = dropdown.contains(document.activeElement);
        setDropdown(false);
        if (hadFocus) dropdownButton.focus();
      }
      return;
    }

    // Keep focus inside the open menu.
    if (event.key === "Tab" && isMenuOpen()) {
      const focusables = menuFocusables();
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (!active || !focusables.includes(active)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  // --- Desktop row or compact ---------------------------------------------------------------

  /** Whether the desktop row of links fits beside the logo. Call with the desktop layout applied. */
  function rowFits(): boolean {
    const rootFontSize = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const gap = links.getBoundingClientRect().left - logo.getBoundingClientRect().right;
    return gap >= MIN_LOGO_GAP_REM * rootFontSize;
  }

  function updateLayout(): void {
    const wasCompact = isCompact();
    // Measure the desktop row with [data-compact] off. Layout is read synchronously, so the
    // desktop row is never painted when it does not fit.
    header.removeAttribute("data-compact");
    if (desktop.matches && !rowFits()) header.setAttribute("data-compact", "");
    if (wasCompact !== isCompact()) {
      if (isMenuOpen()) closeMenu();
      setDropdown(false);
    }
  }

  let frame = 0;
  const scheduleUpdate = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(updateLayout);
  };

  updateLayout();
  window.addEventListener("resize", scheduleUpdate);
  desktop.addEventListener("change", scheduleUpdate);
  void document.fonts.ready.then(scheduleUpdate);
}
