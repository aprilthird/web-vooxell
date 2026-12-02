import { describe, expect, it, vi } from 'vitest';
import { runSimulation, type SimulationRepository } from './simulator';

function fakeRepository(activeUntilCall = Infinity) {
  let calls = 0;
  const repo: SimulationRepository & { progressReports: number[] } = {
    progressReports: [],
    reportProgress: vi.fn(async (_id: number, progress: number) => {
      calls++;
      repo.progressReports.push(progress);
      return calls <= activeUntilCall;
    }),
    finish: vi.fn(async () => undefined),
  };
  return repo;
}

const silent = { info: () => undefined, error: () => undefined };
const noWait = () => Promise.resolve();

describe('runSimulation', () => {
  it('advances progress and finishes OK when it is not meant to fail', async () => {
    const repo = fakeRepository();
    const result = await runSimulation(1, 48, repo, {
      durationMs: 60_000,
      failureRate: 0.2,
      steps: 10,
      random: () => 0.99, // >= 0.2 => does not fail
      wait: noWait,
      logger: silent,
    });
    expect(result).toBe('OK');
    expect(repo.progressReports[0]).toBe(0); // PENDIENTE -> EN_CURSO
    expect(repo.progressReports.at(-1)).toBe(90);
    expect(repo.finish).toHaveBeenCalledWith(1, 'OK', expect.stringContaining('48 productos'));
  });

  it('fails and records ERROR when the random draw is below the probability', async () => {
    const repo = fakeRepository();
    const result = await runSimulation(2, 48, repo, {
      durationMs: 60_000,
      failureRate: 0.2,
      steps: 10,
      random: () => 0.1, // < 0.2 => fails
      wait: noWait,
      logger: silent,
    });
    expect(result).toBe('ERROR');
    expect(repo.finish).toHaveBeenCalledWith(2, 'ERROR', expect.stringMatching(/^Error simulado/));
  });

  it('stops without finishing if the run is no longer active', async () => {
    const repo = fakeRepository(3);
    const result = await runSimulation(3, 48, repo, {
      durationMs: 60_000,
      failureRate: 0,
      steps: 10,
      wait: noWait,
      logger: silent,
    });
    expect(result).toBe('INTERRUPTED');
    expect(repo.finish).not.toHaveBeenCalled();
  });

  it('honours the total duration: waits duration/steps on each step', async () => {
    const waits: number[] = [];
    await runSimulation(4, 10, fakeRepository(), {
      durationMs: 60_000,
      failureRate: 0,
      steps: 60,
      wait: async (ms) => {
        waits.push(ms);
      },
      logger: silent,
    });
    expect(waits).toHaveLength(60);
    expect(waits.reduce((a, b) => a + b, 0)).toBe(60_000);
  });

  it('with a 20% failure rate roughly 1 in 5 runs fails', async () => {
    let failures = 0;
    const total = 2000;
    for (let i = 0; i < total; i++) {
      const r = await runSimulation(i, 10, fakeRepository(), {
        durationMs: 10,
        failureRate: 0.2,
        steps: 2,
        wait: noWait,
        logger: silent,
      });
      if (r === 'ERROR') failures++;
    }
    expect(failures / total).toBeGreaterThan(0.15);
    expect(failures / total).toBeLessThan(0.25);
  });
});
