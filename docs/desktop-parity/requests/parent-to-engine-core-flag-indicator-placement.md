# parent → engine-core: keep placed-flag markers off text

Status: **Open.** The `comet-cursor` quest can flag its installer checkbox on both OSes, but the placed-flag badge overlaps the trailing text of the long checkbox label (“Always trust software from Comet Cursor Co”) at 1440×900.

Evidence: `C:/Temp/vps-quests/comet-cursor-check-flags-visual-01/quest-comet-cursor-windows-checkbox-flags.png`, `quest-comet-cursor-macos-checkbox-flags.png`.

Please keep both the hover flag control and the placed-flag badge visible without covering label text or making the control hard to hit. Prefer a shared placement rule for keyed controls, clamped at viewport edges, over scene-specific label shortening. Verify on both shells with a long checkbox label and a small target near a window/viewport edge. The shared source is `ui/desktop/program-ui.js`; coordinate any rebuild of the vendored Windows/macOS copies with their owners.