// Small progressive enhancements. The page is complete without any of this.

const root = document.documentElement;
const prefersDark = matchMedia("(prefers-color-scheme: dark)");
const prefersReducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- Theme toggle ---------------------------------------------- */
// The browser bar matches the sage masthead (the meta theme-color tags).
const THEME_COLORS = { light: "#ebf0ea", dark: "#19221d" };
const toggle = document.querySelector(".theme-toggle");

const currentTheme = () => root.dataset.theme ?? (prefersDark.matches ? "dark" : "light");

function syncThemeUI() {
  const theme = currentTheme();
  const next = theme === "dark" ? "light" : "dark";
  toggle.setAttribute("aria-label", `Switch to ${next} theme`);
  toggle.title = `Switch to ${next} theme`;
  if (root.dataset.theme) {
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.content = THEME_COLORS[theme];
    }
  }
}

function setTheme(theme) {
  root.dataset.theme = theme;
  try {
    localStorage.setItem("theme", theme);
  } catch {
    // Storage can be unavailable (private mode); the switch still works for this visit.
  }
  syncThemeUI();
}

if (toggle) {
  toggle.hidden = false;
  syncThemeUI();
  prefersDark.addEventListener("change", syncThemeUI);

  toggle.addEventListener("click", () => {
    const next = currentTheme() === "dark" ? "light" : "dark";
    if (!document.startViewTransition || prefersReducedMotion.matches) {
      setTheme(next);
      return;
    }
    document.startViewTransition(() => setTheme(next));
  });
}

/* ---------- Tabs -------------------------------------------------------- */
// Upgrades the section links into ARIA tabs (WAI-ARIA Authoring Practices
// "tabs with automatic activation"). Each tab keeps a real URL (#experience),
// so links can be shared and the back button moves between tabs. Inactive
// panels use hidden="until-found", so where the browser supports it, its
// find-in-page search still reaches them and opens the right tab.
const tabsRoot = document.querySelector("[data-tabs]");
if (tabsRoot) initTabs(tabsRoot);

function initTabs(container) {
  const list = container.querySelector(".tablist");
  const tabbar = container.querySelector(".tabbar");
  const panelsBox = container.querySelector(".panels");
  const tabs = [...list.querySelectorAll(".tab")];
  const panels = tabs.map((tab) => document.getElementById(tab.hash.slice(1)));
  let active = -1;

  list.setAttribute("role", "tablist");
  for (const item of list.children) item.setAttribute("role", "presentation");

  tabs.forEach((tab, i) => {
    const panel = panels[i];
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panel.id);
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    // Find-in-page matched text in a hidden panel: show that tab.
    panel.addEventListener("beforematch", () => {
      const urlAlreadyHere = panelIndexFor(location.hash) === i;
      select(i, { url: urlAlreadyHere ? "none" : "replace", animate: false });
    });
  });

  // Index of the panel that contains the element a URL fragment points to,
  // or -1 when it points outside the panels (#top, #main, #contact).
  function panelIndexFor(hash) {
    let id = hash.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch {
      return -1;
    }
    const target = id && document.getElementById(id);
    return target ? panels.findIndex((panel) => panel.contains(target)) : -1;
  }

  function render(index) {
    tabs.forEach((tab, i) => {
      const selected = i === index;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected) panels[i].removeAttribute("hidden");
      else panels[i].setAttribute("hidden", "until-found");
    });
    active = index;
  }

  // Where to scroll after switching, so the new panel starts just under the
  // sticky masthead and tab bar. `now`: the reader had scrolled into the
  // panels, so the bars are stuck; jump with the swap. Otherwise the panel
  // is mostly below the fold; scroll there gently after the swap.
  // Null when the top of the panel is already comfortably in view.
  function scrollPlan() {
    const panelsTop = panelsBox.getBoundingClientRect().top;
    // Where the tab bar's bottom edge sits once it is stuck under the masthead.
    const stuckBottom = parseFloat(getComputedStyle(tabbar).top) + tabbar.offsetHeight;
    const top = scrollY + panelsTop - stuckBottom;
    if (panelsTop < stuckBottom + 1) return { top, now: true };
    if (panelsTop > innerHeight * 0.7) return { top, now: false };
    return null;
  }

  function select(index, { url = "push", animate = true } = {}) {
    if (index === active) return;
    const panel = panels[index];

    if (url === "push") history.pushState(null, "", `#${panel.id}`);
    else if (url === "replace") history.replaceState(null, "", `#${panel.id}`);

    const plan = scrollPlan();
    // Panels differ in height. Without this, the browser's scroll anchoring
    // would keep whatever is below the panels in place and undo our scroll.
    document.body.style.overflowAnchor = "none";
    const update = () => {
      render(index);
      if (plan?.now) scrollTo({ top: plan.top, behavior: "instant" });
    };
    const settle = () => {
      if (plan && !plan.now) {
        scrollTo({ top: plan.top, behavior: prefersReducedMotion.matches ? "instant" : "smooth" });
      }
      requestAnimationFrame(() => requestAnimationFrame(() => document.body.style.removeProperty("overflow-anchor")));
    };

    if (!animate || !document.startViewTransition || prefersReducedMotion.matches) {
      update();
      settle();
      return;
    }

    root.dataset.tabDir = index > active ? "forward" : "back";
    root.classList.add("tab-switch");
    const transition = document.startViewTransition(update);
    transition.finished.finally(() => {
      root.classList.remove("tab-switch");
      delete root.dataset.tabDir;
      settle();
    });
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener("click", (event) => {
      // Let modified clicks open the section in a new tab or window.
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      select(i);
    });
  });

  list.addEventListener("keydown", (event) => {
    const current = tabs.indexOf(document.activeElement);
    if (current < 0) return;
    let next;
    switch (event.key) {
      case "ArrowRight": next = (current + 1) % tabs.length; break;
      case "ArrowLeft":  next = (current - 1 + tabs.length) % tabs.length; break;
      case "Home":       next = 0; break;
      case "End":        next = tabs.length - 1; break;
      case " ":
        event.preventDefault();
        select(current);
        return;
      default:
        return;
    }
    event.preventDefault();
    tabs[next].focus();
    // Arrow keys browse tabs, so they replace the history entry instead of
    // adding one per key press.
    select(next, { url: "replace" });
  });

  // Back/forward and in-page links. Only switch when the URL points inside
  // a panel, or has no fragment at all (back to the start: first tab).
  function syncFromURL() {
    if (!location.hash) {
      select(0, { url: "none", animate: false });
      return;
    }
    const index = panelIndexFor(location.hash);
    if (index < 0) return;
    const wasHidden = index !== active;
    select(index, { url: "none", animate: false });
    // A link to something inside a panel that was hidden: the browser could
    // not scroll to it, so do it now that it is shown.
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (wasHidden && target && target !== panels[index]) target.scrollIntoView();
  }

  addEventListener("popstate", syncFromURL);
  addEventListener("hashchange", syncFromURL);

  const initial = panelIndexFor(location.hash);
  render(initial >= 0 ? initial : 0);
  container.classList.add("is-ready");
}

/* ---------- Copy email ------------------------------------------------- */
const toast = document.getElementById("toast");
const announcer = document.getElementById("announcer");
let toastTimer;

function notify(message) {
  if (announcer) announcer.textContent = message;
  if (!toast?.showPopover) return;
  toast.textContent = message;
  if (!toast.matches(":popover-open")) toast.showPopover();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidePopover();
    if (announcer) announcer.textContent = "";
  }, 2200);
}

if (navigator.clipboard) {
  for (const button of document.querySelectorAll("[data-copy]")) {
    button.hidden = false;
    button.setAttribute("aria-label", "Copy email address");
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(button.dataset.copy);
        notify("Email address copied");
      } catch {
        notify("Couldn’t copy. Use the email link instead.");
      }
    });
  }
}

/* ---------- Play the Respec-AI figure once it is on screen -------------- */
// CSS holds the animation paused (`.will-animate:not(.is-visible)`) until then.
const loopFigure = document.querySelector(".loop-figure");

if (loopFigure && "IntersectionObserver" in window) {
  loopFigure.classList.add("will-animate");
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        loopFigure.classList.add("is-visible");
        observer.disconnect();
      }
    },
    { threshold: 0.4 },
  );
  observer.observe(loopFigure);
}

/* ---------- Print: expand every "show more" section --------------------- */
let openedForPrint = [];

addEventListener("beforeprint", () => {
  openedForPrint = [...document.querySelectorAll("details:not([open])")];
  for (const details of openedForPrint) details.open = true;
});

addEventListener("afterprint", () => {
  for (const details of openedForPrint) details.open = false;
  openedForPrint = [];
});
