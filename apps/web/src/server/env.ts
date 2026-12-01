import 'server-only';
import { z } from 'zod';
import { AMBIENTES } from '@/config/ambientes';

/**
 * Variables de entorno del servidor, validadas con zod al primer uso.
 * 'server-only' hace fallar el build si algún componente cliente importa este
 * módulo: las credenciales nunca pueden terminar en el bundle del navegador.
 */
const booleano = z
  .enum(['true', 'false', '1', '0'])
  .transform((valor) => valor === 'true' || valor === '1');

const esquemaEnv = z.object({
  APP_ENV: z.enum(AMBIENTES).default('local'),
  DB_SERVER: z.string().min(1),
  DB_PORT: z.coerce.number().int().positive().default(1433),
  DB_NAME: z.string().min(1),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  DB_ENCRYPT: booleano.default(true),
  DB_TRUST_SERVER_CERTIFICATE: booleano.default(false),
  APP_USER: z.string().min(1).max(100),
  RECALCULO_DURACION_MS: z.coerce.number().int().min(1000).default(60_000),
  RECALCULO_PROBABILIDAD_FALLO: z.coerce.number().min(0).max(1).default(0.2),
});

export type EnvServidor = z.infer<typeof esquemaEnv>;

let cache: EnvServidor | undefined;

export function env(): EnvServidor {
  if (!cache) {
    const resultado = esquemaEnv.safeParse(process.env);
    if (!resultado.success) {
      const detalle = resultado.error.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join('; ');
      throw new Error(`Configuración de entorno inválida (revisa .env): ${detalle}`);
    }
    cache = resultado.data;
  }
  return cache;
}
