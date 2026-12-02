import { PROMOTION_TYPE_LABEL, type PromotionSnapshot } from './domain';
import { describeRule, formatDate } from './format';

export interface FieldChange {
  field: string;
  before: string | null;
  after: string;
}

/** Fields shown in the history, with their (Spanish) label. */
const FIELDS: Array<{ label: string; value: (s: PromotionSnapshot) => string }> = [
  { label: 'Código', value: (s) => s.code },
  { label: 'Nombre', value: (s) => s.name },
  { label: 'Categoría', value: (s) => s.categoryName },
  { label: 'Tipo', value: (s) => PROMOTION_TYPE_LABEL[s.type] ?? s.type },
  { label: 'Regla', value: (s) => describeRule(s, s.productName) },
  { label: 'Desde', value: (s) => formatDate(s.validFrom) },
  { label: 'Hasta', value: (s) => formatDate(s.validTo) },
  { label: 'Estado', value: (s) => (s.active ? 'Activa' : 'Inactiva') },
];

/**
 * Readable differences between two history snapshots. On a creation
 * (no previous values) it returns every field with `before = null`.
 * Already-formatted values are compared, so JSON key order does not matter.
 */
export function changesBetween(
  before: PromotionSnapshot | null,
  after: PromotionSnapshot,
): FieldChange[] {
  return FIELDS.flatMap(({ label, value }) => {
    const afterValue = value(after);
    const beforeValue = before ? value(before) : null;
    return beforeValue === afterValue
      ? []
      : [{ field: label, before: beforeValue, after: afterValue }];
  });
}
