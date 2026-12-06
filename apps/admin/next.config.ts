import { withSentryConfig } from '@sentry/nextjs/config';
import path from 'node:path';
import type { NextConfig } from 'next';

// Guvenlik basliklari her yanita eklenir (asagidaki headers()).
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
];

const nextConfig: NextConfig = {
  // Lets a production build live beside a running dev server (performance checks).
  distDir: process.env.NEXT_DIST_DIR || '.next',
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Pages visited in the last 30 s reopen instantly from the browser's cache; saving anything
  // (a server action) clears it, and a refresh always shows live data.
  experimental: { staleTimes: { dynamic: 30 } },
  // Hide the floating Next.js "N" dev indicator (development only; never shown in production).
  devIndicators: false,
  // Workspace packages are shipped as TypeScript source.
  transpilePackages: ['@betoniq/calculations', '@betoniq/shared', '@betoniq/validation'],
  turbopack: {
    root: path.join(process.cwd(), '..', '..'),
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default withSentryConfig(nextConfig, {
  org: 'kuzeyfibart',
  project: 'betoniq-web',
  // Source maps are uploaded when SENTRY_AUTH_TOKEN is set in the build environment (Netlify); without it the
  // build just logs an error and carries on (the site itself is unaffected).
  silent: !process.env.CI,
  widenClientFileUpload: true,
  webpack: { treeshake: { removeDebugLogging: true } },
});
