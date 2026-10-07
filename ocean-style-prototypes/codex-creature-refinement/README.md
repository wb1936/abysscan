# Reviewed Codex creature / depth set

Six families by five depths, 30 selected game sprites. User authorized iterative Codex generation and replacement until the chosen images were worth keeping. No Pi goal was created or selected; no main-app, attack-catalogue, global configuration or old image-ledger changes. No new purchases, subscriptions or RetroDiffusion requests.

Open http://127.0.0.1:8774/index.html while the local server runs, or use `start-viewer.bat`. The gallery switches between reviewed game exports, untouched selected native sources, and original RetroDiffusion before-comparators. Every cell has its own rating, prompt/provenance and download links. Before images are explicitly not labelled with the new selection's approval score.

## Actual review outcome

Initial five Codex siphonophores had strong connected-colony identity (8.5/10), but weak strict pixel-style fidelity (5.5/10). Their initial per-image overall scores were 7.4–7.9. The new coarse-generation method plus explicitly labelled game exports passed the pilot.

All 30 final selected game exports were inspected. Mean overall score is 8.52/10; minimum 8.2/10. The game-menu gate is greater than 8.0 for overall, defining illustrative anatomy and pixel style, plus complete framing, readable shape, source/hash integrity and actual alpha. These are subjective art-fit scores, not biological validation or a claim of perfection. No current cell warrants another native generation for the agreed prototype brief.

Thirty different selected native sources were produced with Codex built-in `image_gen.imagegen`. Older keepers were eventually regenerated where row geometry/style consistency warranted it. Each new depth source is a genuine separate native call, not a locally recoloured stand-in. Original RetroDiffusion and older Codex files remain unchanged.

- Anglerfish: recognizable forehead lure and toothed squat body; no beak/sail-fin species drift.
- Viperfish: matching narrow body and prominent toothed jaw, replacing the fuzzy old Midnight mismatch.
- Siphonophore: one connected shared stem and repeated attached units, not umbrella or disconnected jellyfish.
- Isopod host fish: distinct segmented mouth parasite, not a gill attachment or ambiguous mouth decoration.
- Cookiecutter shark: compact body, dark collar, small rear fins and visible round underside mouth, not a generic large-dorsal shark.
- Octopus: parent caught seven visible arms despite the first worker's eight-arm claim. A reference-only eight-slot pose guide led to new radial native candidates. All five selected octopus game exports have eight individually countable connected curled tips. The pose guide is NOT a generated creature, substitute, selected image or final download asset.

## Native originals versus game exports

Native originals are saved byte-for-byte, source/copy SHA-256 verified. Selected game files are explicitly DERIVED asset exports:

1. Crop visible alpha bounds and fit within 96×96 on a 128×128 logical canvas: at least 12.5% empty framing.
2. Limit palette to at most 24 colours, no dithering; normalize alpha to 0/255.
3. Remove detached components of at most two logical pixels; no body parts are added, drawn, joined or rebuilt.
4. Apply approximate per-depth sRGB exposure normalization to each independently generated source. Targets are mean foreground luma 130 / 95 / 75 / 55 / 38, yielding actual strictly decreasing row brightness. This is an export correction, NOT native generation metadata or fabrication of other depths from one source.
5. Save 128×128 game pixels and a nearest-neighbour 2× 256×256 display copy.

Scores apply to GAME EXPORTS. Native mode makes that explicit; raw native palette/framing/transparency/brightness may still differ from the final asset requirements. Native art and exports are both available. Exact transformation/source fields are in `selection.json` and individual export JSON files.

## Iterations and preserved evidence

- `initial-review.json`: first five native-output ratings and improvement decision.
- `pilot/`: new coarse source and pilot review/export, original unchanged.
- `remaining/`: 25 initial replacement candidates and native provenance.
- `matched/`: eight matched/corrected candidates, rejected first hostfish attempt, and reference-only pose guide.
- `source-overrides.json`: exact final selections from the targeted correction pass.
- `review-scores.json`: all 30 individual parent scores/reasons.
- `before/`: unchanged original comparator copies, hash-verified.
- `exports/`: final logical/display PNGs and transform metadata.

Rejected seven-arm octopuses and other earlier attempts are preserved rather than overwritten. Report-write/reference-path errors recovered during native execution are retained in generation reports. No quota errors were reported. Codex used the existing ChatGPT-authenticated account; native monetary prices were not returned. Do not interpret that as a zero-cost claim. Historical RetroDiffusion cumulative reservations remain $5.26.

## Verification

Parent checked native copy/source hashes, unique selected source hashes, actual PNG decoding/transparency, 24-colour maximum, binary alpha, a single connected silhouette per game export, framing bounds and strictly decreasing foreground brightness for all six rows. See `browser-verification.json` for actual browser checks performed before delivery.

Ruff LSP diagnostics: no errors on the two Python helpers. JavaScript passed `node --check`; browser execution is checked separately. Configured default Biome/ty commands were unavailable/skipped: install the configured tools or update their commands in `pi-lsp.json` if those optional LSP checks are desired. No shared LSP configuration was changed.

Tools: `tools/export-codex-game-sprite.py` and `tools/prepare-codex-creature-refinement.py` are offline only, with no provider/network calls. Applicable Codex/OpenAI account terms govern generated outputs; no CC0 claim is made.
