import 'server-only';
import { NextResponse } from 'next/server';
import { configAmbiente } from '@/config/ambientes';
import { ErrorNegocio } from './errores';

/** Respuesta JSON uniforme para errores en route handlers. */
export function respuestaError(error: unknown): NextResponse {
  if (error instanceof ErrorNegocio) {
    return NextResponse.json(
      { codigo: error.codigo, mensaje: error.message },
      { status: error.status },
    );
  }
  console.error('[api] error inesperado', error);
  const detalle =
    configAmbiente().erroresDetallados && error instanceof Error ? error.message : undefined;
  return NextResponse.json(
    { codigo: 'ERROR_INTERNO', mensaje: 'Ocurrió un error inesperado.', detalle },
    { status: 500 },
  );
}

/** Parsea un id de ruta entero positivo; devuelve null si no es válido. */
export function parsearId(valor: string): number | null {
  if (!/^\d{1,9}$/.test(valor)) return null;
  const id = Number(valor);
  return id > 0 ? id : null;
}
