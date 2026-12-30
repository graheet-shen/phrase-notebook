# Phrase Notebook

An offline-capable static Progressive Web App for practising everyday English idioms and phrases. This export matches the latest deployed revision, including the optimization pass and navigation-overlap fix.

## Publish on GitHub Pages

1. Extract this ZIP on your computer.
2. Create a repository named `phrase-notebook`. For free GitHub Pages hosting, use a public repository only if you are comfortable publishing the app and content.
3. Upload all extracted files and folders directly into the repository root. Keep `index.html` at the root, along with the other files and `icons/` folder. Include `.nojekyll` if your file uploader supports hidden files.
4. In repository Settings > Pages, select Deploy from a branch, then `main` and `/ (root)`, and Save.
5. Once published, use the URL shown in Pages settings, typically `https://YOUR-USERNAME.github.io/phrase-notebook/`.
6. Test on a phone: visit online, open Notes and practise; install if supported, then test offline. A first online visit is necessary for caching. Existing progress from a different domain does not automatically transfer.

No build step, backend, API keys or ChatGPT account are required for visitors. Do not upload sensitive or private material to a public repository.

## Run locally

Extract, open a terminal in the folder containing index.html, and run `python3 -m http.server 8000`. Open `http://localhost:8000/`. Do not open index.html using a file:// URL; the app needs HTTP/HTTPS for fetching data and service workers.

## Edit content

Edit content.csv and scenarios.csv, retaining their headers and permanent IDs. Alternatively, publish Google Sheet tabs as CSV and add their links to config.js. The Google Sheet links are intentionally empty in this export. Publish learning material only, not private student information.

When changing application files, increment the CACHE version in sw.js, then commit and push the updated files. Progress stays local in the browser and is not shared across devices. Optional Google Fonts may require an initial online visit.

## Included

135 phrases, 150 scenario exercises, three practice modes, weekly progress/timer, offline caching, the optimized Practice UI, Notes puppet animation, and the navigation layer fix. Node-based regression tests passed against the source revision before this export; device-specific scrolling, installation, and live offline behavior still require browser testing.

The runtime files are copied unchanged from the latest private deployment. Only this README and an empty .nojekyll marker are added for independent hosting.
