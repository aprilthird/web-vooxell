import 'server-only';

/** Business errors raised by the stored procedures (THROW 51xxx). */
export type BusinessErrorCode =
  'VALIDATION' | 'NOT_FOUND' | 'VERSION_CONFLICT' | 'DUPLICATE_CODE' | 'RECALCULATION_IN_PROGRESS';

const SQL_ERROR_MAP: Record<number, { code: BusinessErrorCode; status: number }> = {
  51000: { code: 'VALIDATION', status: 422 },
  51404: { code: 'NOT_FOUND', status: 404 },
  51409: { code: 'VERSION_CONFLICT', status: 409 },
  51410: { code: 'DUPLICATE_CODE', status: 409 },
  51423: { code: 'RECALCULATION_IN_PROGRESS', status: 409 },
};

export class BusinessError extends Error {
  constructor(
    readonly code: BusinessErrorCode,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'BusinessError';
  }
}

function sqlErrorNumber(error: unknown): number | undefined {
  if (typeof error === 'object' && error !== null && 'number' in error) {
    const value = (error as { number: unknown }).number;
    return typeof value === 'number' ? value : undefined;
  }
  return undefined;
}

/**
 * Turns SQL Server errors with a known number into a BusinessError; anything else
 * passes through unchanged. The message comes from the SP (Spanish, user-facing).
 */
export function translateSqlError(error: unknown): unknown {
  const errorNumber = sqlErrorNumber(error);
  const mapping = errorNumber !== undefined ? SQL_ERROR_MAP[errorNumber] : undefined;
  if (mapping && error instanceof Error) {
    return new BusinessError(mapping.code, error.message, mapping.status);
  }
  return error;
}
