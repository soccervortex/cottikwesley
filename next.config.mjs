/** @type {import("next").NextConfig} */
export default {
  experimental: { serverComponentsExternalPackages: ["sharp"] },
  poweredByHeader: false,
  images: { formats: ["image/webp"], minimumCacheTTL: 86400 },
};
