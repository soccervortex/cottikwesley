/** Public base URL (no trailing slash). Override with NEXT_PUBLIC_SITE_URL; default is production. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://modplatform.stratahost.xyz").trim().replace(/\/+$/, "");
