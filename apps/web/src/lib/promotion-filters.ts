import { z } from 'zod';
import { PROMOTION_TYPES, VALIDITIES } from './domain';

export const PAGE_SIZES = [10, 20, 50] as const;
export const STATUS_FILTERS = ['active', 'inactive'] as const;

/**
 * List filters read from the URL (?category=&type=&status=&validity=&q=&page=&size=).
 * Invalid values are dropped with .catch(): a tampered URL never breaks the page.
 */
const filtersSchema = z.object({
  category: z.coerce.number().int().positive().optional().catch(undefined),
  type: z.enum(PROMOTION_TYPES).optional().catch(undefined),
  status: z.enum(STATUS_FILTERS).optional().catch(undefined),
  validity: z.enum(VALIDITIES).optional().catch(undefined),
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .catch(undefined)
    .transform((value) => value || undefined),
  page: z.coerce.number().int().min(1).max(100_000).catch(1).default(1),
  size: z.coerce
    .number()
    .refine((value) => (PAGE_SIZES as readonly number[]).includes(value))
    .optional()
    .catch(undefined),
});

export type UrlFilters = z.output<typeof filtersSchema>;

type SearchParams = Record<string, string | string[] | undefined>;

export function parseFilters(searchParams: SearchParams): UrlFilters {
  const flat = Object.fromEntries(
    Object.entries(searchParams).map(([key, value]) => [
      key,
      (Array.isArray(value) ? value[0] : value) || undefined,
    ]),
  );
  return filtersSchema.parse(flat);
}

/** Query string with the filters (omitting empty ones) plus the given changes. */
export function buildQuery(filters: UrlFilters, changes: Partial<UrlFilters> = {}): string {
  const merged = { ...filters, ...changes };
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(merged)) {
    if (value === undefined || value === null || value === '') continue;
    if (key === 'page' && value === 1) continue;
    params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}
