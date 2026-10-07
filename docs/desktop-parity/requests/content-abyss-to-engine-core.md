# content-abyss → engine-core

Status: open. None of these blocks content; all 12 abyss scenarios work with the current contract.

## 1. Era clock (`date`)

Every entry in `ocean-scenarios/abyss.js` has `date` (ISO, for example `2010-01-05T15:20:00Z`). The seeded mail, chats and files in each profile use dates before it. `scene-world.js` `project()` stamps scene content (lure mail, toast, files) from the real `now`, so a 2010 scenario shows a lure dated 2026 above 2010 mail.

Request: when a scenario has `date`, the parent uses it as the base for `isoAt(...)` (start the scene clock there, advancing in real time). Without it, behaviour stays as today.

## 2. Journey data on non-journey scenarios

All 12 entries carry `journey: { steps, debrief }`. Ten have `steps: {}` (only the stages in `debrief` are used), so every stage names its safe step. `bec` has only `payment`; `unc6040-salesforce` and `google-docs-oauth-2017` have `mailbox`. `buildSteps()` must keep treating `journey.steps` with missing keys as "no extra step" (it does today via `journeySteps`).

## 3. Extra fields the loader should pass through or ignore

`year` (number), `date`, `attackTitle`, `os`, `card`, `focusApps`, `attackKind`, `family`. `cambridge-analytica` has `year: 2018` (the revelations) while its scene `date` is 2014 (when the quiz ran).

## 4. Avatars

`user.avatar` in each profile equals the scenario id, and `data/desktop-profiles/avatars/<id>.svg` exists (initials on a coloured disc, fictional people).
