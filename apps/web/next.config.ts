import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Dev proxy: the browser only talks to this origin (localhost:3000), Next forwards
  // to the services. Same origin = no CORS, and the refresh cookie (path=/auth) works.
  // Keep the paths exactly as the services define them: no /api prefix.
  async rewrites() {
    return [
      {
        source: '/auth/:path*',
        destination: 'http://localhost:4001/auth/:path*',
      },
      // chat service mounts its routers at /conversations and /messages (no /chat prefix)
      {
        source: '/conversations/:path*',
        destination: 'http://localhost:4002/conversations/:path*',
      },
      {
        source: '/messages/:path*',
        destination: 'http://localhost:4002/messages/:path*',
      },
      {
        source: '/favorites/:path*',
        destination: 'http://localhost:4002/favorites/:path*',
      },
      {
        source: '/blocks/:path*',
        destination: 'http://localhost:4002/blocks/:path*',
      },
      // Settings → Privacy that the chat service checks (who can add me)
      {
        source: '/privacy/:path*',
        destination: 'http://localhost:4002/privacy/:path*',
      },
      // ws-gateway: only the ticket request goes through here (its CORS allows :5173, not :3000).
      // The WebSocket itself connects straight to ws://localhost:4003?ticket=...
      { source: '/ws-ticket', destination: 'http://localhost:4003/ws-ticket' },
      {
        source: '/notifications/:path*',
        destination: 'http://localhost:4004/notifications/:path*',
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
