import 'server-only';
import type { EjecucionRecalculo } from '@/lib/dominio';
import { env } from '../env';
import { finalizarEjecucion, iniciarEjecucion, reportarAvance } from '../repositorios/recalculo';
import { ejecutarSimulacion } from './simulador';

/**
 * Registra la ejecución en BD (PENDIENTE) y devuelve de inmediato.
 * El proceso largo se ejecuta aparte con `programar` (en el route handler se usa
 * `after()` de Next.js, que corre el trabajo después de enviar la respuesta).
 */
export async function lanzarRecalculo(
  programar: (tarea: () => Promise<unknown>) => void,
): Promise<EjecucionRecalculo> {
  const { APP_USER, RECALCULO_DURACION_MS, RECALCULO_PROBABILIDAD_FALLO } = env();
  const ejecucion = await iniciarEjecucion(APP_USER);

  programar(() =>
    ejecutarSimulacion(
      ejecucion.id,
      ejecucion.productosTotal,
      { reportarAvance, finalizar: finalizarEjecucion },
      { duracionMs: RECALCULO_DURACION_MS, probabilidadFallo: RECALCULO_PROBABILIDAD_FALLO },
    ),
  );

  return ejecucion;
}
