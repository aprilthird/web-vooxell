import type { Metadata } from 'next';
import { DataTable, type DataTableColumn } from '@vooxell/ui-kit';
import { configAmbiente } from '@/config/ambientes';
import { BadgeRecalculo } from '@/components/Badges';
import { EncabezadoPagina } from '@/components/EncabezadoPagina';
import { Paginacion } from '@/components/Paginacion';
import type { EjecucionRecalculo } from '@/lib/dominio';
import { formatearDuracion, formatearFechaHora } from '@/lib/formato';
import { listarEjecuciones, obtenerEjecucionActiva } from '@/server/repositorios/recalculo';
import { PanelRecalculo } from './PanelRecalculo';
import styles from './recalculo.module.scss';

export const metadata: Metadata = { title: 'Recálculo de precios' };
export const dynamic = 'force-dynamic';

const TAMANO_PAGINA = 10;

export default async function PaginaRecalculo({
  searchParams,
}: {
  searchParams: Promise<{ pagina?: string }>;
}) {
  const pagina = Math.max(1, Number((await searchParams).pagina) || 1);
  const zona = configAmbiente().zonaHoraria;

  // Primero se marca/obtiene la activa (limpia huérfanas) y luego el historial ya consistente.
  const activa = await obtenerEjecucionActiva();
  const historial = await listarEjecuciones(pagina, TAMANO_PAGINA);
  const ultima = activa ?? (pagina === 1 ? historial.filas[0] : null) ?? null;

  const columnas: DataTableColumn<EjecucionRecalculo>[] = [
    { id: 'id', header: 'N°', isRowHeader: true, cell: (e) => `#${e.id}`, width: '4rem' },
    { id: 'estado', header: 'Estado', cell: (e) => <BadgeRecalculo estado={e.estado} /> },
    { id: 'progreso', header: 'Progreso', align: 'end', cell: (e) => `${e.progreso}%` },
    {
      id: 'productos',
      header: 'Productos',
      align: 'end',
      cell: (e) => `${e.productosProcesados} / ${e.productosTotal}`,
    },
    { id: 'inicio', header: 'Inicio', cell: (e) => formatearFechaHora(e.inicio, zona) },
    {
      id: 'duracion',
      header: 'Duración',
      cell: (e) => (e.fin ? formatearDuracion(e.inicio, e.fin) : '—'),
    },
    { id: 'iniciadoPor', header: 'Iniciado por', accessor: 'iniciadoPor' },
    { id: 'mensaje', header: 'Resultado', cell: (e) => e.mensaje ?? '—' },
  ];

  return (
    <>
      <EncabezadoPagina
        titulo="Recálculo de precios"
        descripcion="Lanza el proceso de recálculo y monitorea su avance en tiempo casi real."
      />

      <PanelRecalculo inicial={ultima} zonaHoraria={zona} />

      <section aria-labelledby="titulo-historial-ejecuciones" className={styles.historial}>
        <h2 id="titulo-historial-ejecuciones" className={styles.subtitulo}>
          Ejecuciones anteriores
        </h2>
        <DataTable
          caption="Ejecuciones anteriores del recálculo de precios"
          hideCaption
          columns={columnas}
          rows={historial.filas}
          getRowKey={(e) => e.id}
          emptyMessage="Aún no hay ejecuciones registradas."
        />
        <Paginacion
          etiqueta="Paginación de ejecuciones"
          pagina={pagina}
          tamanoPagina={TAMANO_PAGINA}
          total={historial.total}
          hrefPagina={(n) => (n === 1 ? '/recalculo' : `/recalculo?pagina=${n}`)}
        />
      </section>
    </>
  );
}
