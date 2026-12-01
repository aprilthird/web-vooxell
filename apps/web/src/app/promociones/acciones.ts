'use server';

import { revalidatePath } from 'next/cache';
import type { z } from 'zod';
import type { Promocion } from '@/lib/dominio';
import { esquemaPromocion } from '@/lib/esquema-promocion';
import { env } from '@/server/env';
import { ErrorNegocio } from '@/server/errores';
import {
  actualizarPromocion,
  crearPromocion,
  obtenerPromocion,
} from '@/server/repositorios/promociones';

export type ResultadoGuardado =
  | { ok: true; id: number }
  | { ok: false; tipo: 'validacion'; mensaje: string; errores: Record<string, string> }
  | { ok: false; tipo: 'conflicto'; mensaje: string; actual: Promocion }
  | { ok: false; tipo: 'error'; mensaje: string };

function erroresPorCampo(error: z.ZodError): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const issue of error.issues) {
    const ruta = issue.path.join('.');
    errores[ruta] ??= issue.message;
  }
  return errores;
}

function resultadoDeError(error: unknown): ResultadoGuardado {
  if (error instanceof ErrorNegocio) {
    if (error.codigo === 'CODIGO_DUPLICADO') {
      return {
        ok: false,
        tipo: 'validacion',
        mensaje: error.message,
        errores: { codigo: error.message },
      };
    }
    if (error.codigo === 'VALIDACION') {
      return { ok: false, tipo: 'validacion', mensaje: error.message, errores: {} };
    }
    return { ok: false, tipo: 'error', mensaje: error.message };
  }
  console.error('[acciones promociones] error inesperado', error);
  return {
    ok: false,
    tipo: 'error',
    mensaje: 'No fue posible guardar la promoción. Intenta nuevamente.',
  };
}

/*
 * Las Server Actions son endpoints públicos: se vuelve a validar TODO con el
 * mismo esquema zod del formulario, sin confiar en lo que envía el cliente.
 */

export async function crearPromocionAccion(entrada: unknown): Promise<ResultadoGuardado> {
  const validacion = esquemaPromocion.safeParse(entrada);
  if (!validacion.success) {
    return {
      ok: false,
      tipo: 'validacion',
      mensaje: 'Revisa los campos marcados.',
      errores: erroresPorCampo(validacion.error),
    };
  }
  try {
    const creada = await crearPromocion(validacion.data, env().APP_USER);
    revalidatePath('/promociones');
    return { ok: true, id: creada.id };
  } catch (error) {
    return resultadoDeError(error);
  }
}

export async function actualizarPromocionAccion(
  id: unknown,
  version: unknown,
  entrada: unknown,
): Promise<ResultadoGuardado> {
  if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0 || typeof version !== 'string') {
    return { ok: false, tipo: 'error', mensaje: 'Solicitud inválida.' };
  }
  const validacion = esquemaPromocion.safeParse(entrada);
  if (!validacion.success) {
    return {
      ok: false,
      tipo: 'validacion',
      mensaje: 'Revisa los campos marcados.',
      errores: erroresPorCampo(validacion.error),
    };
  }
  try {
    await actualizarPromocion(id, version, validacion.data, env().APP_USER);
    revalidatePath('/promociones');
    revalidatePath(`/promociones/${id}`);
    return { ok: true, id };
  } catch (error) {
    // Conflicto de concurrencia: se devuelve la versión actual para mostrar el
    // conflicto y dejar que la persona decida, en lugar de sobrescribir.
    if (error instanceof ErrorNegocio && error.codigo === 'CONFLICTO_VERSION') {
      const actual = await obtenerPromocion(id);
      if (!actual) return { ok: false, tipo: 'error', mensaje: 'La promoción ya no existe.' };
      return { ok: false, tipo: 'conflicto', mensaje: error.message, actual };
    }
    return resultadoDeError(error);
  }
}
