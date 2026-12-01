/**
 * Servicio SIMULADO de recálculo de precios.
 *
 * - Dura ~`duracionMs` (60 s por defecto) y avanza en `pasos` iguales.
 * - En cada paso reporta progreso + latido en la BD (fuente de verdad del estado).
 * - Falla al azar con probabilidad `probabilidadFallo` (~20%) en un paso aleatorio.
 * - Si la BD indica que la ejecución dejó de estar activa (p. ej. marcada huérfana),
 *   se detiene sin pisar el estado.
 *
 * Las dependencias (repositorio, reloj, azar) se inyectan para poder probarlo
 * con Vitest sin esperar 60 segundos ni depender de SQL Server.
 */

export interface RepositorioSimulacion {
  reportarAvance(id: number, progreso: number, productosProcesados: number): Promise<boolean>;
  finalizar(id: number, estado: 'OK' | 'ERROR', mensaje: string): Promise<void>;
}

export interface OpcionesSimulacion {
  duracionMs: number;
  probabilidadFallo: number;
  pasos?: number;
  aleatorio?: () => number;
  esperar?: (ms: number) => Promise<void>;
  registrar?: Pick<Console, 'info' | 'error'>;
}

export type ResultadoSimulacion = 'OK' | 'ERROR' | 'INTERRUMPIDA';

const ERRORES_SIMULADOS = [
  'Error simulado: timeout al consultar el servicio de precios externo.',
  'Error simulado: se perdió la conexión con el ERP durante la sincronización.',
  'Error simulado: lista de precios del proveedor con formato inválido.',
  'Error simulado: bloqueo prolongado en la tabla de precios.',
];

export class ErrorSimulado extends Error {
  override name = 'ErrorSimulado';
}

const esperarPorDefecto = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function ejecutarSimulacion(
  id: number,
  productosTotal: number,
  repositorio: RepositorioSimulacion,
  opciones: OpcionesSimulacion,
): Promise<ResultadoSimulacion> {
  const pasos = Math.max(1, opciones.pasos ?? 60);
  const aleatorio = opciones.aleatorio ?? Math.random;
  const esperar = opciones.esperar ?? esperarPorDefecto;
  const log = opciones.registrar ?? console;
  const intervaloMs = opciones.duracionMs / pasos;

  // Se decide de antemano si esta ejecución fallará y en qué paso.
  const fallara = aleatorio() < opciones.probabilidadFallo;
  const pasoDeFallo = fallara ? 1 + Math.floor(aleatorio() * (pasos - 1)) : -1;

  log.info(
    `[recalculo #${id}] inicio (${pasos} pasos, falla=${fallara ? `paso ${pasoDeFallo}` : 'no'})`,
  );

  try {
    // PENDIENTE -> EN_CURSO
    if (!(await repositorio.reportarAvance(id, 0, 0))) return 'INTERRUMPIDA';

    for (let paso = 1; paso <= pasos; paso++) {
      await esperar(intervaloMs);

      if (paso === pasoDeFallo) {
        const indice = Math.floor(aleatorio() * ERRORES_SIMULADOS.length);
        throw new ErrorSimulado(ERRORES_SIMULADOS[indice] ?? ERRORES_SIMULADOS[0]);
      }

      if (paso < pasos) {
        const progreso = Math.floor((paso * 100) / pasos);
        const procesados = Math.floor((productosTotal * paso) / pasos);
        const sigueActiva = await repositorio.reportarAvance(id, progreso, procesados);
        if (!sigueActiva) {
          log.info(`[recalculo #${id}] detenido: la ejecución ya no está activa`);
          return 'INTERRUMPIDA';
        }
      }
    }

    await repositorio.finalizar(
      id,
      'OK',
      `Recálculo completado: ${productosTotal} productos actualizados.`,
    );
    log.info(`[recalculo #${id}] OK`);
    return 'OK';
  } catch (error) {
    const mensaje =
      error instanceof ErrorSimulado
        ? error.message
        : `Error inesperado: ${error instanceof Error ? error.message : String(error)}`;
    log.error(`[recalculo #${id}] ERROR: ${mensaje}`);
    try {
      await repositorio.finalizar(id, 'ERROR', mensaje);
    } catch (errorFinal) {
      // Si ni siquiera se puede registrar el error, el latido dejará de
      // actualizarse y la ejecución se marcará huérfana automáticamente.
      log.error(`[recalculo #${id}] no se pudo registrar el error`, errorFinal);
    }
    return 'ERROR';
  }
}
