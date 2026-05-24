import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // Dashboard pages must never be statically cached
  // (handled per-page with force-dynamic or cache: 'no-store')

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },

  // Experimental features
  experimental: {
    // Enable server actions (stable in Next 15, but listed here for clarity)
  },
};

export default withNextIntl(nextConfig);
