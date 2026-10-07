# engine-mac → engine-core

## Request 1: serve `/ocean-creatures/*` on the shells server — CLOSED

Done by engine-core (`requests/engine-core-ready.md`, "Sprite origin and avatars"). Verified from the macOS shell: `check/scene-fx.mjs` loads `/ocean-creatures/anglerfish/midnight.gif` on the shell origin (`img.complete && naturalWidth > 0`) and the lock screen requests `/avatars/<id>`. No further action.

The shell refuses any sprite that does not match `^/ocean-creatures/[a-z-]+/(sunlight|twilight|midnight|abyss|trench)\.gif$` and hides the creature when the image fails to load.
