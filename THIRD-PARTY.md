# Third-party licences

This file lists third-party code, tools, fonts and art that the project ships or bundles, with the obligations each one carries. The licence for the project's own code is set separately (SPEC §15.6).

Sources: [`deploy/detonation/TOOLS.md`](deploy/detonation/TOOLS.md) (upstream checks), [`docs/evidence/licence-check/REPORT.md`](docs/evidence/licence-check/REPORT.md) (including its decisions of 2026-10-08), `ui/abyss/` notice and provenance files, and `desktop-comparison/win11-final/`.

## 1. Detonation tools (sandbox images)

Only the tools below ship. Each image carries its licence texts and pinned source URLs under `/usr/share/doc/detonation-ocean/` (REPORT decision 7). Version pins follow REPORT decisions 8 and 9.

| Tool | Licence | Obligations |
|---|---|---|
| Speakeasy 1.6.1 (pinned) | MIT | Keep the MIT notice. Its repository holds four decoy PE files of unverified provenance; check them before shipping. |
| Unicorn (Speakeasy dependency) | GPL-2.0 (COPYING); bindings reported as BSD | GPL-2.0 text and source offer. The engine and binding split is not verified. |
| capa, capa-rules | Apache-2.0 | Apache-2.0 notice |
| oletools (olevba, rtfobj) | BSD-2-Clause; MIT for officeparser code in olevba | Keep `LICENSE.md` and per-file headers |
| pdfid, pdf-parser | Public domain (author statement); pdf-parser includes an MIT-style notice | Keep the notice in `pdf-parser.py` |
| pefile | MIT | MIT notice |
| LIEF | Apache-2.0 | Apache-2.0 notice |
| LnkParse3 | MIT | MIT notice |
| extract-msg | GPL-3.0 | GPL-3.0 text and source offer |
| Playwright and Chromium | Apache-2.0 (Playwright); Chromium BSD-style and others | Apache-2.0 notice; pin both versions. Chromium's third-party notice list has not been read. |
| PowerShell 7 | MIT | MIT notice |
| OpenJDK | GPL-2.0 with Classpath exception | GPL-2.0 text and source offer |
| 7-Zip | LGPL with unRAR restriction; BSD-3-Clause for some files | LGPL source offer. The unRAR restriction bars using the code to rebuild a RAR encoder. |
| Xvfb (X.Org xserver) | MIT/X11 and other notices in COPYING | Keep COPYING |
| Wine | LGPL-2.1 | LGPL source offer. Wine's own DLLs only; no Microsoft redistributables (decision 4). |
| Wine Mono | Mixed: MIT X11, LGPL, GPL with exception, MSPL (FNA parts) | Ship COPYING. Whether the GPL and MSPL parts are in the built package has not been checked. |
| LibreOffice | MPL-2.0 | MPL notices and source for MPL files. Third-party components are not listed. |
| Node.js | MIT | Full LICENSE file |
| Python 3 | PSF-2.0 (some parts 0BSD) | PSF notice |
| innoextract | zlib | zlib notice. Upstream unmaintained since 2025-02-06; ships with a stale-upstream note (decision 2). |
| UPX | GPL-2.0 with UPX exception | GPL-2.0 text and source offer |
| osslsigncode | GPL-3.0-or-later with OpenSSL linking exception | GPL-3.0 text and source offer; keep the exception |
| pyinstxtractor | GPL-3.0 | GPL-3.0 text and source offer. Use this, not pyinstxtractor-ng (decision 2). |
| @electron/asar | MIT | MIT notice |
| dnfile | MIT | MIT notice |
| YARA | BSD-3-Clause | BSD-3-Clause notice |
| signature-base (YARA rules) | Detection Rule License 1.1 | Keep author attribution, a link to the rule set and the DRL text. Drop rules whose meta licence differs. Never use v2.0 or earlier (decision 5). |
| binwalk v3 | MIT | MIT notice. Use v3 only. |
| androguard | Apache-2.0 | Apache-2.0 notice |
| CFR | MIT | MIT notice |

### Not shipped

- **Fall-back to Inspect, or not used:** ViperMonkey, XLMMacroDeobfuscator, pyOneNote, p7zip (replaced by 7-Zip), cabextract (7-Zip covers CAB), pyinstxtractor-ng, Qiling (decision 3), and the YARA-Forge rule bundle (decision 5).
- **Unchecked, so excluded until checked (decision 10):** Detect It Easy (Qt and database licences), box-js (npm dependency licences), msitools (upstream COPYING), ILSpy and ilspycmd (NuGet licence and .NET runtime).

## 2. Desktop shells

| Component | Licence | Status |
|---|---|---|
| Win11React code (`desktop-comparison/win11-final/`) | CC0 1.0 Universal (`desktop-comparison/win11-final/LICENSE`) | Code is cleared. |
| Win11React artwork (`public/img`: icons, wallpapers, logos) | No licence in the upstream repo | **Not cleared.** It includes icons named after Microsoft products and Windows-style wallpapers. Replace or withhold before public deployment (SPEC §14 item 13; decision 6). Until then production serves the project desktop. |
| Font Awesome 6.6.0 (`@fortawesome/*` in the Windows shell) | Icons CC BY 4.0; fonts SIL OFL 1.1 | Attribution required. The 6.x licence was read; the 7.x licence was not, and 7.x is not used. |
| macOS shell (`desktop-comparison/make-macos-final.mjs`, `previews/macos-final/`) | Unlicensed mirror | **Not cleared.** Replace before public deployment (SPEC §14 item 7). |

Other npm dependencies of the desktop shells are not audited in this file.

## 3. Renderer libraries (`ui/abyss/`)

Notices are in the named files. Retain each upstream licence text.

| Library | Licence | Notice file | Copyright |
|---|---|---|---|
| three.js | MIT | `ui/abyss/LICENSE-three.txt` | © 2010–2026 three.js authors |
| GSAP | GreenSock standard "no charge" licence | `ui/abyss/LICENSE-gsap.txt` | © 2008–2026 GreenSock |
| Lenis | MIT | `ui/abyss/LICENSE-lenis.txt` | © 2024 darkroom.engineering |
| postprocessing | zlib | `ui/abyss/LICENSE-postprocessing.txt` | © 2015 Raoul van Rüschen |
| Dioramas engine | MIT | `ui/abyss/LICENSE-dioramas.txt` | © 2026 Blendi. Includes local Detonation Timeline modifications (`ui/abyss/NOTICE.txt`). |

## 4. Fonts

| Font | Licence | Notice file | Copyright |
|---|---|---|---|
| Jersey 10 (`ui/abyss/fonts/Jersey10-Regular.woff`) | SIL OFL 1.1 | `ui/abyss/fonts/OFL-Jersey10.txt` | © 2023 The Soft Type Project Authors (https://github.com/scfried/soft-type-jersey) |

`AbyssPixelArrows.woff` was drawn for this project (`ui/abyss/NOTICE.txt`), so it is not third-party.

## 5. Art

| Asset | Licence or terms | Record | Obligations |
|---|---|---|---|
| Anglerfish 3D model (Dioramas project) | CC BY 4.0 | `ui/abyss/textures/abyss/legend/provenance.json`; footer of `ui/abyss/index.html` | The footer credits the Dioramas project and the licence. It does not name the model's creator or link to the licence. Check this against CC BY 4.0 before public deployment. |
| Skin, rock and sediment textures (ambientCG Leather037, Rock035, Ground054) | CC0 1.0 | `ui/abyss/index.html` footer | None |
| RetroDiffusion sprites (family stills, menu legend, Detonation hackathon set) | Provider terms apply; no open licence is claimed | `ui/abyss/pixel/provenance.json`, `licence` fields | The provider terms are not in this repository. Do not treat these sprites as CC0. |
| Flocking model | Inspiration only (wasm-boids by tokachi269, MIT); `ui/abyss/NOTICE.txt` records no copied code | `ui/abyss/NOTICE.txt` | None recorded |
| Procedural creature sculpts, `AbyssPixelArrows.woff`, schooling-fish bitmaps | Project-authored | `ui/abyss/NOTICE.txt` | None |
