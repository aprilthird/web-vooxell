'use client';

import { useEffect, useRef } from 'react';
import { Button, DataTable, StatusBadge, type DataTableColumn } from '@vooxell/ui-kit';
import {
  ETIQUETA_TIPO,
  type Categoria,
  type Producto,
  type Promocion,
  type ReglaPromocion,
} from '@/lib/dominio';
import type { EntradaPromocion } from '@/lib/esquema-promocion';
import { describirRegla, formatearFecha, formatearFechaHora } from '@/lib/formato';
import { configAmbiente } from '@/config/ambientes';
import styles from './Formulario.module.scss';

interface PanelConflictoProps {
  mios: EntradaPromocion;
  actual: Promocion;
  categorias: Categoria[];
  productos: Producto[];
  onUsarActual: () => void;
  onConservarMios: () => void;
}

interface FilaComparacion {
  campo: string;
  mio: string;
  actual: string;
}

/**
 * Se muestra cuando el SP detecta que la "version" (rowversion) cambió desde que
 * se abrió el formulario. Compara campo a campo y deja que la persona decida:
 * nunca se sobrescribe en silencio.
 */
export function PanelConflicto({
  mios,
  actual,
  categorias,
  productos,
  onUsarActual,
  onConservarMios,
}: PanelConflictoProps) {
  const refTitulo = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    refTitulo.current?.focus();
  }, []);

  const nombreCategoria = (id: number) => categorias.find((c) => c.id === id)?.nombre ?? `#${id}`;
  const nombreProducto = (regla: ReglaPromocion) =>
    regla.tipo === 'DOS_POR_UNO'
      ? productos.find((p) => p.id === regla.parametros.productoId)?.nombre
      : undefined;
  const reglaMia = { tipo: mios.tipo, parametros: mios.parametros } as ReglaPromocion;

  const filas: FilaComparacion[] = [
    { campo: 'Código', mio: mios.codigo.toUpperCase(), actual: actual.codigo },
    { campo: 'Nombre', mio: mios.nombre, actual: actual.nombre },
    {
      campo: 'Categoría',
      mio: nombreCategoria(mios.categoriaId),
      actual: actual.categoriaNombre,
    },
    { campo: 'Tipo', mio: ETIQUETA_TIPO[mios.tipo], actual: ETIQUETA_TIPO[actual.tipo] },
    {
      campo: 'Regla',
      mio: describirRegla(reglaMia, nombreProducto(reglaMia)),
      actual: describirRegla(actual, actual.productoNombre),
    },
    {
      campo: 'Desde',
      mio: formatearFecha(mios.vigenteDesde),
      actual: formatearFecha(actual.vigenteDesde),
    },
    {
      campo: 'Hasta',
      mio: formatearFecha(mios.vigenteHasta),
      actual: formatearFecha(actual.vigenteHasta),
    },
    {
      campo: 'Estado',
      mio: mios.activo ? 'Activa' : 'Inactiva',
      actual: actual.activo ? 'Activa' : 'Inactiva',
    },
  ];

  const columnas: DataTableColumn<FilaComparacion>[] = [
    { id: 'campo', header: 'Campo', accessor: 'campo', isRowHeader: true },
    { id: 'mio', header: 'Tu versión', accessor: 'mio' },
    {
      id: 'actual',
      header: 'Versión guardada',
      cell: (fila) => (
        <span className={styles.celdaConflicto}>
          {fila.actual}
          {fila.actual.trim() !== fila.mio.trim() && (
            <StatusBadge tone="warning" label="Distinto" />
          )}
        </span>
      ),
    },
  ];

  return (
    <section className={styles.conflicto} aria-labelledby="titulo-conflicto" role="alert">
      <h2 id="titulo-conflicto" ref={refTitulo} tabIndex={-1}>
        Otra persona modificó esta promoción
      </h2>
      <p>
        <strong>{actual.actualizadoPor}</strong> guardó cambios el{' '}
        {formatearFechaHora(actual.actualizadoEn, configAmbiente().zonaHoraria)} mientras la
        editabas. No se guardó nada. Revisa las diferencias y decide cómo continuar.
      </p>
      <DataTable
        caption="Comparación entre tu versión y la versión guardada"
        columns={columnas}
        rows={filas}
        getRowKey={(fila) => fila.campo}
      />
      <div className={styles.acciones}>
        <Button variant="secondary" onClick={onUsarActual}>
          Descartar mis cambios y cargar la versión guardada
        </Button>
        <Button variant="danger" onClick={onConservarMios}>
          Conservar mis cambios (sobrescribir al guardar)
        </Button>
      </div>
    </section>
  );
}
