# ModPlatform companion
Single-file Node 18+ program (no dependencies). Polls `/api/v1/device/queue` with a device token, downloads each mod, checks SHA-256, copies it into the configured game folder and reports `done` or `failed`.
`node modplatform-companion.mjs setup | once | run`. Config: `~/.modplatform-companion.json` (override with `MODPLATFORM_CONFIG`). Served by the site at `/companion/download`.
