import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev proxy: the browser only talks to this origin (localhost:3000), Next forwards
  // to the services. Same origin = no CORS, and the refresh cookie (path=/auth) works.
  // Keep the paths exactly as the services define them: no /api prefix.
  async rewrites() {
    return [
      { source: '/auth/:path*', destination: 'http://localhost:4001/auth/:path*' },
      // chat service mounts its router at /conversations (no /chat prefix)
      { source: '/conversations/:path*', destination: 'http://localhost:4002/conversations/:path*' },
      // later: notification (4004)
    ];
  },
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
