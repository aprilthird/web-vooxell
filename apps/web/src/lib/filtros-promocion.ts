import { z } from 'zod';
import { TIPOS_PROMOCION, VIGENCIAS } from './dominio';

export const TAMANOS_PAGINA = [10, 20, 50] as const;
export const ESTADOS_FILTRO = ['activa', 'inactiva'] as const;

/**
 * Filtros del listado leídos desde la URL (?categoria=&tipo=&estado=&vigencia=&q=&pagina=&tamano=).
 * Valores inválidos se descartan con .catch(): una URL manipulada nunca rompe la página.
 */
const esquemaFiltros = z.object({
  categoria: z.coerce.number().int().positive().optional().catch(undefined),
  tipo: z.enum(TIPOS_PROMOCION).optional().catch(undefined),
  estado: z.enum(ESTADOS_FILTRO).optional().catch(undefined),
  vigencia: z.enum(VIGENCIAS).optional().catch(undefined),
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .catch(undefined)
    .transform((valor) => valor || undefined),
  pagina: z.coerce.number().int().min(1).max(100_000).catch(1).default(1),
  tamano: z.coerce
    .number()
    .refine((valor) => (TAMANOS_PAGINA as readonly number[]).includes(valor))
    .optional()
    .catch(undefined),
});

export type FiltrosUrl = z.output<typeof esquemaFiltros>;

type SearchParams = Record<string, string | string[] | undefined>;

export function parsearFiltros(searchParams: SearchParams): FiltrosUrl {
  const plano = Object.fromEntries(
    Object.entries(searchParams).map(([clave, valor]) => [
      clave,
      (Array.isArray(valor) ? valor[0] : valor) || undefined,
    ]),
  );
  return esquemaFiltros.parse(plano);
}

/** Query string con los filtros (omitiendo vacíos) y los cambios indicados. */
export function construirQuery(filtros: FiltrosUrl, cambios: Partial<FiltrosUrl> = {}): string {
  const combinados = { ...filtros, ...cambios };
  const params = new URLSearchParams();
  for (const [clave, valor] of Object.entries(combinados)) {
    if (valor === undefined || valor === null || valor === '') continue;
    if (clave === 'pagina' && valor === 1) continue;
    params.set(clave, String(valor));
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}
