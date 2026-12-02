import 'server-only';
import { environmentConfig } from '@/config/environments';
import type { Page, RecalculationRun, RecalculationStatus } from '@/lib/domain';
import { executeSp, param, rowsOf, sql } from '../db';

/** Row of dbo.recalculo_ejecucion as returned by the usp_recalculo_* procedures. */
interface RunRow {
  id: number;
  estado: RecalculationStatus;
  progreso: number;
  iniciado_por: string;
  inicio: Date;
  fin: Date | null;
  productos_total: number;
  productos_procesados: number;
  mensaje: string | null;
}

function mapRun(row: RunRow): RecalculationRun {
  return {
    id: row.id,
    status: row.estado,
    progress: row.progreso,
    startedBy: row.iniciado_por,
    startedAt: row.inicio.toISOString(),
    finishedAt: row.fin ? row.fin.toISOString() : null,
    totalProducts: row.productos_total,
    processedProducts: row.productos_procesados,
    message: row.mensaje,
  };
}

/** Creates the run in PENDIENTE status. Throws RECALCULATION_IN_PROGRESS if one is already active. */
export async function startRun(user: string): Promise<RecalculationRun> {
  const result = await executeSp('dbo.usp_recalculo_iniciar', [
    param('usuario', sql.NVarChar(100), user),
    param('segundos_sin_latido', sql.Int, environmentConfig().heartbeatTimeoutSeconds),
  ]);
  const [row] = rowsOf<RunRow>(result);
  if (!row) throw new Error('The procedure did not return the created run.');
  return mapRun(row);
}

export async function getRun(id: number): Promise<RecalculationRun | null> {
  const result = await executeSp('dbo.usp_recalculo_obtener', [param('id', sql.Int, id)]);
  const [row] = rowsOf<RunRow>(result);
  return row ? mapRun(row) : null;
}

/** Current active run (orphaned runs are marked as ERROR first). */
export async function getActiveRun(): Promise<RecalculationRun | null> {
  await executeSp('dbo.usp_recalculo_marcar_huerfanas', [
    param('segundos_sin_latido', sql.Int, environmentConfig().heartbeatTimeoutSeconds),
  ]);
  const result = await executeSp('dbo.usp_recalculo_activa');
  const [row] = rowsOf<RunRow>(result);
  return row ? mapRun(row) : null;
}

export async function listRuns(page: number, pageSize: number): Promise<Page<RecalculationRun>> {
  const result = await executeSp('dbo.usp_recalculo_listar', [
    param('pagina', sql.Int, page),
    param('tamano_pagina', sql.Int, pageSize),
  ]);
  const [count] = rowsOf<{ total: number }>(result, 0);
  return {
    total: count?.total ?? 0,
    rows: rowsOf<RunRow>(result, 1).map(mapRun),
    page,
    pageSize,
  };
}

/** Returns false if the run is no longer active (the process must stop). */
export async function reportProgress(
  id: number,
  progress: number,
  processedProducts: number,
): Promise<boolean> {
  const result = await executeSp('dbo.usp_recalculo_reportar_avance', [
    param('id', sql.Int, id),
    param('progreso', sql.TinyInt, progress),
    param('productos_procesados', sql.Int, processedProducts),
  ]);
  const [row] = rowsOf<{ filas_afectadas: number }>(result);
  return (row?.filas_afectadas ?? 0) > 0;
}

export async function finishRun(
  id: number,
  status: Extract<RecalculationStatus, 'OK' | 'ERROR'>,
  message: string,
): Promise<void> {
  await executeSp('dbo.usp_recalculo_finalizar', [
    param('id', sql.Int, id),
    param('estado', sql.VarChar(10), status),
    param('mensaje', sql.NVarChar(500), message.slice(0, 500)),
  ]);
}
