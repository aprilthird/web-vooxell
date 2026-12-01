import { ETIQUETA_TIPO, type ReglaPromocion, type SnapshotPromocion } from './dominio';
import { describirRegla, formatearFecha } from './formato';

export interface CambioCampo {
  campo: string;
  antes: string | null;
  despues: string;
}

const CAMPOS: Array<{ etiqueta: string; valor: (s: SnapshotPromocion) => string }> = [
  { etiqueta: 'Código', valor: (s) => s.codigo },
  { etiqueta: 'Nombre', valor: (s) => s.nombre },
  { etiqueta: 'Categoría', valor: (s) => s.categoria },
  { etiqueta: 'Tipo', valor: (s) => ETIQUETA_TIPO[s.tipo] ?? s.tipo },
  {
    etiqueta: 'Regla',
    valor: (s) =>
      describirRegla({ tipo: s.tipo, parametros: s.parametros } as ReglaPromocion, s.producto),
  },
  { etiqueta: 'Desde', valor: (s) => formatearFecha(s.vigente_desde) },
  { etiqueta: 'Hasta', valor: (s) => formatearFecha(s.vigente_hasta) },
  { etiqueta: 'Estado', valor: (s) => (s.activo ? 'Activa' : 'Inactiva') },
];

/**
 * Diferencias legibles entre dos instantáneas del historial. En una creación
 * (sin valores anteriores) devuelve todos los campos con `antes = null`.
 * Se comparan los valores ya formateados, así el orden de claves del JSON no importa.
 */
export function cambiosEntre(
  anteriores: SnapshotPromocion | null,
  nuevos: SnapshotPromocion,
): CambioCampo[] {
  return CAMPOS.flatMap(({ etiqueta, valor }) => {
    const despues = valor(nuevos);
    const antes = anteriores ? valor(anteriores) : null;
    return antes === despues ? [] : [{ campo: etiqueta, antes, despues }];
  });
}
