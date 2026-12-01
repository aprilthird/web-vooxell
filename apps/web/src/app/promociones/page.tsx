import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClassName, DataTable, IconPlus, type DataTableColumn } from '@vooxell/ui-kit';
import { configAmbiente } from '@/config/ambientes';
import { BadgeActivo, BadgeVigencia } from '@/components/Badges';
import { EncabezadoPagina } from '@/components/EncabezadoPagina';
import { Paginacion } from '@/components/Paginacion';
import { ETIQUETA_TIPO, type Promocion } from '@/lib/dominio';
import { construirQuery, parsearFiltros } from '@/lib/filtros-promocion';
import { describirRegla, formatearFecha } from '@/lib/formato';
import { listarCategorias, listarPromociones } from '@/server/repositorios/promociones';
import { FiltrosPromociones } from './FiltrosPromociones';
import styles from './promociones.module.scss';

export const metadata: Metadata = { title: 'Promociones' };
export const dynamic = 'force-dynamic';

const columnas: DataTableColumn<Promocion>[] = [
  {
    id: 'codigo',
    header: 'Código',
    isRowHeader: true,
    cell: (promo) => (
      <Link href={`/promociones/${promo.id}`} className={styles.codigo}>
        {promo.codigo}
      </Link>
    ),
  },
  { id: 'nombre', header: 'Nombre', accessor: 'nombre' },
  { id: 'categoria', header: 'Categoría', accessor: 'categoriaNombre' },
  {
    id: 'tipo',
    header: 'Tipo / regla',
    cell: (promo) => (
      <>
        <strong>{ETIQUETA_TIPO[promo.tipo]}</strong>
        <span className={styles.secundario}>{describirRegla(promo, promo.productoNombre)}</span>
      </>
    ),
  },
  {
    id: 'vigencia',
    header: 'Vigencia',
    cell: (promo) => (
      <>
        <BadgeVigencia vigencia={promo.vigencia} />
        <span className={styles.secundario}>
          {formatearFecha(promo.vigenteDesde)} al {formatearFecha(promo.vigenteHasta)}
        </span>
      </>
    ),
  },
  { id: 'estado', header: 'Estado', cell: (promo) => <BadgeActivo activo={promo.activo} /> },
  {
    id: 'acciones',
    header: <span className="sr-only">Acciones</span>,
    align: 'end',
    cell: (promo) => (
      <Link
        href={`/promociones/${promo.id}/editar`}
        className={buttonClassName({ variant: 'secondary', size: 'sm' })}
        aria-label={`Editar ${promo.codigo}`}
      >
        Editar
      </Link>
    ),
  },
];

export default async function PaginaPromociones({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filtros = parsearFiltros(await searchParams);
  const tamanoPagina = filtros.tamano ?? configAmbiente().tamanoPaginaPorDefecto;

  const [categorias, resultado] = await Promise.all([
    listarCategorias(),
    listarPromociones({
      categoriaId: filtros.categoria,
      tipo: filtros.tipo,
      activo: filtros.estado === undefined ? undefined : filtros.estado === 'activa',
      vigencia: filtros.vigencia,
      busqueda: filtros.q,
      pagina: filtros.pagina,
      tamanoPagina,
    }),
  ]);

  return (
    <>
      <EncabezadoPagina
        titulo="Promociones"
        descripcion="Reglas de descuento por categoría o producto."
        acciones={
          <Link href="/promociones/nueva" className={buttonClassName()}>
            <IconPlus /> Nueva promoción
          </Link>
        }
      />

      <FiltrosPromociones filtros={filtros} categorias={categorias} />

      <DataTable
        caption={`Listado de promociones (${resultado.total} resultados)`}
        hideCaption
        columns={columnas}
        rows={resultado.filas}
        getRowKey={(promo) => promo.id}
        emptyMessage="No hay promociones que coincidan con los filtros."
      />

      <Paginacion
        etiqueta="Paginación de promociones"
        pagina={resultado.pagina}
        tamanoPagina={resultado.tamanoPagina}
        total={resultado.total}
        hrefPagina={(pagina) => `/promociones${construirQuery(filtros, { pagina })}`}
      />
    </>
  );
}
