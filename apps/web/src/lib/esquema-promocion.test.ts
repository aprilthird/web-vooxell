import { describe, expect, it } from 'vitest';
import { esquemaPromocion } from './esquema-promocion';

const base = {
  codigo: 'promo-100',
  nombre: 'Promo de prueba',
  categoriaId: 1,
  vigenteDesde: '2026-12-01',
  vigenteHasta: '2026-12-31',
  activo: true,
};

const errores = (entrada: unknown) => {
  const resultado = esquemaPromocion.safeParse(entrada);
  return resultado.success
    ? {}
    : Object.fromEntries(resultado.error.issues.map((i) => [i.path.join('.'), i.message]));
};

describe('esquemaPromocion', () => {
  it('acepta un PORCENTAJE válido y normaliza el código a mayúsculas', () => {
    const resultado = esquemaPromocion.parse({
      ...base,
      tipo: 'PORCENTAJE',
      parametros: { porcentaje: 15, tope: 10000 },
    });
    expect(resultado.codigo).toBe('PROMO-100');
  });

  it('el tope del PORCENTAJE es opcional', () => {
    expect(
      esquemaPromocion.safeParse({ ...base, tipo: 'PORCENTAJE', parametros: { porcentaje: 10 } })
        .success,
    ).toBe(true);
  });

  it.each([0, 91, -5])('rechaza porcentaje fuera de 1..90 (%s)', (porcentaje) => {
    expect(errores({ ...base, tipo: 'PORCENTAJE', parametros: { porcentaje } })).toHaveProperty(
      'parametros.porcentaje',
    );
  });

  it('MONTO_FIJO exige monto y compra mínima', () => {
    const e = errores({ ...base, tipo: 'MONTO_FIJO', parametros: {} });
    expect(e).toHaveProperty('parametros.monto');
    expect(e).toHaveProperty('parametros.compraMinima');
  });

  it('DOS_POR_UNO exige el producto', () => {
    expect(errores({ ...base, tipo: 'DOS_POR_UNO', parametros: {} })).toHaveProperty(
      'parametros.productoId',
    );
  });

  it('PRECIO_ESPECIAL exige un precio mayor a 0', () => {
    expect(errores({ ...base, tipo: 'PRECIO_ESPECIAL', parametros: { precio: 0 } })).toHaveProperty(
      'parametros.precio',
    );
  });

  it('rechaza fecha de fin anterior a la de inicio', () => {
    expect(
      errores({
        ...base,
        vigenteDesde: '2026-12-10',
        vigenteHasta: '2026-12-09',
        tipo: 'PRECIO_ESPECIAL',
        parametros: { precio: 990 },
      }),
    ).toEqual({ vigenteHasta: 'La fecha de fin no puede ser anterior a la de inicio' });
  });

  it('valida las fechas aunque otros campos tengan errores', () => {
    const e = errores({
      ...base,
      nombre: '',
      vigenteDesde: '2026-12-10',
      vigenteHasta: '2026-12-09',
      tipo: 'PRECIO_ESPECIAL',
      parametros: { precio: 990 },
    });
    expect(e).toHaveProperty('nombre');
    expect(e).toHaveProperty('vigenteHasta');
  });

  it('descarta claves extra de los parámetros (no viajan a la BD)', () => {
    const resultado = esquemaPromocion.parse({
      ...base,
      tipo: 'PRECIO_ESPECIAL',
      parametros: { precio: 990, inyectado: 'x' },
    });
    expect(resultado.parametros).toEqual({ precio: 990 });
  });
});
