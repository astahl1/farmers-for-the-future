import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Field plans and Planting became one page; saved links still work.
  redirects: async () => [
    { source: "/plans", destination: "/crops", permanent: false },
    { source: "/planting", destination: "/crops#when-to-plant", permanent: false },
  ],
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
