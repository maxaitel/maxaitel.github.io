# Max Aitel Personal Site

Personal website built with Vite, React, and Tailwind CSS.

## Run locally

```bash
npm install
npm run dev
```

Then open the local Vite URL printed in the terminal.

## Build

```bash
npm run build
```

The production output is written to `docs/`.

## Deploy on GitHub Pages

Push to `main` and GitHub Pages serves the prebuilt files from `docs/`.

The custom domain file lives in `public/CNAME` and is copied into the build output.
`public/.nojekyll` is also copied into the build output so Pages serves the static output directly.

## Stack

- Vite
- React
- Tailwind CSS

## Visual assets

The ASCII masthead is actual text in `src/App.jsx`. The local IBM Plex Mono font
and MOS 6502 die photograph are in `public/assets`; attribution and license links
are retained in `public/assets/ATTRIBUTION.txt`.

## Hammond

The site companion reuses the pointer tracking, grab constraints, throw physics
and rig playback from [Chazm's site](https://chazmball.com/) (web component
`HammondCharacter-MhexWGwI.js`). Hammond is a character from Blizzard
Entertainment's Overwatch. The model, its embedded run cycle, and both supplied
facial clips are in `src/companion/`. The site loads these files and Three.js
locally. No requests to Chazm's site are required.

On desktop, move the pointer to guide Hammond. On a touchscreen, tap the page
to call him over. Grab him and flick to throw, or pause before releasing to
drop him. Only gestures starting on Hammond take over scrolling. When reduced
motion is enabled or WebGL is unavailable, the site skips the overlay.
