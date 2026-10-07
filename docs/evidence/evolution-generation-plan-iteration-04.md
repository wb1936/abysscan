# Evolution generation plan — iteration 04 (Squid Trench v4)

Status: **prepared-not-generated.** No image was generated and no provider or API was called.

## Why

The iteration-03 Squid call failed before attachment: `Image generation failed: no input images were available (0 attached)`; stderr: `requested the last 3 conversation images, but only 0 were available`. No v3 PNG exists. This revision prepares one corrected retry.

## New files

- `C:/SyncedProjects/Websites/Vultr-Phishing-Sandbox/ocean-style-prototypes/codex-creature-depth-evolution/revisions/evolution-iteration-04/requests/squid-trench-v4.txt`
  - Byte-identical copy of `evolution-iteration-03/requests/squid-trench-v3.txt`. SHA-256 `72846391cbf649a8baa82dafb811109cb9a74a7cbba1983321aac81832c9833c`. Composition, palette, #FF00FF key and anti-Octopus constraints unchanged.
- `C:/SyncedProjects/Websites/Vultr-Phishing-Sandbox/ocean-style-prototypes/codex-creature-depth-evolution/revisions/evolution-iteration-04/reference-manifest.json`
- This evidence file.

## Codex `-i` inputs (run with process cwd `C:/SyncedProjects/Websites/Vultr-Phishing-Sandbox`; pass in this order)

| # | Role | Absolute path | SHA-256 |
|---|---|---|---|
| 1 | Rejected Squid Trench v2 (composition) | `C:/SyncedProjects/Websites/Vultr-Phishing-Sandbox/ocean-style-prototypes/codex-creature-depth-evolution/revisions/evolution-iteration-02/squid-trench-v2-native.png` | `04ef3476ae4b2ff8cbdd69af3376437169479b7f3804e78bc7915266d2a7f5ca` |
| 2 | Squid Midnight/Abyss (lineage) | `C:/SyncedProjects/Websites/Vultr-Phishing-Sandbox/ocean-style-prototypes/codex-creature-depth-evolution/revisions/squid-kraken-v1/app-preview/squid-midnight-abyss-256.png` | `628f125266d6176485d1ac9f8ad2830bfa5007163dd8e4492af157c9665ec290` |
| 3 | Squid Base (identity) | `C:/SyncedProjects/Websites/Vultr-Phishing-Sandbox/ocean-style-prototypes/codex-creature-depth-evolution/revisions/squid-kraken-v1/app-preview/squid-base-rich-256.png` | `ce9c4fc74f9f3e7be7a03f17ccbe27979bb53de0703d50a7b4b2c1a88b7ef723` |

No Octopus assets. Single target: `squid-trench-v4-native.png`, background flat #FF00FF chroma key (not transparency).

## Verification

- A Python check recomputed SHA-256 for the prompt, the three references and the palette profile through both the absolute and project-relative paths. All matched the manifest.
- `squid-trench-v4-native.png` is absent in iteration-04 and iteration-03.
- `cmp` confirmed v4 and v3 prompt files are identical.
- The v4 files were created with `cp -n` / a new folder; nothing existing was overwritten or edited.

## Residual risks

- The v4 prompt keeps the v3 sentence "Input images are attached in this order…". Success depends on the caller attaching all three `-i` images; the prompt text cannot fix an attachment failure.
- Prompt hash equals the v3 hash because the text is unchanged.
- The Squid v2 art is still a rejected reference with a baked checkerboard; the prompt tells the model to ignore it.
- A final sweep for other modified files timed out; no other writes were made by this run.
