import type { NextConfig } from 'next';
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'no-referrer' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
];

const backend = (process.env.BACKEND_URL ?? 'http://localhost:7070').replace(/\/+$/, '');

const config: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  /** Same-origin API proxy: keeps the admin session cookie first-party (see src/lib/api.ts). */
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${backend}/api/:path*` }];
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};
export default config;
