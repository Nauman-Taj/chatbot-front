import type { NextConfig } from "next";

const backendOrigin = (
  process.env.SCOOBY_BACKEND_ORIGIN ?? "https://chatbot-back-iota.vercel.app"
).replace(/\/+$/, "");

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: ["127.0.0.1"],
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
  async rewrites() {
    // Proxy API calls through the frontend origin so the session cookie is
    // first-party in browsers that block third-party cookies (notably Safari).
    return [
      {
        source: "/v1/:path*",
        destination: `${backendOrigin}/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
