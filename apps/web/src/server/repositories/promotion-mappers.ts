/*
 * Translation between the SQL layer (Spanish) and the application domain (English).
 *
 * The `parametros` JSON column keeps Spanish keys because dbo.fn_promocion_validar
 * and the seed scripts read them with JSON_VALUE('$.porcentaje', ...). This module is
 * the only place that knows both vocabularies, so the rest of the app is English-only.
 */
import type { PromotionRule, PromotionSnapshot, PromotionType } from '@/lib/domain';

type JsonObject = Record<string, unknown>;

const optionalNumber = (value: unknown): number | undefined =>
  value === null || value === undefined ? undefined : Number(value);

/** Domain rule -> JSON stored in promocion.parametros (only known keys are written). */
export function parametersToDb(rule: PromotionRule): string {
  switch (rule.type) {
    case 'PORCENTAJE':
      return JSON.stringify({ porcentaje: rule.parameters.percentage, tope: rule.parameters.cap });
    case 'MONTO_FIJO':
      return JSON.stringify({
        monto: rule.parameters.amount,
        compraMinima: rule.parameters.minPurchase,
      });
    case 'DOS_POR_UNO':
      return JSON.stringify({ productoId: rule.parameters.productId });
    case 'PRECIO_ESPECIAL':
      return JSON.stringify({ precio: rule.parameters.price });
  }
}

/** promocion.tipo + parametros (string or already-parsed object) -> domain rule. */
export function ruleFromDb(type: PromotionType, rawParameters: string | JsonObject): PromotionRule {
  const p: JsonObject =
    typeof rawParameters === 'string' ? (JSON.parse(rawParameters) as JsonObject) : rawParameters;
  switch (type) {
    case 'PORCENTAJE': {
      const cap = optionalNumber(p.tope);
      return {
        type,
        parameters: { percentage: Number(p.porcentaje), ...(cap !== undefined ? { cap } : {}) },
      };
    }
    case 'MONTO_FIJO':
      return {
        type,
        parameters: { amount: Number(p.monto), minPurchase: Number(p.compraMinima) },
      };
    case 'DOS_POR_UNO':
      return { type, parameters: { productId: Number(p.productoId) } };
    case 'PRECIO_ESPECIAL':
      return { type, parameters: { price: Number(p.precio) } };
  }
}

/** Shape of the JSON produced by dbo.fn_promocion_snapshot. */
interface DbSnapshot {
  codigo: string;
  nombre: string;
  categoria_id: number;
  categoria: string;
  tipo: PromotionType;
  parametros: JsonObject;
  producto: string | null;
  vigente_desde: string;
  vigente_hasta: string;
  activo: boolean;
}

/** History snapshot (JSON text from promocion_historial) -> domain snapshot. */
export function snapshotFromDb(json: string): PromotionSnapshot {
  const s = JSON.parse(json) as DbSnapshot;
  return {
    ...ruleFromDb(s.tipo, s.parametros ?? {}),
    code: s.codigo,
    name: s.nombre,
    categoryId: s.categoria_id,
    categoryName: s.categoria,
    productName: s.producto,
    validFrom: s.vigente_desde,
    validTo: s.vigente_hasta,
    active: Boolean(s.activo),
  };
}
