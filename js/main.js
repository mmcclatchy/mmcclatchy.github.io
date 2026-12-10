// Small progressive enhancements. The page is complete without any of this.

const root = document.documentElement;
const prefersDark = matchMedia("(prefers-color-scheme: dark)");
const prefersReducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const scrollBehavior = () => (prefersReducedMotion.matches ? "instant" : "smooth");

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
const tabsApi = tabsRoot ? initTabs(tabsRoot) : null;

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

  // Resolves once the new panel is in the DOM (after the view transition's
  // update when one runs), so callers can move focus into it.
  function select(index, { url = "push", animate = true } = {}) {
    if (index === active) return Promise.resolve();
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
      if (plan && !plan.now) scrollTo({ top: plan.top, behavior: scrollBehavior() });
      requestAnimationFrame(() => requestAnimationFrame(() => document.body.style.removeProperty("overflow-anchor")));
    };

    if (!animate || !document.startViewTransition || prefersReducedMotion.matches) {
      update();
      settle();
      return Promise.resolve();
    }

    root.dataset.tabDir = index > active ? "forward" : "back";
    root.classList.add("tab-switch");
    const transition = document.startViewTransition(update);
    transition.finished.finally(() => {
      root.classList.remove("tab-switch");
      delete root.dataset.tabDir;
      settle();
    });
    return transition.updateCallbackDone.catch(() => {});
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

  // Used by the command palette.
  return {
    // Switch to a whole section, as if its tab were clicked. When it is
    // already showing, bring its top into view instead.
    async showPanel(id) {
      const index = panels.findIndex((panel) => panel.id === id);
      if (index < 0) return null;
      if (index === active) {
        const plan = scrollPlan();
        if (plan) scrollTo({ top: plan.top, behavior: scrollBehavior() });
        if (location.hash !== `#${id}`) history.pushState(null, "", `#${id}`);
      } else {
        await select(index);
      }
      return panels[index];
    },
    // Show the section that holds #id, then scroll to that element.
    showElement(id) {
      const target = document.getElementById(id);
      if (!target) return null;
      const index = panels.findIndex((panel) => panel.contains(target));
      if (index >= 0 && index !== active) render(index);
      if (location.hash !== `#${id}`) history.pushState(null, "", `#${id}`);
      target.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
      return target;
    },
  };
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

async function copyEmail(address) {
  try {
    await navigator.clipboard.writeText(address);
    notify("Email address copied");
  } catch {
    notify("Couldn’t copy. Use the email link instead.");
  }
}

if (navigator.clipboard) {
  for (const button of document.querySelectorAll("[data-copy]")) {
    button.hidden = false;
    button.setAttribute("aria-label", "Copy email address");
    button.addEventListener("click", () => copyEmail(button.dataset.copy));
  }
}

/* ---------- Respec-AI figure: the example run, with a movable gate ------- */
// The run plays once when the figure comes on screen (CSS holds the
// animation paused, `.will-animate:not(.is-visible)`, until then). The
// slider then lets the reader move the quality gate: each row's outcome is
// recomputed from its data-score with the same rule the caption states.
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

if (loopFigure) initGate(loopFigure);

function srOnly(text) {
  const span = document.createElement("span");
  span.className = "sr-only";
  span.textContent = text;
  return span;
}

function initGate(figure) {
  const input = figure.querySelector(".gate-input");
  const gateValue = figure.querySelector(".gate-value");
  const outcomeLine = figure.querySelector(".gate-outcome");
  const hint = figure.querySelector(".gate-hint");
  const check = figure.querySelector(".run--pass .run-result .icon");
  const rows = [...figure.querySelectorAll(".run")];
  const scores = rows.map((row) => Number(row.dataset.score));
  // A draft that improves on the last one by less than this stalls the run.
  const stallUnder = Number(figure.dataset.stallUnder) || 3;
  if (!input || !check || scores.some(Number.isNaN)) return;

  // The draft the run ends on, and whether it ended by passing the gate.
  function decide(gate) {
    for (let i = 0; i < scores.length; i++) {
      if (scores[i] >= gate) return { end: i, passed: true };
      if (i > 0 && scores[i] - scores[i - 1] < stallUnder) return { end: i, passed: false };
    }
    return { end: scores.length - 1, passed: false };
  }

  function renderRows({ end, passed }) {
    rows.forEach((row, i) => {
      const state = i < end ? "refine" : i > end ? "skipped" : passed ? "pass" : "stall";
      row.classList.toggle("run--pass", state === "pass");
      row.classList.toggle("run--stall", state === "stall");
      row.classList.toggle("run--skipped", state === "skipped");
      const score = row.querySelector(".run-score");
      const result = row.querySelector(".run-result");
      if (state === "skipped") {
        score.replaceChildren();
        result.replaceChildren(srOnly("not needed"));
        return;
      }
      score.replaceChildren(srOnly("scored "), String(scores[i]));
      if (state === "pass") result.replaceChildren(check.cloneNode(true), "passes");
      else result.replaceChildren(state === "stall" ? "stalls" : "refine");
    });
  }

  let shown = "";
  function update() {
    const gate = input.valueAsNumber;
    const outcome = decide(gate);
    const draft = outcome.end + 1;
    figure.style.setProperty("--gate", gate);
    gateValue.textContent = gate;
    outcomeLine.textContent = outcome.passed
      ? `Passes the gate on draft ${draft}.`
      : `Scores stop improving at draft ${draft}, so Respec-AI asks a person.`;
    // Screen readers announce this as the slider moves; the visible line
    // above is not a live region, so nothing is read twice.
    input.setAttribute(
      "aria-valuetext",
      outcome.passed ? `${gate}, passes on draft ${draft}` : `${gate}, stalls at draft ${draft} and asks a person`,
    );
    const key = `${outcome.end}:${outcome.passed}`;
    if (key !== shown) {
      renderRows(outcome);
      shown = key;
    }
  }

  input.hidden = false;
  if (hint) hint.hidden = false;
  update();

  input.addEventListener("input", () => {
    // From here on, rows change with short transitions instead of
    // replaying the opening animation.
    figure.classList.add("is-tuned", "is-visible");
    update();
  });
}

/* ---------- Command palette ---------------------------------------------- */
// Ctrl+K (Cmd+K on a Mac) or the search button opens a <dialog> that
// searches the page's own content, so it never needs updating by hand.
// Typing a technology finds every project, job, and skill group that
// mentions it. ARIA: a combobox input that controls a listbox.

// Lowercase, straight quotes, no accents. Keeps the string length, so match
// positions in the folded text line up with the original.
const FOLD = { "‘": "'", "’": "'", "“": '"', "”": '"', "–": "-", "—": "-" };
const fold = (text) => text.toLowerCase().replace(/[^\x00-\x7f]/g, (ch) => FOLD[ch] ?? ch.normalize("NFD")[0]);
const clean = (text) => text.replace(/\s+/g, " ").trim();
const firstSentence = (text) => clean(text).split(/(?<=\.)\s/)[0];
const isWordChar = (ch) => /[\p{L}\p{N}]/u.test(ch);

// Index of `term` in `text` where it starts a word, or -1.
function findWordStart(text, term) {
  for (let i = text.indexOf(term); i >= 0; i = text.indexOf(term, i + 1)) {
    if (i === 0 || !isWordChar(text[i - 1])) return i;
  }
  return -1;
}

// `text` with each search term wrapped in <mark>, built as DOM nodes.
function highlight(text, terms) {
  const folded = fold(text);
  const ranges = [];
  for (const term of terms) {
    let at = findWordStart(folded, term);
    if (at < 0) at = folded.indexOf(term);
    if (at >= 0) ranges.push([at, at + term.length]);
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const fragment = document.createDocumentFragment();
  let pos = 0;
  for (const [start, end] of ranges) {
    if (start < pos) continue;
    fragment.append(text.slice(pos, start));
    const mark = document.createElement("mark");
    mark.textContent = text.slice(start, end);
    fragment.append(mark);
    pos = end;
  }
  fragment.append(text.slice(pos));
  return fragment;
}

const palette = document.getElementById("palette");
const searchButton = document.querySelector(".search-btn");
if (palette?.showModal && searchButton) initPalette(palette, searchButton);

function initPalette(dialog, opener) {
  const input = dialog.querySelector("input");
  const list = dialog.querySelector(".palette-list");
  const empty = dialog.querySelector(".palette-empty");
  const status = dialog.querySelector(".palette-status");
  const closeButton = dialog.querySelector(".palette-close");

  const platform = navigator.userAgentData?.platform ?? navigator.platform ?? "";
  const isMac = /mac|iphone|ipad/i.test(platform);
  const kbd = opener.querySelector(".search-kbd");
  if (kbd) kbd.textContent = isMac ? "⌘K" : "Ctrl K";
  opener.setAttribute("aria-keyshortcuts", isMac ? "Meta+K" : "Control+K");
  opener.title = `Search the site (${isMac ? "⌘K" : "Ctrl+K"})`;
  opener.hidden = false;

  const items = buildIndex();
  let results = [];
  let activeIndex = -1;
  let statusTimer;

  function buildIndex() {
    const entries = [];
    const add = (entry) => entries.push(entry);
    const text = (el) => clean(el?.textContent ?? "");
    const names = (selector) => [...document.querySelectorAll(selector)].map(text);
    // An element's text without its diagrams, figures, and repo links.
    const bodyOf = (el) => {
      const copy = el.cloneNode(true);
      for (const extra of copy.querySelectorAll("svg, figure, .repo-link")) extra.remove();
      return text(copy);
    };

    const sectionNotes = {
      projects: names(".project-title, .mini-title").join(", "),
      experience: names(".job-org").map((name) => name.replace(/^at\s+/, "")).join(", "),
      skills: "Skills and education",
      about: "Background and career path",
    };
    for (const tab of document.querySelectorAll(".tablist .tab")) {
      const id = tab.hash.slice(1);
      add({
        kind: "Section",
        title: text(tab),
        sub: sectionNotes[id] ?? "",
        body: id === "about" ? bodyOf(document.getElementById(id)) : "",
        panel: id,
      });
    }

    for (const project of document.querySelectorAll(".project[id], .mini[id]")) {
      add({
        kind: "Project",
        title: text(project.querySelector("h3, h4")),
        sub: firstSentence(project.querySelector(".project-lede, p")?.textContent ?? ""),
        body: bodyOf(project),
        target: project.id,
      });
    }

    for (const job of document.querySelectorAll(".job[id]")) {
      const title = job.querySelector(".job-title");
      add({
        kind: "Experience",
        title: text(title.querySelector(".job-org")).replace(/^at\s+/, ""),
        sub: `${clean(title.firstChild.textContent)} · ${text(job.querySelector(".job-dates"))}`,
        body: bodyOf(job),
        target: job.id,
      });
    }

    for (const group of document.querySelectorAll(".skills > div")) {
      add({
        kind: "Skills",
        title: text(group.querySelector("dt")),
        sub: text(group.querySelector("dd")),
        target: "skills",
      });
    }

    for (const school of document.querySelectorAll(".education > li")) {
      add({
        kind: "Education",
        title: text(school.querySelector(".edu-credential")),
        sub: `${text(school.querySelector(".edu-school"))} · ${text(school.querySelector(".edu-year"))}`,
        target: "education",
      });
    }

    const link = (selector) => document.querySelector(selector)?.getAttribute("href");
    const mailto = link('a[href^="mailto:"]');
    const email = mailto?.slice("mailto:".length);
    const resume = link('a[href$=".pdf"]');
    const linkedin = link('a[href*="linkedin.com/"]');
    const github = link('.masthead a[href^="https://github.com/"]');

    if (email && navigator.clipboard) {
      add({ kind: "Action", title: "Copy email address", sub: email, run: () => copyEmail(email) });
    }
    if (mailto) add({ kind: "Action", title: "Email Mark", sub: email, run: () => location.assign(mailto) });
    if (resume) add({ kind: "Action", title: "Resume (PDF)", sub: "Two pages, printable", run: () => location.assign(resume) });
    if (linkedin) add({ kind: "Link", title: "LinkedIn", sub: linkedin.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, ""), run: () => location.assign(linkedin) });
    if (github) add({ kind: "Link", title: "GitHub", sub: github.replace(/^https:\/\//, ""), run: () => location.assign(github) });
    if (toggle) {
      add({
        kind: "Action",
        title: "Switch theme",
        sub: "Light or dark",
        refresh(entry) {
          entry.title = `Switch to ${currentTheme() === "dark" ? "light" : "dark"} theme`;
        },
        run: () => toggle.click(),
      });
    }

    for (const entry of entries) {
      entry.sub ??= "";
      entry.body ??= "";
      foldEntry(entry);
    }
    return entries;
  }

  function foldEntry(entry) {
    entry.titleF = fold(entry.title);
    entry.subF = fold(entry.sub);
    entry.bodyF = fold(entry.body);
  }

  // Title matches rank highest, then the subtitle, then the body text.
  // Every term must match somewhere. Body and subtitle matches must start
  // a word, so "ai" finds "AI agents" but not "maintain".
  function scoreEntry(entry, terms) {
    let total = 0;
    for (const term of terms) {
      const inTitle = entry.titleF.indexOf(term);
      if (inTitle === 0) total += 100;
      else if (inTitle > 0) total += findWordStart(entry.titleF, term) >= 0 ? 70 : 40;
      else if (findWordStart(entry.subF, term) >= 0) total += 25;
      else if (findWordStart(entry.bodyF, term) >= 0) total += 10;
      else return 0;
    }
    return total;
  }

  // The subtitle to show: normally the entry's own, but when a term only
  // matches the body text, a snippet of the body around that term.
  function subtitleFor(entry, terms) {
    const missing = terms.find((term) => !entry.titleF.includes(term) && findWordStart(entry.subF, term) < 0);
    const at = missing ? findWordStart(entry.bodyF, missing) : -1;
    if (at < 0) return entry.sub;
    // A short lead-in, cut at a word boundary, so the match stays visible
    // even when a phone-width row truncates the end.
    let start = Math.max(0, at - 22);
    let end = Math.min(entry.body.length, at + missing.length + 70);
    const spaceAfterStart = entry.body.indexOf(" ", start);
    if (start > 0 && spaceAfterStart >= 0 && spaceAfterStart < at) start = spaceAfterStart + 1;
    const spaceBeforeEnd = entry.body.lastIndexOf(" ", end);
    if (end < entry.body.length && spaceBeforeEnd > at + missing.length) end = spaceBeforeEnd;
    return `${start > 0 ? "…" : ""}${entry.body.slice(start, end)}${end < entry.body.length ? "…" : ""}`;
  }

  function renderResults() {
    const terms = fold(input.value).trim().split(/\s+/).filter(Boolean);
    results = terms.length
      ? items
          .map((entry, order) => ({ entry, order, score: scoreEntry(entry, terms) }))
          .filter((hit) => hit.score > 0)
          .sort((a, b) => b.score - a.score || a.order - b.order)
          .map((hit) => hit.entry)
      : items;

    list.replaceChildren(
      ...results.map((entry, i) => {
        const option = document.createElement("li");
        option.id = `palette-option-${i}`;
        option.className = "palette-option";
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", "false");

        const title = document.createElement("span");
        title.className = "palette-title";
        title.append(terms.length ? highlight(entry.title, terms) : entry.title);
        const kind = document.createElement("span");
        kind.className = "palette-kind";
        kind.textContent = entry.kind;
        option.append(title, kind);

        const subText = terms.length ? subtitleFor(entry, terms) : entry.sub;
        if (subText) {
          const sub = document.createElement("span");
          sub.className = "palette-sub";
          sub.append(terms.length ? highlight(subText, terms) : subText);
          option.append(sub);
        }

        option.addEventListener("click", () => choose(entry));
        option.addEventListener("pointermove", () => {
          if (activeIndex !== i) setActive(i, { scroll: false });
        });
        return option;
      }),
    );

    empty.hidden = results.length > 0;
    setActive(results.length ? 0 : -1);

    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      status.textContent = !terms.length
        ? ""
        : results.length
          ? `${results.length} ${results.length === 1 ? "result" : "results"}`
          : "No matches";
    }, 500);
  }

  function setActive(index, { scroll = true } = {}) {
    const options = list.children;
    if (options[activeIndex]) options[activeIndex].setAttribute("aria-selected", "false");
    activeIndex = index;
    const option = options[index];
    if (!option) {
      input.removeAttribute("aria-activedescendant");
      return;
    }
    option.setAttribute("aria-selected", "true");
    input.setAttribute("aria-activedescendant", option.id);
    if (scroll) option.scrollIntoView({ block: "nearest" });
  }

  // Focus the heading of wherever the reader jumped to, so the next Tab
  // continues from there and screen readers announce the new place.
  function focusHeadingOf(place) {
    const heading = place?.matches("h2, h3, h4") ? place : place?.querySelector("h2, h3, h4");
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }

  async function choose(entry) {
    dialog.close();
    if (entry.panel) {
      if (tabsApi) focusHeadingOf(await tabsApi.showPanel(entry.panel));
      else location.hash = entry.panel;
    } else if (entry.target) {
      const place = tabsApi?.showElement(entry.target) ?? document.getElementById(entry.target);
      if (!tabsApi) place?.scrollIntoView({ behavior: scrollBehavior() });
      focusHeadingOf(place);
    } else {
      entry.run();
    }
  }

  function open() {
    for (const entry of items) {
      if (entry.refresh) {
        entry.refresh(entry);
        foldEntry(entry);
      }
    }
    input.value = "";
    status.textContent = "";
    renderResults();
    dialog.showModal();
    input.focus();
    list.scrollTop = 0;
  }

  opener.addEventListener("click", open);
  closeButton?.addEventListener("click", () => dialog.close());

  addEventListener("keydown", (event) => {
    if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (dialog.open) dialog.close();
    else open();
  });

  input.addEventListener("input", renderResults);
  input.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    const count = results.length;
    if (event.key === "ArrowDown" && count) {
      event.preventDefault();
      setActive((activeIndex + 1) % count);
    } else if (event.key === "ArrowUp" && count) {
      event.preventDefault();
      setActive((activeIndex - 1 + count) % count);
    } else if (event.key === "Enter" && results[activeIndex]) {
      event.preventDefault();
      choose(results[activeIndex]);
    }
  });

  // A click on the backdrop closes the palette. Both ends of the click must
  // land there, so a drag that starts in the input and ends outside does not.
  let pressedBackdrop = false;
  dialog.addEventListener("pointerdown", (event) => {
    pressedBackdrop = event.target === dialog;
  });
  dialog.addEventListener("click", (event) => {
    if (pressedBackdrop && event.target === dialog) dialog.close();
  });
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
