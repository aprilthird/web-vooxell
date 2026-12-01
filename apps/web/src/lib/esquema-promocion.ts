import { z } from 'zod';
import type { ParametrosPorTipo, TipoPromocion } from './dominio';

/*
 * Esquema único de validación del formulario de promociones.
 * Lo usan react-hook-form (cliente, vía zodResolver) y las Server Actions
 * (servidor): la regla vive en un solo lugar. La base de datos vuelve a
 * validar en dbo.fn_promocion_validar como última defensa.
 */

const numero = (requerido: string) => z.number({ error: requerido });

const fechaIso = z.iso.date({ error: 'Ingresa una fecha válida' });

const camposBase = {
  codigo: z
    .string()
    .trim()
    .min(3, 'Mínimo 3 caracteres')
    .max(30, 'Máximo 30 caracteres')
    .regex(/^[A-Za-z0-9_-]+$/, 'Sólo letras, números, guion y guion bajo')
    .transform((valor) => valor.toUpperCase()),
  nombre: z.string().trim().min(3, 'Mínimo 3 caracteres').max(120, 'Máximo 120 caracteres'),
  categoriaId: numero('Selecciona una categoría').int().positive('Selecciona una categoría'),
  vigenteDesde: fechaIso,
  vigenteHasta: fechaIso,
  activo: z.boolean(),
};

const montoPositivo = (requerido: string, etiqueta: string) =>
  numero(requerido)
    .positive(`${etiqueta} debe ser mayor a 0`)
    .max(999_999_999, 'Monto demasiado alto');

export const esquemaParametros = {
  PORCENTAJE: z.object({
    porcentaje: numero('Ingresa el porcentaje')
      .min(1, 'El porcentaje mínimo es 1')
      .max(90, 'El porcentaje máximo es 90'),
    tope: montoPositivo('El tope debe ser un número', 'El tope').optional(),
  }),
  MONTO_FIJO: z.object({
    monto: montoPositivo('Ingresa el monto', 'El monto'),
    compraMinima: numero('Ingresa la compra mínima')
      .min(0, 'La compra mínima no puede ser negativa')
      .max(999_999_999, 'Monto demasiado alto'),
  }),
  DOS_POR_UNO: z.object({
    productoId: numero('Selecciona el producto').int().positive('Selecciona el producto'),
  }),
  PRECIO_ESPECIAL: z.object({
    precio: montoPositivo('Ingresa el precio', 'El precio'),
  }),
} satisfies { [K in TipoPromocion]: z.ZodType<ParametrosPorTipo[K]> };

const rangoFechas = z.object({ vigenteDesde: fechaIso, vigenteHasta: fechaIso });

export const esquemaPromocion = z
  .discriminatedUnion('tipo', [
    z.object({
      ...camposBase,
      tipo: z.literal('PORCENTAJE'),
      parametros: esquemaParametros.PORCENTAJE,
    }),
    z.object({
      ...camposBase,
      tipo: z.literal('MONTO_FIJO'),
      parametros: esquemaParametros.MONTO_FIJO,
    }),
    z.object({
      ...camposBase,
      tipo: z.literal('DOS_POR_UNO'),
      parametros: esquemaParametros.DOS_POR_UNO,
    }),
    z.object({
      ...camposBase,
      tipo: z.literal('PRECIO_ESPECIAL'),
      parametros: esquemaParametros.PRECIO_ESPECIAL,
    }),
  ])
  .refine((datos) => datos.vigenteHasta >= datos.vigenteDesde, {
    path: ['vigenteHasta'],
    message: 'La fecha de fin no puede ser anterior a la de inicio',
    // Se evalúa aunque otros campos tengan errores, siempre que ambas fechas sean válidas.
    when: (payload) => rangoFechas.safeParse(payload.value).success,
  });

export type EntradaPromocion = z.input<typeof esquemaPromocion>;
export type DatosPromocion = z.output<typeof esquemaPromocion>;

/**
 * Parámetros vacíos al cambiar de tipo en el formulario. Los campos quedan
 * `undefined` (input vacío) y zod muestra el mensaje de "obligatorio".
 */
export function parametrosIniciales(tipo: TipoPromocion): EntradaPromocion['parametros'] {
  const vacios: Record<TipoPromocion, Record<string, undefined>> = {
    PORCENTAJE: { porcentaje: undefined, tope: undefined },
    MONTO_FIJO: { monto: undefined, compraMinima: undefined },
    DOS_POR_UNO: { productoId: undefined },
    PRECIO_ESPECIAL: { precio: undefined },
  };
  return vacios[tipo] as unknown as EntradaPromocion['parametros'];
}

/** Convierte el valor de un input numérico: vacío -> undefined (no NaN ni 0). */
export function aNumeroOpcional(valor: unknown): number | undefined {
  if (valor === '' || valor === null || valor === undefined) return undefined;
  const numeroConvertido = typeof valor === 'number' ? valor : Number(valor);
  return Number.isNaN(numeroConvertido) ? undefined : numeroConvertido;
}
