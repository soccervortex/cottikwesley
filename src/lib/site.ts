const list = (v?: string) => (v || "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
/** Public base URL (no trailing slash). Set NEXT_PUBLIC_SITE_URL to the primary domain; see MIGRATIE-DOMEIN.md. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://modplatform.stratahost.xyz").trim().replace(/\/+$/, "");
export const SITE_HOST = new URL(SITE_URL).host;
/** Optional cookie domain (for example ".example.com") so www and app subdomains share the session. Empty = host only. */
export const COOKIE_DOMAIN = (process.env.COOKIE_DOMAIN || "").trim() || undefined;
/** Hosts that permanently redirect (308) to SITE_URL, comma separated. Use the old domain during a migration. */
export const LEGACY_HOSTS = list(process.env.LEGACY_HOSTS);
/** Extra origins allowed to call the public GET API cross-origin (comma separated, full origins). SITE_URL is always allowed. */
export const CORS_ORIGINS = [SITE_URL.toLowerCase(), ...list(process.env.CORS_ORIGINS)];
/** Counters on the public pages stay hidden until real volume exists. Override per metric. */
export const STATS_MIN = { mods: Number(process.env.STATS_MIN_MODS ?? 25), downloads: Number(process.env.STATS_MIN_DOWNLOADS ?? 1000), creators: Number(process.env.STATS_MIN_CREATORS ?? 10) };
