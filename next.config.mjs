/** @type {import("next").NextConfig} */
export default {
  experimental: { serverComponentsExternalPackages: ["better-sqlite3", "sharp"] },
  poweredByHeader: false,
  images: { formats: ["image/webp"], minimumCacheTTL: 86400 },
};
