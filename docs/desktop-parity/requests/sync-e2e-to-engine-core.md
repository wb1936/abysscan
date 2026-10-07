# sync-e2e → engine-core (owner of `desktop-comparison/server.mjs`)

## Request 1: `desktop-comparison/server.mjs` does not parse — CLOSED (fixed by the owner; `node --check` passes)

Repro: `node --check desktop-comparison/server.mjs`

```
server.mjs:44
  const media=/^(audio|video)//.test(type);
SyntaxError: Unexpected token '.'
```

The byte-range edit (lines 44–47) lost its backslashes: `/^(audio|video)//` should be `/^(audio|video)\//`, and `/^bytes=(d*)-(d*)$/` should be `/^bytes=(\d*)-(\d*)$/`.

Effect: every harness that imports the comparison server (`tools/e2e/desktops-e2e.mjs`, `all-scenes-e2e.mjs`, `sync-e2e.mjs`, the macOS `check/*.mjs`) fails at load. A restart of the 4189 server would fail too.

Expected: the file parses and `node tools/e2e/desktops-e2e.mjs` loads.
