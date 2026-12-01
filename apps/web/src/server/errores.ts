import 'server-only';

/** Errores de negocio lanzados por los procedimientos almacenados (THROW 51xxx). */
export type CodigoErrorNegocio =
  'VALIDACION' | 'NO_ENCONTRADO' | 'CONFLICTO_VERSION' | 'CODIGO_DUPLICADO' | 'RECALCULO_EN_CURSO';

const MAPA_SQL: Record<number, { codigo: CodigoErrorNegocio; status: number }> = {
  51000: { codigo: 'VALIDACION', status: 422 },
  51404: { codigo: 'NO_ENCONTRADO', status: 404 },
  51409: { codigo: 'CONFLICTO_VERSION', status: 409 },
  51410: { codigo: 'CODIGO_DUPLICADO', status: 409 },
  51423: { codigo: 'RECALCULO_EN_CURSO', status: 409 },
};

export class ErrorNegocio extends Error {
  constructor(
    readonly codigo: CodigoErrorNegocio,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ErrorNegocio';
  }
}

function numeroErrorSql(error: unknown): number | undefined {
  if (typeof error === 'object' && error !== null && 'number' in error) {
    const numero = (error as { number: unknown }).number;
    return typeof numero === 'number' ? numero : undefined;
  }
  return undefined;
}

/** Convierte errores de SQL Server con número conocido en ErrorNegocio; el resto pasa igual. */
export function traducirErrorSql(error: unknown): unknown {
  const numero = numeroErrorSql(error);
  const mapeo = numero !== undefined ? MAPA_SQL[numero] : undefined;
  if (mapeo && error instanceof Error) {
    return new ErrorNegocio(mapeo.codigo, error.message, mapeo.status);
  }
  return error;
}
