import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ['@fixzeo/shared', '@fixzeo/ui-tokens'],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
