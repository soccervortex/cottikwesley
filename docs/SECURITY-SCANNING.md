# Upload scanning

Every uploaded version starts as `scan_status='pending'` and is invisible to the public (list, download, search, API) until the scan ends `clean`. Owner and staff can see it. Results are stored per version in `version_scans` and shown on the mod page.

Steps (`src/lib/scan.ts`, `src/lib/scan-static.ts`):
1. Static checks: SHA-256, real file type versus extension, zip bomb (entry count, size ratio), path traversal, native files inside archives, PE import table (process injection, downloaders, keyboard hooks), suspicious strings (Discord webhooks, Telegram bots, hidden PowerShell) in class and dll files. Dependency hints are read from `fabric.mod.json`, `mods.toml` and Thunderstore `manifest.json`.
2. ClamAV when `CLAMAV_HOST` is set (plus the EICAR check).
3. VirusTotal when `VIRUSTOTAL_API_KEY` is set: hash lookup, upload when unknown (large files through upload_url), poll up to 3 minutes. Missing key or an unreachable API never blocks an upload; it is shown as "not available".

Verdicts: `flagged` (blocked: any high finding, 3 or more VirusTotal detections, antivirus hit), `review` (medium findings, 1 or 2 detections, VirusTotal still pending; staff decide), `clean`. Badge: **Verified Safe** only when VirusTotal also reported clean, otherwise **Basic checks passed**. Staff API: `GET/POST /api/v1/admin/scans` (approve, reject, rescan). Interrupted scans resume at startup.

Limits: heuristics only, obfuscated or managed code can still hide behaviour. The badge says so on the page.
