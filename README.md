# Motion.by.Huzeku

A self-hosted PWA gallery for browsing and downloading UI animation projects and CSS effects.

## Preview locally

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`.

## Deploy

The site is ready for GitHub Pages. Deploy the repository root as a static site; the entry point is `index.html`.

## Project layout

- `index.html` - application entry point
- `styles.css` - gallery styles
- `app.js` - gallery behavior
- `data/catalog.json` - generated animation catalog
- `data/catalog.js` - browser-readable catalog fallback
- `library/` - original animation projects and source assets
- `downloads/` - downloadable CSS effect files
- `icons/` - PWA icons
- `manifest.webmanifest` - PWA metadata
- `sw.js` - service worker

The original archive's nested folders are kept under `library/` to preserve existing catalog paths.
