# Wireworm

Wireworm is a browser-only fixed-shooter about cutting apart a segmented data-worm while managing a persistent field of chargeable circuit nodes. Worm collisions energize the field; shooting a critical node releases a chain discharge that clears connected charged nodes and fries nearby segments.

## Run

```sh
npm install
npm run dev
```

Create the self-contained static production build with `npm run build`. Serve the resulting `dist/` directory from any static server or base path.

## Controls

- Arrow keys or WASD: move within the lower player band
- Space: fire (hold for repeat)
- P or Escape: pause / resume
- M: mute audio
- Arrow keys or W/S and Enter/Space: navigate menus
- Backtick: toggle the diagnostic overlay

The game also exposes the deterministic `window.__wireworm` automation API described in `specs/instrumentation.md`.
