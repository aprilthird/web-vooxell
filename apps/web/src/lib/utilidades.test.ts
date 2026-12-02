import { describe, expect, it } from 'vitest';
import { paginasVisibles } from '@/components/Paginacion';
import { textoAnuncio } from '@/app/recalculo/PanelRecalculo';
import type { EjecucionRecalculo, SnapshotPromocion } from './dominio';
import { construirQuery, parsearFiltros } from './filtros-promocion';
import { formatearFecha, formatearFechaHora, hoyEnZona } from './formato';
import { cambiosEntre } from './historial';

describe('filtros de la URL', () => {
  it('ignora valores inválidos en lugar de romper la página', () => {
    expect(
      parsearFiltros({ categoria: 'abc', tipo: 'HACK', pagina: '-3', vigencia: 'VIGENTE', q: ' ' }),
    ).toEqual({ pagina: 1, vigencia: 'VIGENTE' });
  });

  it('construye la query conservando filtros y omitiendo la página 1', () => {
    const filtros = parsearFiltros({ tipo: 'PORCENTAJE', pagina: '3' });
    expect(construirQuery(filtros, { pagina: 1 })).toBe('?tipo=PORCENTAJE');
    expect(construirQuery(filtros, { pagina: 4 })).toBe('?tipo=PORCENTAJE&pagina=4');
  });
});

describe('paginasVisibles', () => {
  it('muestra extremos, vecinas y saltos', () => {
    expect(paginasVisibles(5, 10)).toEqual([1, 'salto', 4, 5, 6, 'salto', 10]);
    expect(paginasVisibles(1, 2)).toEqual([1, 2]);
  });
});

describe('formato de fechas', () => {
  it('formatea fechas de calendario sin corrimiento de zona horaria', () => {
    expect(formatearFecha('2026-01-01')).toBe('01-01-2026');
  });

  it('formatea fecha-hora de forma determinista en la zona indicada', () => {
    expect(formatearFechaHora('2026-12-01T23:57:52.361Z', 'America/Santiago')).toBe(
      '01-12-2026 20:57:52',
    );
  });

  it('calcula "hoy" en la zona horaria configurada', () => {
    // 02:00 UTC del 1 de enero = 31 de diciembre en Santiago (UTC-3)
    expect(hoyEnZona('America/Santiago', new Date('2026-01-01T02:00:00Z'))).toBe('2025-12-31');
  });
});

describe('historial', () => {
  const snapshot: SnapshotPromocion = {
    codigo: 'PROMO-001',
    nombre: 'Uno',
    categoria_id: 1,
    categoria: 'Electrónica',
    tipo: 'PORCENTAJE',
    parametros: { porcentaje: 10 },
    producto: null,
    vigente_desde: '2026-12-01',
    vigente_hasta: '2026-12-31',
    activo: true,
  };

  it('lista sólo los campos que cambiaron', () => {
    const cambios = cambiosEntre(snapshot, {
      ...snapshot,
      parametros: { porcentaje: 20 },
      activo: false,
    });
    expect(cambios.map((c) => c.campo)).toEqual(['Regla', 'Estado']);
  });

  it('en una creación devuelve todos los campos sin valor anterior', () => {
    const cambios = cambiosEntre(null, snapshot);
    expect(cambios).toHaveLength(8);
    expect(cambios.every((c) => c.antes === null)).toBe(true);
  });
});

describe('anuncios aria-live del recálculo', () => {
  const ejecucion: EjecucionRecalculo = {
    id: 7,
    estado: 'EN_CURSO',
    progreso: 37,
    iniciadoPor: 'demo',
    inicio: '2026-12-01T10:00:00Z',
    fin: null,
    productosTotal: 48,
    productosProcesados: 17,
    mensaje: null,
  };

  it('sólo cambia en hitos de 25% para no saturar al lector de pantalla', () => {
    expect(textoAnuncio(ejecucion)).toBe(textoAnuncio({ ...ejecucion, progreso: 49 }));
    expect(textoAnuncio(ejecucion)).not.toBe(textoAnuncio({ ...ejecucion, progreso: 50 }));
  });
});
