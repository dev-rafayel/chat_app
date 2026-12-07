// Values the browser needs. Only NEXT_PUBLIC_* variables reach browser code,
// and Next inlines them at build time, so always write the full
// process.env.NEXT_PUBLIC_... expression (no destructuring).
// Set them in apps/web/.env.local (restart `next dev` after changing).

// ws-gateway, connected to directly (not through the Next proxy).
// In production: wss://... (browsers block ws:// on https pages).
export const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? 'ws://localhost:4003';
