import { existsSync } from 'node:fs';
import path from 'node:path';
import type { NextConfig } from 'next';

/* -----------------------------------------------------------------------------
 * Configuración de Next.js separada por ambiente (local | qa | production).
 *
 * - APP_ENV decide los ajustes de *build* de este archivo (source maps, logging,
 *   cabeceras). Los ajustes de *runtime* (pool de conexiones, intervalo de
 *   monitoreo, detalle de errores) viven en src/config/ambientes.ts.
 * - Los secretos NUNCA están aquí: llegan por variables de entorno.
 * ---------------------------------------------------------------------------*/

const raizRepo = path.resolve(process.cwd(), '../..');

// En desarrollo usamos un único .env en la raíz del monorepo (el mismo que lee
// docker compose). Las variables ya definidas en el entorno tienen prioridad.
const envRaiz = path.join(raizRepo, '.env');
if (existsSync(envRaiz)) {
  process.loadEnvFile(envRaiz);
}

const AMBIENTES = ['local', 'qa', 'production'] as const;
type Ambiente = (typeof AMBIENTES)[number];

const appEnv = (process.env.APP_ENV ?? 'local') as Ambiente;
if (!AMBIENTES.includes(appEnv)) {
  throw new Error(`APP_ENV inválido: "${appEnv}". Valores permitidos: ${AMBIENTES.join(', ')}`);
}

const porAmbiente: Record<Ambiente, Partial<NextConfig>> = {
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

const cabecerasSeguridad = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  // Servidor Node autocontenido en .next/standalone (imagen Docker liviana).
  output: 'standalone',
  // Monorepo: el tracing y Turbopack deben ver la raíz para incluir @vooxell/ui-kit.
  outputFileTracingRoot: raizRepo,
  turbopack: { root: raizRepo },
  reactStrictMode: true,
  // Next 16.4 genera AGENTS.md para asistentes de IA; no forma parte de la entrega.
  agentRules: false,
  poweredByHeader: false,
  // Driver de SQL Server (tedious) se carga desde node_modules, no se empaqueta.
  serverExternalPackages: ['mssql'],
  env: {
    NEXT_PUBLIC_APP_ENV: appEnv,
  },
  async headers() {
    return [{ source: '/:path*', headers: cabecerasSeguridad }];
  },
  ...porAmbiente[appEnv],
};

export default nextConfig;
