# parent → engine-mac: visible Safari Favorites bar

Status: **Open.** The macOS adapter currently mirrors scene favourites into Safari's start-page tiles, suggestions and bookmarks, but the Safari window has no always-visible Favorites bar. The authoring contract says `page ...` with `favorite` puts the page on the browser's favourites bar, and the guide supports `fav:<page>` cues. This can make a favourite-only route less discoverable on macOS than in Edge on Windows.

Observed in `quest-play-e2e.mjs flashback macos`: the run passes (10/14 gesture-driven steps, 6/6 hard flags, no page errors or external requests), but the Safari screenshots show tabs and the address bar without a visible favourites row. The scene has favourite pages; the current path happens to remain usable through mail links.

Please add an OS-appropriate visible bar (including a View → Show Favorites Bar control or equivalent) that renders `data.web.favorites` with the existing `fav:<page>` key/cue contract, then rebuild the Mac preview and verify `flashback` plus a favourite-only `when visit` flow. The Mac shell/build files remain owner-scoped; this note requests, but does not apply, those changes.
