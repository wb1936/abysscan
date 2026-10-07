# Evolution iteration 05: generation plan (prepared, not generated)

Status: `prepared-not-generated`. No image was generated, no provider or API was called, no secret was read, nothing was keyed or recoloured, and no existing file was edited.

Root: `C:/SyncedProjects/Websites/Vultr-Phishing-Sandbox/ocean-style-prototypes/codex-creature-depth-evolution/` (`revisions/evolution-iteration-05/` below).

## New files

| File | SHA-256 |
|---|---|
| `requests/siphonophore-trench-v4.txt` | `1188087df2aa34bdcc30d58a0982a981d3dec7ca5482ec61c403a255a7e80acf` |
| `requests/squid-trench-v5.txt` | `0c548bee9ba1de8b43bc6c6ffab30580d4370f0bfe37f5be7282d099cd004912` |
| `reference-manifest.json` | not recorded (self-referential) |

Planned outputs (absent): `siphonophore-trench-v4-native.png`, `squid-trench-v5-native.png`, both in `revisions/evolution-iteration-05/`.

## Siphonophore Trench v4: references in `-i` order

Use these absolute Windows-style paths verbatim. Never use `../` or `-C`-relative paths.

| # | Role | Absolute path | SHA-256 |
|---|---|---|---|
| 1 | Current Mid: lineage, diagonal lean, bulb shape, pixel scale | `C:/SyncedProjects/Websites/Vultr-Phishing-Sandbox/ocean-style-prototypes/codex-creature-depth-evolution/variants/siphonophore-midnight-abyss-256.png` | `6832d4f68711e73e9ae3149af176d0f625465db6fc086339c298d40dd66205f6` |
| 2 | Base: species identity | `C:/SyncedProjects/Websites/Vultr-Phishing-Sandbox/ocean-style-prototypes/codex-creature-depth-evolution/variants/siphonophore-base-rich-256.png` | `0e5c8bb073da9e7908c21f7fd58abfb52f830bd8601a00f9c04c49b69f86edfc` |
| 3 | Rejected Trench v3: composition and tendril count only | `C:/SyncedProjects/Websites/Vultr-Phishing-Sandbox/ocean-style-prototypes/codex-creature-depth-evolution/revisions/evolution-iteration-03/siphonophore-trench-v3-native.png` | `b6a10dc9f70902576d2e3e541fa9c05aafcf990d3351cebee82bb79e6f6e7e78` |

Changes from v3 (per partial-QVL review, 7.8 reject): smaller round pneumatophore (≤35% of sprite width, Mid's bulb shape, scalloped crest, not a jellyfish bell); Mid's diagonal lean; dark zooid mouths with ≤2–3 small pale teeth; everything inside the central 88% (≥6% key margin per side, about 75 px at 1254); Mid's coarse pixel scale, no dither; role colours only. Kept: one connected colony, one continuous wavy purple stem, about 18–22 thick separated tendrils with large round tips, flat `#FF00FF` key removed offline.

## Squid Trench v5: references in `-i` order

| # | Role | Absolute path | SHA-256 |
|---|---|---|---|
| 1 | Current Mid/Abyss: primary facing and pose | `C:/SyncedProjects/Websites/Vultr-Phishing-Sandbox/ocean-style-prototypes/codex-creature-depth-evolution/revisions/squid-kraken-v1/app-preview/squid-midnight-abyss-256.png` | `628f125266d6176485d1ac9f8ad2830bfa5007163dd8e4492af157c9665ec290` |
| 2 | Squid Base: identity and pose | `C:/SyncedProjects/Websites/Vultr-Phishing-Sandbox/ocean-style-prototypes/codex-creature-depth-evolution/revisions/squid-kraken-v1/app-preview/squid-base-rich-256.png` | `ce9c4fc74f9f3e7be7a03f17ccbe27979bb53de0703d50a7b4b2c1a88b7ef723` |
| 3 | Staged v4 (outside project, not copied): details only | `C:/Users/warcr/.codex/generated_images/01a11681-00e2-7a43-92a6-c02cf2d26328/exec-c2fd1c80-34a4-4b70-8b00-860c765af70b.png` | `4b4d446e362e535928250c51f3e0d8626638b9872f551b71bdf1d4e88e2cf1b7` |

Changes from v4 (per staging QVL, 8.2 art, pose break): exact left-facing horizontal pose family of Images 1 and 2, no rotation; v4's long slender mantle, scars, large eye with glint, stepped wavy yellow rear fin and compact bundle with sucker rows and hooked tips, scaled to the Base/Mid footprint; ≥6% key margin per side; squid roles and neutrals only. No radial spread, Octopus-like curl or spiral, detached limbs or clubs, or Octopus art.

## Verification performed

- Re-hashed all five project references and the external staged PNG: every hash matches the task and the earlier manifests. The staged thread folder holds exactly one file (`exec-c2fd1c80-…png`).
- Confirmed `revisions/evolution-iteration-05/` and this plan file did not exist before writing; nothing was overwritten.
- Hashed both prompt files after writing; values above. Palette profiles: `palette-profiles.json` `c1dd02d3…9712` (family `siphonophore`), `squid-kraken-v1/palette-profile.json` `525dda6c…d56` (roles).

## Residual risks

- Prompt-only controls (float ≤35% width, ≥6% margin, diagonal lean, pose family) are not guaranteed by the model; each output needs QVL review.
- The 256 px Mid/Base references are low-resolution for a 1254 px target; pixel-scale matching is a request, not a guarantee.
- Squid Image 3 is outside the project and is not recorded in-repo; if the Codex generated-images folder is cleaned, the reference is lost (hash recorded).
- Squid v5 may inherit v4 diagonal or oversized footprint despite the instruction; Image 3 is last in order to limit that.
- Key colour may drift from exact `#FF00FF` (v4 measured about 251,3,250); offline keying must use tolerance.
