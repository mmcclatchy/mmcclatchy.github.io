# mmcclatchy.github.io

My personal site: plain HTML, CSS, and a little JavaScript. There are no frameworks and no build step.

```
index.html                  page content (edit this to update the site)
404.html                    "not found" page served by GitHub Pages
css/styles.css              all styles (light/dark themes, diagrams, print layout)
js/main.js                  optional enhancements: tabs, theme toggle, copy email,
                            the Respec-AI gate slider, the command palette
assets/                     headshot, favicon, social card, Atkinson Hyperlegible fonts (OFL)
Mark-McClatchy-Resume.pdf   the print layout, saved as a PDF (see below)
llms.txt                    plain-text summary for AI assistants (llmstxt.org format)
resume.json                 the full resume in JSON Resume format (jsonresume.org)
service-worker.js           retires the old site's service worker (see editing notes)
CNAME                       custom domain for GitHub Pages
```

## Preview locally

```sh
python -m http.server 8000
# open http://localhost:8000
```

Open it over HTTP rather than as a `file://` path, because browsers block JS modules loaded from `file://`. The page still works without JS: the tabs become in-page links and every section is shown.

## Deploy

GitHub Pages serves this from the `main` branch of the `mmcclatchy.github.io` repo, at the custom domain https://markmcclatchy.com/ (set by the `CNAME` file; https://mmcclatchy.github.io/ redirects there). Push to `main` and the site updates within a minute or two.

DNS for markmcclatchy.com (at the registrar) points the apex at GitHub Pages' A records and `www` at `mmcclatchy.github.io`.

## Print / PDF

Print the page, or save it as a PDF from the browser's print dialog. A print stylesheet turns it into a two-page resume: every tab's content prints, whichever tab is open, with every "show more" section expanded.

`Mark-McClatchy-Resume.pdf` is that print layout, saved with headless Chromium. Regenerate it after any content change (with the preview server above running):

```sh
chromium --headless --no-pdf-header-footer --print-to-pdf=Mark-McClatchy-Resume.pdf http://localhost:8000/
pdfinfo Mark-McClatchy-Resume.pdf | grep Pages   # should still be 2
```

## Editing notes

- **After changing `css/styles.css` or `js/main.js`, bump the `?v=` number** on their two tags in `index.html`. GitHub Pages lets browsers cache files for about 10 minutes, and a new version number makes sure new HTML never runs with an old stylesheet or script.
- **The resume content lives in four places:** `index.html`, `llms.txt`, `resume.json`, and `Mark-McClatchy-Resume.pdf`. When you change a bullet, a date, or a skill, update the first three by hand and regenerate the PDF. Keep `llms.txt` and `resume.json` to plain facts from the page.

- The project diagrams are inline SVG in `index.html`. Each has a wide version and a tall (mobile) version, and the stylesheet picks one based on the available width.
- Projects, Experience, Skills (with Education) and About are tabs. Each is a `<section class="panel">` in `index.html` with a matching link in the tab bar; the first tab is the default.
- The Respec-AI example run is illustrative. Each row's score is in `index.html` twice (`data-score` and `--score`), the starting gate is the slider's `value` (85) and `--gate` in `css/styles.css`, and the stall rule ("improves by less than 3 points") is `data-stall-under` on the figure. The caption states the rule too, so change it there as well. Drafts after the one that ends the run show as "not needed".
- The command palette (Ctrl+K or Cmd+K, or the search button) builds its list from the page when it loads: tabs, projects and jobs with an `id`, skill groups, education, and contact actions. A new project or job shows up there automatically if its `<article>` has an `id`.
- The social card (`assets/og-image.jpg`) is a static image. Regenerate it if your name, title or photo changes.
- `service-worker.js` is not used by this site. It retires the service worker the old React site installed at the same path, so returning visitors stop seeing the cached old site. It can be deleted once that's no longer a concern (a few months).
