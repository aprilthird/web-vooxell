import { existsSync } from 'node:fs';
import path from 'node:path';
import type { NextConfig } from 'next';

/* -----------------------------------------------------------------------------
 * Next.js configuration split by environment (local | qa | production).
 *
 * - APP_ENV selects the *build* settings in this file (source maps, logging,
 *   headers). *Runtime* settings (connection pool, monitoring interval, error
 *   detail) live in src/config/environments.ts.
 * - Secrets are NEVER here: they arrive through environment variables.
 * ---------------------------------------------------------------------------*/

const repoRoot = path.resolve(process.cwd(), '../..');

// In development a single .env at the monorepo root is used (the same one docker
// compose reads). Variables already defined in the environment take precedence.
const rootEnvFile = path.join(repoRoot, '.env');
if (existsSync(rootEnvFile)) {
  process.loadEnvFile(rootEnvFile);
}

const ENVIRONMENTS = ['local', 'qa', 'production'] as const;
type Environment = (typeof ENVIRONMENTS)[number];

const appEnv = (process.env.APP_ENV ?? 'local') as Environment;
if (!ENVIRONMENTS.includes(appEnv)) {
  throw new Error(`Invalid APP_ENV: "${appEnv}". Allowed values: ${ENVIRONMENTS.join(', ')}`);
}

const perEnvironment: Record<Environment, Partial<NextConfig>> = {
  local: {
    productionBrowserSourceMaps: true,
    logging: { fetches: { fullUrl: true } },
  },
  qa: {
    productionBrowserSourceMaps: true,
  },
  production: {
    productionBrowserSourceMaps: false,
  },
};

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  // Self-contained Node server in .next/standalone (lightweight Docker image).
  output: 'standalone',
  // Monorepo: tracing and Turbopack must see the root to include @vooxell/ui-kit.
  outputFileTracingRoot: repoRoot,
  turbopack: { root: repoRoot },
  reactStrictMode: true,
  // Next 16.4 generates AGENTS.md for AI assistants; it is not part of the deliverable.
  agentRules: false,
  poweredByHeader: false,
  // The SQL Server driver (tedious) is loaded from node_modules, not bundled.
  serverExternalPackages: ['mssql'],
  env: {
    NEXT_PUBLIC_APP_ENV: appEnv,
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  ...perEnvironment[appEnv],
};

export default nextConfig;
