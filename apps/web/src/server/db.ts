import 'server-only';
import sql from 'mssql';
import { configAmbiente } from '@/config/ambientes';
import { env } from './env';
import { traducirErrorSql } from './errores';

/**
 * Pool de conexiones único por proceso. Se guarda en globalThis para que el
 * hot-reload de desarrollo no abra un pool nuevo en cada cambio de archivo.
 */
const globalConPool = globalThis as typeof globalThis & {
  __vooxellPool?: Promise<sql.ConnectionPool>;
};

function crearPool(): Promise<sql.ConnectionPool> {
  const e = env();
  const pool = new sql.ConnectionPool({
    server: e.DB_SERVER,
    port: e.DB_PORT,
    database: e.DB_NAME,
    user: e.DB_USER,
    password: e.DB_PASSWORD,
    pool: { max: configAmbiente(e.APP_ENV).poolMaximo, min: 0, idleTimeoutMillis: 30_000 },
    options: {
      encrypt: e.DB_ENCRYPT,
      trustServerCertificate: e.DB_TRUST_SERVER_CERTIFICATE,
      appName: 'vooxell-web',
    },
  });
  pool.on('error', (error) => console.error('[db] error en el pool', error));
  return pool.connect();
}

export function obtenerPool(): Promise<sql.ConnectionPool> {
  if (!globalConPool.__vooxellPool) {
    globalConPool.__vooxellPool = crearPool().catch((error: unknown) => {
      globalConPool.__vooxellPool = undefined; // permite reintentar en la próxima petición
      throw error;
    });
  }
  return globalConPool.__vooxellPool;
}

export type TipoSql = sql.ISqlType | (() => sql.ISqlType);

export interface ParametroSp {
  nombre: string;
  tipo: TipoSql;
  valor: unknown;
}

/** Atajo para declarar parámetros tipados. */
export const p = (nombre: string, tipo: TipoSql, valor: unknown): ParametroSp => ({
  nombre,
  tipo,
  valor,
});

/**
 * Ejecuta un procedimiento almacenado. Todos los valores viajan como parámetros
 * tipados (TDS RPC), nunca concatenados en el SQL: no hay superficie de inyección.
 */
export async function ejecutarSp(
  procedimiento: string,
  parametros: ParametroSp[] = [],
): Promise<sql.IProcedureResult<unknown>> {
  const pool = await obtenerPool();
  const request = pool.request();
  for (const parametro of parametros) {
    request.input(parametro.nombre, parametro.tipo, parametro.valor);
  }
  try {
    return await request.execute(procedimiento);
  } catch (error) {
    throw traducirErrorSql(error);
  }
}

/** Devuelve el result set N como arreglo de filas tipadas (vacío si no existe). */
export function filas<T>(resultado: sql.IProcedureResult<unknown>, indice = 0): T[] {
  return (resultado.recordsets as unknown as T[][])[indice] ?? [];
}

export { sql };
