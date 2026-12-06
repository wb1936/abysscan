# parent → e2e: randomized welcome banner in fish-scene E2E

Status: **Resolved.** `tools/e2e/fish-scenes-e2e.mjs` now excludes the welcome notification using the current world's first name instead of hard-coding Dana.

Validation: `node tools/e2e/fish-scenes-e2e.mjs jerusalem` passed 34/34 checks across Windows and macOS with the randomized visitor. No product scene change was needed.