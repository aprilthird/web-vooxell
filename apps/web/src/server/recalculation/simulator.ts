/**
 * SIMULATED price recalculation service.
 *
 * - Takes ~`durationMs` (60 s by default) and advances in equal `steps`.
 * - On every step it reports progress + heartbeat to the database (the source of truth).
 * - Fails at random with probability `failureRate` (~20%) on a random step.
 * - If the database says the run is no longer active (e.g. marked as orphaned),
 *   it stops without overwriting the status.
 *
 * Dependencies (repository, clock, randomness) are injected so it can be tested
 * with Vitest without waiting 60 seconds or needing SQL Server.
 */

export interface SimulationRepository {
  reportProgress(id: number, progress: number, processedProducts: number): Promise<boolean>;
  finish(id: number, status: 'OK' | 'ERROR', message: string): Promise<void>;
}

export interface SimulationOptions {
  durationMs: number;
  failureRate: number;
  steps?: number;
  random?: () => number;
  wait?: (ms: number) => Promise<void>;
  logger?: Pick<Console, 'info' | 'error'>;
}

export type SimulationResult = 'OK' | 'ERROR' | 'INTERRUPTED';

/** Messages stored in the database and shown to the user, hence in Spanish. */
const SIMULATED_ERRORS = [
  'Error simulado: timeout al consultar el servicio de precios externo.',
  'Error simulado: se perdió la conexión con el ERP durante la sincronización.',
  'Error simulado: lista de precios del proveedor con formato inválido.',
  'Error simulado: bloqueo prolongado en la tabla de precios.',
];

export class SimulatedError extends Error {
  override name = 'SimulatedError';
}

const defaultWait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function runSimulation(
  id: number,
  totalProducts: number,
  repository: SimulationRepository,
  options: SimulationOptions,
): Promise<SimulationResult> {
  const steps = Math.max(1, options.steps ?? 60);
  const random = options.random ?? Math.random;
  const wait = options.wait ?? defaultWait;
  const log = options.logger ?? console;
  const stepMs = options.durationMs / steps;

  // Decide up front whether this run will fail and on which step.
  const willFail = random() < options.failureRate;
  const failureStep = willFail ? 1 + Math.floor(random() * (steps - 1)) : -1;

  log.info(
    `[recalculation #${id}] start (${steps} steps, fails=${willFail ? `step ${failureStep}` : 'no'})`,
  );

  try {
    // PENDIENTE -> EN_CURSO
    if (!(await repository.reportProgress(id, 0, 0))) return 'INTERRUPTED';

    for (let step = 1; step <= steps; step++) {
      await wait(stepMs);

      if (step === failureStep) {
        const index = Math.floor(random() * SIMULATED_ERRORS.length);
        throw new SimulatedError(SIMULATED_ERRORS[index] ?? SIMULATED_ERRORS[0]);
      }

      if (step < steps) {
        const progress = Math.floor((step * 100) / steps);
        const processed = Math.floor((totalProducts * step) / steps);
        const stillActive = await repository.reportProgress(id, progress, processed);
        if (!stillActive) {
          log.info(`[recalculation #${id}] stopped: the run is no longer active`);
          return 'INTERRUPTED';
        }
      }
    }

    await repository.finish(
      id,
      'OK',
      `Recálculo completado: ${totalProducts} productos actualizados.`,
    );
    log.info(`[recalculation #${id}] OK`);
    return 'OK';
  } catch (error) {
    const message =
      error instanceof SimulatedError
        ? error.message
        : `Error inesperado: ${error instanceof Error ? error.message : String(error)}`;
    log.error(`[recalculation #${id}] ERROR: ${message}`);
    try {
      await repository.finish(id, 'ERROR', message);
    } catch (finishError) {
      // If not even the error can be recorded, the heartbeat stops updating and
      // the run is automatically marked as orphaned.
      log.error(`[recalculation #${id}] could not record the error`, finishError);
    }
    return 'ERROR';
  }
}
