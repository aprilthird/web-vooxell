import 'server-only';
import { NextResponse } from 'next/server';
import { environmentConfig } from '@/config/environments';
import { BusinessError } from './errors';

/** Uniform JSON error response for route handlers: { code, message, detail? }. */
export function errorResponse(error: unknown): NextResponse {
  if (error instanceof BusinessError) {
    return NextResponse.json(
      { code: error.code, message: error.message },
      { status: error.status },
    );
  }
  console.error('[api] unexpected error', error);
  const detail =
    environmentConfig().detailedErrors && error instanceof Error ? error.message : undefined;
  return NextResponse.json(
    { code: 'INTERNAL_ERROR', message: 'Ocurrió un error inesperado.', detail },
    { status: 500 },
  );
}

/** Parses a positive integer route id; returns null if it is not valid. */
export function parseId(value: string): number | null {
  if (!/^\d{1,9}$/.test(value)) return null;
  const id = Number(value);
  return id > 0 ? id : null;
}
