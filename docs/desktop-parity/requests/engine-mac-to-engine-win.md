# engine-mac → engine-win: scene focus dimming, creature, lock screen (macOS is the reference)

Status: built and checked in `previews/macos-final` (`src/scene-fx.js`, patches in `make-macos-final.mjs`, proof `check/scene-fx.mjs`, 28/28). Match it in Windows idiom. All values below are what macOS ships; use the same numbers so both desktops look alike.

Data source: `world.scene.focusApps`, `world.scene.creature`, `world.user` only (see `requests/engine-core-ready.md`). Nothing is stored in the shell except animation timers and the creature's smoothed pose. Re-derive everything on every world message, so an OS switch shows the same picture.

## 1. Focus dimming (`world.scene.focusApps`)

- `[]` or absent: nothing dimmed, nothing glows.
- Otherwise, for each surface whose **canonical** app id is known and **not** in the list: `filter: saturate(.25)` and `opacity: .55`. Surfaces with no app id (desktop files and folders, Start/Apps launcher button, Apple menu equivalent, tray, clock, search box) are never dimmed.
- Transition: ease, 350 ms, both ways (dim in and dim out). macOS uses a keyframe from the previous look because windows and Dock icons set `opacity` inline; use whatever gives a 350 ms fade in your stack.
- Dimmed items stay fully usable: no `pointer-events` change, clicks still send their normal intents.
- Opacity must not fight the shell's own fades: a window being minimised or closed (opacity 0) stays at 0.
- Surfaces covered (macOS → Windows):

| macOS | Windows |
|---|---|
| App windows (`[role=dialog]`, tagged `data-native-app`) | App windows |
| Dock icons (`[data-dock-app]`) | Taskbar pinned and running app icons |
| Apps panel icons (Launchpad/Spotlight Apps tab) | Start menu pinned/all-apps tiles and search-result app tiles |
| Desktop icons that are apps | Desktop icons that are apps |
| Menu bar app items (File, Edit, View, Window, Help and the app-name item; **not** the Apple menu, tray or clock) | The window title-bar and caption of the active app is the nearest equivalent: dim the title bar of a dimmed window (already covered by the window). Windows has no per-app menu bar, so nothing extra |

  Note: macOS dims the menu bar items by the **frontmost** app (focused visible window's app, else Finder). Windows has no equivalent strip, so skip it.
- Focus apps stay bright with a glow marker: macOS adds `drop-shadow(0 0 7px rgba(140,210,255,.75))` on focus apps' Dock icons only (windows get nothing). Do the same on taskbar icons.
- Canonical ids: Windows already uses canonical ids, so no mapping table is needed. Companion apps (macOS preview, quicktime) map to photos and media.

## 2. Creature (`world.scene.creature`)

Render a single `<img>` of `creature.sprite` (root-relative `/ocean-creatures/<asset>/<depth>.gif`; resolves on the shell origin, which both servers serve). Refuse any sprite that does not match `^/ocean-creatures/[a-z-]+/(sunlight|twilight|midnight|abyss|trench)\.gif$`. On `error`, hide the creature (do not retry in a loop). `alt=""`, `aria-hidden`, `draggable=false`.

Layering: above the wallpaper image, below desktop widgets/icons and below every window. In macOS the host is the 2nd child of the Desktop element (after the wallpaper), `z-index: 1`, `position:absolute; inset:0; overflow:hidden; pointer-events:none`, the `<img>` also `pointer-events:none; user-select:none; image-rendering:pixelated; will-change:transform; filter: drop-shadow(0 0 16px rgba(120,220,255,.35))`. It must never block a click (test: `elementFromPoint` at the creature's centre is not the IMG).

Hidden when `creature` is null, sprite refused or failed, or `state === 'breakthrough'` (the parent ocean-fx draws that).

Geometry. `W`,`H` = viewport; `V = min(W,H)`; `s` = sprite edge length in px (square); `t` = seconds since the creature appeared; `target` = centre of the target app's **frontmost visible window** (highest z), else its taskbar icon, else screen centre with extent `V*.5`.

| state | size `s` | position | rotation | squash (scaleX, scaleY) |
|---|---|---|---|---|
| idle | `V*.13` | resting spot + slow drift: `x += sin(t*.23)*W*.05`, `y += sin(t*.17+1)*H*.035` | `sin(t*.3)*4°` | 1, 1 |
| notice | `V*.17` | 25% of the way from the resting spot to screen centre, same drift | -10° | 1, 1 |
| approach | `V*.26` | 80% of the way from the resting spot to the nearest point on the target window's rectangle (`clamp(rest, rect)`), tiny drift (`sin(t*.4)*W*.015`, `sin(t*.3)*H*.01`) | -6° | 1, 1 |
| circle | `V*.22` | ellipse around the target centre: `rx = rect.w/2 + s*.3`, `ry = rect.h/2 + s*.3`, angle `t*.7` rad (≈ 9 s per orbit) | `sin(angle)*10°` | 1, 1 |
| press | `clamp(target.extent*1.5, V*.6, V*1.4)` | centred exactly on the target | 0° | `1.12 + pulse`, `.88 - pulse`, `pulse = sin(t*1.1)*.02` (pressed against glass) |
| breakthrough | – | hidden | | |

- Resting spot: a coarse 7×4 grid over the desktop (`x = W*col/8`, `y = 60 + (H-200)*row/5`); choose the cell with the least overlap with open windows and the widget column, scored `overlap + dist(previous spot)*4 + |x - W/2|*2`. Recompute when the creature is (re)applied. Windows has no widget column; use the taskbar and open windows.
- Motion: smoothed pose, not a jump. Each frame `move = 1 - exp(-dt*2.2)` for x, y, rotation; `grow = 1 - exp(-dt*2.6)` for size and squash. Clamp the centre to the viewport. A new creature (hidden → visible) starts at its goal pose.
- Press adds a vignette over the host: `radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 22%, rgba(0,6,20,.82) 100%)`, opacity 0 → 1 over 900 ms; opacity 0 in every other state.
- Reduced motion (`matchMedia('(prefers-reduced-motion: reduce)')` or `sys.reduceMotion`): no animation frame loop. Draw the goal pose once at `t = 0` (no drift, no orbit, no pulse), so the state shows by size and position only. Re-apply on media change.
- Re-run on: every world change, window resize, window set/move changes, DOM changes (windows/taskbar mounting). Debounce with one `requestAnimationFrame`.
- With no window for `targetApp` and no taskbar icon, use screen centre; the sprite must still render.

Size order the check asserts: idle < notice < approach, circle > notice, press largest.

## 3. Lock screen

- Show the world user's name, email and avatar. macOS: avatar circle (96 px) with the initial; when `user.avatar` is not `'initials'` and matches `^[a-z0-9-]{1,40}$`, an `<img src="/avatars/<id>">` (object-fit cover, clipped to the circle) over the initial; on load error hide the image and keep the initial. Email line directly under the name: 12 px, white at 80%, same text-shadow as the name.
- One click (anywhere on macOS; on Windows the user tile / Sign-in button) signs in: `set-phase desktop` intent. **No password or PIN input.** Check: `document.querySelectorAll('input, textarea, [type=password]').length === 0` while locked.
- Windows today shows a fixed "Blue Edge" avatar: replace name, avatar and email from `world.user`.

## 4. Check to mirror

`previews/macos-final/check/scene-fx.mjs` is the model. Assertions to port (one Windows `verify` script): lock fields and no inputs; no scene fields dim nothing and show no creature; focus list dims windows, taskbar icons, start tiles; empty list dims nothing; dimmed icon click still sends its intent; creature sprite loads, layer order, pointer pass-through, size order, press centred on target, approach closer to the target edge than idle, circle keeps moving, breakthrough/null/foreign-sprite hidden, reduced motion holds still, a fresh shell given the same world draws the same dim set and creature state, zero non-loopback requests.

Screenshots for visual comparison: `docs/desktop-parity/screens/final-mac-scene-clean-{idle,notice,approach,circle,press}.png`, `final-mac-scene-creature-*.png` (busy desktop), `final-mac-scene-focus-apps-panel.png`, `final-mac-scene-lock.png`.
