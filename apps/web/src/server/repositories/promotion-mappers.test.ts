import { describe, expect, it } from 'vitest';
import type { PromotionRule } from '@/lib/domain';
import { parametersToDb, ruleFromDb, snapshotFromDb } from './promotion-mappers';

describe('SQL (Spanish) <-> domain (English) mapping', () => {
  const rules: PromotionRule[] = [
    { type: 'PORCENTAJE', parameters: { percentage: 15, cap: 10000 } },
    { type: 'PORCENTAJE', parameters: { percentage: 10 } },
    { type: 'MONTO_FIJO', parameters: { amount: 3000, minPurchase: 20000 } },
    { type: 'DOS_POR_UNO', parameters: { productId: 7 } },
    { type: 'PRECIO_ESPECIAL', parameters: { price: 9990 } },
  ];

  it.each(rules)('round-trips $type through the parametros column', (rule) => {
    expect(ruleFromDb(rule.type, parametersToDb(rule))).toEqual(rule);
  });

  it('writes the Spanish keys that dbo.fn_promocion_validar reads', () => {
    expect(
      JSON.parse(parametersToDb({ type: 'MONTO_FIJO', parameters: { amount: 1, minPurchase: 2 } })),
    ).toEqual({ monto: 1, compraMinima: 2 });
    // An undefined optional cap is not written at all.
    expect(parametersToDb({ type: 'PORCENTAJE', parameters: { percentage: 5 } })).toBe(
      '{"porcentaje":5}',
    );
  });

  it('maps a history snapshot produced by dbo.fn_promocion_snapshot', () => {
    const json = JSON.stringify({
      codigo: 'PROMO-001',
      nombre: 'Uno',
      categoria_id: 3,
      categoria: 'Deportes',
      tipo: 'DOS_POR_UNO',
      parametros: { productoId: 12 },
      producto: 'Pelota',
      vigente_desde: '2026-12-01',
      vigente_hasta: '2026-12-31',
      activo: true,
    });
    expect(snapshotFromDb(json)).toEqual({
      code: 'PROMO-001',
      name: 'Uno',
      categoryId: 3,
      categoryName: 'Deportes',
      type: 'DOS_POR_UNO',
      parameters: { productId: 12 },
      productName: 'Pelota',
      validFrom: '2026-12-01',
      validTo: '2026-12-31',
      active: true,
    });
  });
});
