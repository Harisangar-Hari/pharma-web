import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["**.devtunnels.ms", "**.app.github.dev"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "picsum.photos",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "fastly.picsum.photos",
        pathname: "/**",
      },
    ],
  },
  experimental: {
    agentFeedback: true,
    // Uploads accept files up to 5 MB; Server Actions default to 1 MB.
    serverActions: {
      bodySizeLimit: "8mb",
      allowedOrigins: [
        "localhost:3000",
        ...(process.env.NODE_ENV === "development"
          ? ["**.devtunnels.ms", "**.app.github.dev"]
          : []),
      ],
    },
  },
  cacheComponents: false,
  partialPrefetching: false,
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
