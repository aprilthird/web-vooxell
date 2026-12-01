import 'server-only';
import { configAmbiente } from '@/config/ambientes';
import type { EjecucionRecalculo, EstadoRecalculo, Pagina } from '@/lib/dominio';
import { ejecutarSp, filas, p, sql } from '../db';

interface FilaEjecucion {
  id: number;
  estado: EstadoRecalculo;
  progreso: number;
  iniciado_por: string;
  inicio: Date;
  fin: Date | null;
  productos_total: number;
  productos_procesados: number;
  mensaje: string | null;
}

function mapear(fila: FilaEjecucion): EjecucionRecalculo {
  return {
    id: fila.id,
    estado: fila.estado,
    progreso: fila.progreso,
    iniciadoPor: fila.iniciado_por,
    inicio: fila.inicio.toISOString(),
    fin: fila.fin ? fila.fin.toISOString() : null,
    productosTotal: fila.productos_total,
    productosProcesados: fila.productos_procesados,
    mensaje: fila.mensaje,
  };
}

/** Crea la ejecución en estado PENDIENTE. Lanza RECALCULO_EN_CURSO si ya hay una activa. */
export async function iniciarEjecucion(usuario: string): Promise<EjecucionRecalculo> {
  const resultado = await ejecutarSp('dbo.usp_recalculo_iniciar', [
    p('usuario', sql.NVarChar(100), usuario),
    p('segundos_sin_latido', sql.Int, configAmbiente().segundosSinLatido),
  ]);
  const [fila] = filas<FilaEjecucion>(resultado);
  if (!fila) throw new Error('El procedimiento no devolvió la ejecución creada.');
  return mapear(fila);
}

export async function obtenerEjecucion(id: number): Promise<EjecucionRecalculo | null> {
  const resultado = await ejecutarSp('dbo.usp_recalculo_obtener', [p('id', sql.Int, id)]);
  const [fila] = filas<FilaEjecucion>(resultado);
  return fila ? mapear(fila) : null;
}

/** Ejecución activa actual (marcando antes como ERROR las que quedaron huérfanas). */
export async function obtenerEjecucionActiva(): Promise<EjecucionRecalculo | null> {
  await ejecutarSp('dbo.usp_recalculo_marcar_huerfanas', [
    p('segundos_sin_latido', sql.Int, configAmbiente().segundosSinLatido),
  ]);
  const resultado = await ejecutarSp('dbo.usp_recalculo_activa');
  const [fila] = filas<FilaEjecucion>(resultado);
  return fila ? mapear(fila) : null;
}

export async function listarEjecuciones(
  pagina: number,
  tamanoPagina: number,
): Promise<Pagina<EjecucionRecalculo>> {
  const resultado = await ejecutarSp('dbo.usp_recalculo_listar', [
    p('pagina', sql.Int, pagina),
    p('tamano_pagina', sql.Int, tamanoPagina),
  ]);
  const [conteo] = filas<{ total: number }>(resultado, 0);
  return {
    total: conteo?.total ?? 0,
    filas: filas<FilaEjecucion>(resultado, 1).map(mapear),
    pagina,
    tamanoPagina,
  };
}

/** Devuelve false si la ejecución ya no está activa (el proceso debe detenerse). */
export async function reportarAvance(
  id: number,
  progreso: number,
  productosProcesados: number,
): Promise<boolean> {
  const resultado = await ejecutarSp('dbo.usp_recalculo_reportar_avance', [
    p('id', sql.Int, id),
    p('progreso', sql.TinyInt, progreso),
    p('productos_procesados', sql.Int, productosProcesados),
  ]);
  const [fila] = filas<{ filas_afectadas: number }>(resultado);
  return (fila?.filas_afectadas ?? 0) > 0;
}

export async function finalizarEjecucion(
  id: number,
  estado: Extract<EstadoRecalculo, 'OK' | 'ERROR'>,
  mensaje: string,
): Promise<void> {
  await ejecutarSp('dbo.usp_recalculo_finalizar', [
    p('id', sql.Int, id),
    p('estado', sql.VarChar(10), estado),
    p('mensaje', sql.NVarChar(500), mensaje.slice(0, 500)),
  ]);
}
