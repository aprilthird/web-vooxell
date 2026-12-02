import { z } from 'zod';
import type { ParametersByType, PromotionType } from './domain';

/*
 * Single validation schema for the promotion form.
 * Used by react-hook-form (client, through zodResolver) and by the Server Actions
 * (server): the rule lives in one place. The database validates again in
 * dbo.fn_promocion_validar as the last line of defense.
 * Error messages are user-facing, so they are in Spanish.
 */

const number = (requiredMessage: string) => z.number({ error: requiredMessage });

const isoDate = z.iso.date({ error: 'Ingresa una fecha válida' });

const baseFields = {
  code: z
    .string()
    .trim()
    .min(3, 'Mínimo 3 caracteres')
    .max(30, 'Máximo 30 caracteres')
    .regex(/^[A-Za-z0-9_-]+$/, 'Sólo letras, números, guion y guion bajo')
    .transform((value) => value.toUpperCase()),
  name: z.string().trim().min(3, 'Mínimo 3 caracteres').max(120, 'Máximo 120 caracteres'),
  categoryId: number('Selecciona una categoría').int().positive('Selecciona una categoría'),
  validFrom: isoDate,
  validTo: isoDate,
  active: z.boolean(),
};

const positiveAmount = (requiredMessage: string, label: string) =>
  number(requiredMessage)
    .positive(`${label} debe ser mayor a 0`)
    .max(999_999_999, 'Monto demasiado alto');

export const parametersSchema = {
  PORCENTAJE: z.object({
    percentage: number('Ingresa el porcentaje')
      .min(1, 'El porcentaje mínimo es 1')
      .max(90, 'El porcentaje máximo es 90'),
    cap: positiveAmount('El tope debe ser un número', 'El tope').optional(),
  }),
  MONTO_FIJO: z.object({
    amount: positiveAmount('Ingresa el monto', 'El monto'),
    minPurchase: number('Ingresa la compra mínima')
      .min(0, 'La compra mínima no puede ser negativa')
      .max(999_999_999, 'Monto demasiado alto'),
  }),
  DOS_POR_UNO: z.object({
    productId: number('Selecciona el producto').int().positive('Selecciona el producto'),
  }),
  PRECIO_ESPECIAL: z.object({
    price: positiveAmount('Ingresa el precio', 'El precio'),
  }),
} satisfies { [K in PromotionType]: z.ZodType<ParametersByType[K]> };

const dateRange = z.object({ validFrom: isoDate, validTo: isoDate });

export const promotionSchema = z
  .discriminatedUnion('type', [
    z.object({
      ...baseFields,
      type: z.literal('PORCENTAJE'),
      parameters: parametersSchema.PORCENTAJE,
    }),
    z.object({
      ...baseFields,
      type: z.literal('MONTO_FIJO'),
      parameters: parametersSchema.MONTO_FIJO,
    }),
    z.object({
      ...baseFields,
      type: z.literal('DOS_POR_UNO'),
      parameters: parametersSchema.DOS_POR_UNO,
    }),
    z.object({
      ...baseFields,
      type: z.literal('PRECIO_ESPECIAL'),
      parameters: parametersSchema.PRECIO_ESPECIAL,
    }),
  ])
  .refine((data) => data.validTo >= data.validFrom, {
    path: ['validTo'],
    message: 'La fecha de fin no puede ser anterior a la de inicio',
    // Evaluated even when other fields have errors, as long as both dates are valid.
    when: (payload) => dateRange.safeParse(payload.value).success,
  });

export type PromotionInput = z.input<typeof promotionSchema>;
export type PromotionData = z.output<typeof promotionSchema>;

/**
 * Empty parameters when the type changes in the form. Fields stay `undefined`
 * (empty input) so zod shows the "required" message.
 */
export function initialParameters(type: PromotionType): PromotionInput['parameters'] {
  const empty: Record<PromotionType, Record<string, undefined>> = {
    PORCENTAJE: { percentage: undefined, cap: undefined },
    MONTO_FIJO: { amount: undefined, minPurchase: undefined },
    DOS_POR_UNO: { productId: undefined },
    PRECIO_ESPECIAL: { price: undefined },
  };
  return empty[type] as unknown as PromotionInput['parameters'];
}

/** Converts a numeric input value: empty -> undefined (not NaN nor 0). */
export function toOptionalNumber(value: unknown): number | undefined {
  if (value === '' || value === null || value === undefined) return undefined;
  const converted = typeof value === 'number' ? value : Number(value);
  return Number.isNaN(converted) ? undefined : converted;
}
