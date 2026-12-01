/**
 * Configuración NO secreta por ambiente (runtime). Se selecciona con APP_ENV.
 * Los secretos (credenciales de BD) sólo vienen de variables de entorno: ver src/server/env.ts.
 */
export const AMBIENTES = ['local', 'qa', 'production'] as const;
export type Ambiente = (typeof AMBIENTES)[number];

export interface ConfigAmbiente {
  etiqueta: string;
  /** Máximo de conexiones del pool de SQL Server. */
  poolMaximo: number;
  /** Cada cuánto el stream SSE consulta el estado del recálculo. */
  intervaloMonitoreoMs: number;
  /** Segundos sin latido para considerar huérfana una ejecución. */
  segundosSinLatido: number;
  /** Si se muestran detalles técnicos de errores inesperados al usuario. */
  erroresDetallados: boolean;
  /** Zona horaria con la que se muestran fechas y se calcula "hoy" para la vigencia. */
  zonaHoraria: string;
  tamanoPaginaPorDefecto: number;
}

const configuraciones: Record<Ambiente, ConfigAmbiente> = {
  local: {
    etiqueta: 'Local',
    poolMaximo: 5,
    intervaloMonitoreoMs: 1000,
    segundosSinLatido: 30,
    erroresDetallados: true,
    zonaHoraria: 'America/Santiago',
    tamanoPaginaPorDefecto: 10,
  },
  qa: {
    etiqueta: 'QA',
    poolMaximo: 10,
    intervaloMonitoreoMs: 1000,
    segundosSinLatido: 30,
    erroresDetallados: true,
    zonaHoraria: 'America/Santiago',
    tamanoPaginaPorDefecto: 10,
  },
  production: {
    etiqueta: 'Producción',
    poolMaximo: 20,
    intervaloMonitoreoMs: 1500,
    segundosSinLatido: 60,
    erroresDetallados: false,
    zonaHoraria: 'America/Santiago',
    tamanoPaginaPorDefecto: 20,
  },
};

export function esAmbiente(valor: unknown): valor is Ambiente {
  return typeof valor === 'string' && (AMBIENTES as readonly string[]).includes(valor);
}

export function ambienteActual(): Ambiente {
  const valor = process.env.APP_ENV ?? process.env.NEXT_PUBLIC_APP_ENV ?? 'local';
  return esAmbiente(valor) ? valor : 'local';
}

export function configAmbiente(ambiente: Ambiente = ambienteActual()): ConfigAmbiente {
  return configuraciones[ambiente];
}
