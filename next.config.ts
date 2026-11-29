import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  // Discord Embedded App SDK proxy — required for Activity URL mapping
  async rewrites() {
    return [
      {
        source: "/.proxy/:path*",
        destination: "https://discord.com/:path*",
      },
    ];
  },
};

export default nextConfig;
