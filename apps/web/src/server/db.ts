import 'server-only';
import sql from 'mssql';
import { environmentConfig } from '@/config/environments';
import { env } from './env';
import { translateSqlError } from './errors';

/**
 * One connection pool per process. Kept on globalThis so development hot reload
 * does not open a new pool on every file change.
 */
const globalWithPool = globalThis as typeof globalThis & {
  __vooxellPool?: Promise<sql.ConnectionPool>;
};

function createPool(): Promise<sql.ConnectionPool> {
  const e = env();
  const pool = new sql.ConnectionPool({
    server: e.DB_SERVER,
    port: e.DB_PORT,
    database: e.DB_NAME,
    user: e.DB_USER,
    password: e.DB_PASSWORD,
    pool: { max: environmentConfig(e.APP_ENV).poolMax, min: 0, idleTimeoutMillis: 30_000 },
    options: {
      encrypt: e.DB_ENCRYPT,
      trustServerCertificate: e.DB_TRUST_SERVER_CERTIFICATE,
      appName: 'vooxell-web',
    },
  });
  pool.on('error', (error) => console.error('[db] pool error', error));
  return pool.connect();
}

export function getPool(): Promise<sql.ConnectionPool> {
  if (!globalWithPool.__vooxellPool) {
    globalWithPool.__vooxellPool = createPool().catch((error: unknown) => {
      globalWithPool.__vooxellPool = undefined; // allows retrying on the next request
      throw error;
    });
  }
  return globalWithPool.__vooxellPool;
}

export type SqlType = sql.ISqlType | (() => sql.ISqlType);

export interface SpParameter {
  name: string;
  type: SqlType;
  value: unknown;
}

/** Shorthand to declare typed SP parameters (names match the SQL @parameters). */
export const param = (name: string, type: SqlType, value: unknown): SpParameter => ({
  name,
  type,
  value,
});

/**
 * Executes a stored procedure. Every value travels as a typed parameter (TDS RPC),
 * never concatenated into SQL: there is no injection surface.
 */
export async function executeSp(
  procedure: string,
  parameters: SpParameter[] = [],
): Promise<sql.IProcedureResult<unknown>> {
  const pool = await getPool();
  const request = pool.request();
  for (const parameter of parameters) {
    request.input(parameter.name, parameter.type, parameter.value);
  }
  try {
    return await request.execute(procedure);
  } catch (error) {
    throw translateSqlError(error);
  }
}

/** Returns result set N as an array of typed rows (empty if it does not exist). */
export function rowsOf<T>(result: sql.IProcedureResult<unknown>, index = 0): T[] {
  return (result.recordsets as unknown as T[][])[index] ?? [];
}

export { sql };
