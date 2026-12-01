import { describe, expect, it, vi } from 'vitest';
import { ejecutarSimulacion, type RepositorioSimulacion } from './simulador';

function repositorioFalso(activaHastaPaso = Infinity) {
  let llamadas = 0;
  const repo: RepositorioSimulacion & { avances: number[] } = {
    avances: [],
    reportarAvance: vi.fn(async (_id: number, progreso: number) => {
      llamadas++;
      repo.avances.push(progreso);
      return llamadas <= activaHastaPaso;
    }),
    finalizar: vi.fn(async () => undefined),
  };
  return repo;
}

const silencioso = { info: () => undefined, error: () => undefined };
const sinEspera = () => Promise.resolve();

describe('ejecutarSimulacion', () => {
  it('avanza el progreso y termina OK cuando no corresponde fallar', async () => {
    const repo = repositorioFalso();
    const resultado = await ejecutarSimulacion(1, 48, repo, {
      duracionMs: 60_000,
      probabilidadFallo: 0.2,
      pasos: 10,
      aleatorio: () => 0.99, // >= 0.2 => no falla
      esperar: sinEspera,
      registrar: silencioso,
    });
    expect(resultado).toBe('OK');
    expect(repo.avances[0]).toBe(0); // PENDIENTE -> EN_CURSO
    expect(repo.avances.at(-1)).toBe(90);
    expect(repo.finalizar).toHaveBeenCalledWith(1, 'OK', expect.stringContaining('48 productos'));
  });

  it('falla y registra ERROR cuando el azar cae bajo la probabilidad', async () => {
    const repo = repositorioFalso();
    const resultado = await ejecutarSimulacion(2, 48, repo, {
      duracionMs: 60_000,
      probabilidadFallo: 0.2,
      pasos: 10,
      aleatorio: () => 0.1, // < 0.2 => falla
      esperar: sinEspera,
      registrar: silencioso,
    });
    expect(resultado).toBe('ERROR');
    expect(repo.finalizar).toHaveBeenCalledWith(
      2,
      'ERROR',
      expect.stringMatching(/^Error simulado/),
    );
  });

  it('se detiene sin finalizar si la ejecución deja de estar activa', async () => {
    const repo = repositorioFalso(3);
    const resultado = await ejecutarSimulacion(3, 48, repo, {
      duracionMs: 60_000,
      probabilidadFallo: 0,
      pasos: 10,
      esperar: sinEspera,
      registrar: silencioso,
    });
    expect(resultado).toBe('INTERRUMPIDA');
    expect(repo.finalizar).not.toHaveBeenCalled();
  });

  it('respeta la duración total: espera duracion/pasos en cada paso', async () => {
    const esperas: number[] = [];
    await ejecutarSimulacion(4, 10, repositorioFalso(), {
      duracionMs: 60_000,
      probabilidadFallo: 0,
      pasos: 60,
      esperar: async (ms) => {
        esperas.push(ms);
      },
      registrar: silencioso,
    });
    expect(esperas).toHaveLength(60);
    expect(esperas.reduce((a, b) => a + b, 0)).toBe(60_000);
  });

  it('con 20% de probabilidad falla aproximadamente 1 de cada 5 ejecuciones', async () => {
    let fallos = 0;
    const total = 2000;
    for (let i = 0; i < total; i++) {
      const r = await ejecutarSimulacion(i, 10, repositorioFalso(), {
        duracionMs: 10,
        probabilidadFallo: 0.2,
        pasos: 2,
        esperar: sinEspera,
        registrar: silencioso,
      });
      if (r === 'ERROR') fallos++;
    }
    expect(fallos / total).toBeGreaterThan(0.15);
    expect(fallos / total).toBeLessThan(0.25);
  });
});
