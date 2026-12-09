# mmcclatchy.github.io

My personal site: plain HTML, CSS, and a little JavaScript. There are no frameworks and no build step.

```
index.html        page content (edit this to update the site)
404.html          "not found" page served by GitHub Pages
css/styles.css    all styles (light/dark themes, diagrams, print layout)
js/main.js        optional enhancements: tabs, theme toggle, copy email, figure trigger
assets/           headshot, favicon, social card, Atkinson Hyperlegible fonts (OFL)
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

## Editing notes

- The project diagrams are inline SVG in `index.html`. Each has a wide version and a tall (mobile) version, and the stylesheet picks one based on the available width.
- Projects, Experience, Skills (with Education) and About are tabs. Each is a `<section class="panel">` in `index.html` with a matching link in the tab bar; the first tab is the default.
- The scores in the Respec-AI example run (62, 78, 91) and the gate (85) are illustrative. Change them through the `--score` values in `index.html` and `--gate` in `css/styles.css`.
- The social card (`assets/og-image.jpg`) is a static image. Regenerate it if your name, title or photo changes.
- `service-worker.js` is not used by this site. It retires the service worker the old React site installed at the same path, so returning visitors stop seeing the cached old site. It can be deleted once that's no longer a concern (a few months).
