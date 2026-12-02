import { describe, expect, it } from 'vitest';
import { promotionSchema } from './promotion-schema';

const base = {
  code: 'promo-100',
  name: 'Promo de prueba',
  categoryId: 1,
  validFrom: '2026-12-01',
  validTo: '2026-12-31',
  active: true,
};

const errorsOf = (input: unknown) => {
  const result = promotionSchema.safeParse(input);
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((i) => [i.path.join('.'), i.message]));
};

describe('promotionSchema', () => {
  it('accepts a valid PORCENTAJE and upper-cases the code', () => {
    const result = promotionSchema.parse({
      ...base,
      type: 'PORCENTAJE',
      parameters: { percentage: 15, cap: 10000 },
    });
    expect(result.code).toBe('PROMO-100');
  });

  it('PORCENTAJE cap is optional', () => {
    expect(
      promotionSchema.safeParse({ ...base, type: 'PORCENTAJE', parameters: { percentage: 10 } })
        .success,
    ).toBe(true);
  });

  it.each([0, 91, -5])('rejects a percentage outside 1..90 (%s)', (percentage) => {
    expect(errorsOf({ ...base, type: 'PORCENTAJE', parameters: { percentage } })).toHaveProperty(
      'parameters.percentage',
    );
  });

  it('MONTO_FIJO requires amount and minimum purchase', () => {
    const e = errorsOf({ ...base, type: 'MONTO_FIJO', parameters: {} });
    expect(e).toHaveProperty('parameters.amount');
    expect(e).toHaveProperty('parameters.minPurchase');
  });

  it('DOS_POR_UNO requires the product', () => {
    expect(errorsOf({ ...base, type: 'DOS_POR_UNO', parameters: {} })).toHaveProperty(
      'parameters.productId',
    );
  });

  it('PRECIO_ESPECIAL requires a price greater than 0', () => {
    expect(errorsOf({ ...base, type: 'PRECIO_ESPECIAL', parameters: { price: 0 } })).toHaveProperty(
      'parameters.price',
    );
  });

  it('rejects an end date before the start date', () => {
    expect(
      errorsOf({
        ...base,
        validFrom: '2026-12-10',
        validTo: '2026-12-09',
        type: 'PRECIO_ESPECIAL',
        parameters: { price: 990 },
      }),
    ).toEqual({ validTo: 'La fecha de fin no puede ser anterior a la de inicio' });
  });

  it('validates the dates even when other fields have errors', () => {
    const e = errorsOf({
      ...base,
      name: '',
      validFrom: '2026-12-10',
      validTo: '2026-12-09',
      type: 'PRECIO_ESPECIAL',
      parameters: { price: 990 },
    });
    expect(e).toHaveProperty('name');
    expect(e).toHaveProperty('validTo');
  });

  it('drops extra parameter keys (they never reach the database)', () => {
    const result = promotionSchema.parse({
      ...base,
      type: 'PRECIO_ESPECIAL',
      parameters: { price: 990, injected: 'x' },
    });
    expect(result.parameters).toEqual({ price: 990 });
  });
});
