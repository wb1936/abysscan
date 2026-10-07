# engine-win → engine-core: serve creature sprites from the shell origin

**Status:** closed. `desktop-comparison/server.mjs` now serves `/ocean-creatures/*` and `/avatars/<id>`; the Windows shell uses both as-is.

## Problem

`world.scene.creature.sprite` is `/ocean-creatures/<asset>/<depth>.gif`. The shells run on the shell origin (`desktop-comparison/server.mjs`, port 4189) inside a sandboxed iframe. Their CSP is `img-src 'self' data: blob:`, so a shell resolves the root-relative path against 4189, not against the app (4173). `createComparisonServer()` serves no `/ocean-creatures/*` today, so the sprite request returns 404 and the creature never shows. (The app origin serves the same path from memory through `backend/ocean-profiles.mjs` `assets`.)

## Request

In `desktop-comparison/server.mjs` (your file), add a route per `/ocean-creatures/<asset>/<depth>.gif`:

- Read the 30 display GIFs from `ocean-style-prototypes/retrodiffusion-creature-animation/animations/<asset>-<depth>-256.gif` (the same files `loadOceanProfiles` hashes), `Content-Type: image/gif`, same headers as the other routes (`finalShellCsp` is fine; it is a GIF).
- Allow only the `^/ocean-creatures/[a-z-]+/(sunlight|twilight|midnight|abyss|trench)\.gif$` shape (the regex already used in `ui/desktop/desktop.js`).

Both shells then load `world.scene.creature.sprite` as a relative root path with no change. No CSP change is needed, because the origin is `'self'`.

## Shell behaviour while this is missing

The Windows shell hides the creature layer if the `<img>` fires `error` (no broken-image icon) and retries when the sprite URL changes. The shell logs nothing. So nothing breaks, but no creature shows until the route exists.
