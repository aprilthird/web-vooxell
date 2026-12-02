import 'server-only';
import type { RecalculationRun } from '@/lib/domain';
import { env } from '../env';
import { finishRun, reportProgress, startRun } from '../repositories/recalculations';
import { runSimulation } from './simulator';

/**
 * Registers the run in the database (PENDIENTE) and returns immediately.
 * The long process runs separately through `schedule` (the route handler passes
 * Next.js `after()`, which runs the work after the response has been sent).
 */
export async function launchRecalculation(
  schedule: (task: () => Promise<unknown>) => void,
): Promise<RecalculationRun> {
  const { APP_USER, RECALCULATION_DURATION_MS, RECALCULATION_FAILURE_RATE } = env();
  const run = await startRun(APP_USER);

  schedule(() =>
    runSimulation(
      run.id,
      run.totalProducts,
      { reportProgress, finish: finishRun },
      { durationMs: RECALCULATION_DURATION_MS, failureRate: RECALCULATION_FAILURE_RATE },
    ),
  );

  return run;
}
