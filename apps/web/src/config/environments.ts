/**
 * NON-secret runtime configuration per environment, selected with APP_ENV.
 * Secrets (database credentials) only come from environment variables: see src/server/env.ts.
 */
export const ENVIRONMENTS = ['local', 'qa', 'production'] as const;
export type Environment = (typeof ENVIRONMENTS)[number];

export interface EnvironmentConfig {
  label: string;
  /** Maximum connections in the SQL Server pool. */
  poolMax: number;
  /** How often the SSE stream reads the recalculation status. */
  monitorIntervalMs: number;
  /** Seconds without a heartbeat before a run is considered orphaned. */
  heartbeatTimeoutSeconds: number;
  /** Whether technical details of unexpected errors are shown to the user. */
  detailedErrors: boolean;
  /** Time zone used to display dates and to compute "today" for validity. */
  timeZone: string;
  defaultPageSize: number;
}

const configs: Record<Environment, EnvironmentConfig> = {
  local: {
    label: 'Local',
    poolMax: 5,
    monitorIntervalMs: 1000,
    heartbeatTimeoutSeconds: 30,
    detailedErrors: true,
    timeZone: 'America/Santiago',
    defaultPageSize: 10,
  },
  qa: {
    label: 'QA',
    poolMax: 10,
    monitorIntervalMs: 1000,
    heartbeatTimeoutSeconds: 30,
    detailedErrors: true,
    timeZone: 'America/Santiago',
    defaultPageSize: 10,
  },
  production: {
    label: 'Producción',
    poolMax: 20,
    monitorIntervalMs: 1500,
    heartbeatTimeoutSeconds: 60,
    detailedErrors: false,
    timeZone: 'America/Santiago',
    defaultPageSize: 20,
  },
};

export function isEnvironment(value: unknown): value is Environment {
  return typeof value === 'string' && (ENVIRONMENTS as readonly string[]).includes(value);
}

export function currentEnvironment(): Environment {
  const value = process.env.APP_ENV ?? process.env.NEXT_PUBLIC_APP_ENV ?? 'local';
  return isEnvironment(value) ? value : 'local';
}

export function environmentConfig(
  environment: Environment = currentEnvironment(),
): EnvironmentConfig {
  return configs[environment];
}
