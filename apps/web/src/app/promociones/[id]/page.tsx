import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { buttonClassName, IconArrowLeft, IconEdit } from '@vooxell/ui-kit';
import { configAmbiente } from '@/config/ambientes';
import { Aviso } from '@/components/Aviso';
import { BadgeActivo, BadgeVigencia } from '@/components/Badges';
import { EncabezadoPagina } from '@/components/EncabezadoPagina';
import { ETIQUETA_TIPO } from '@/lib/dominio';
import { describirRegla, formatearFecha, formatearFechaHora } from '@/lib/formato';
import { parsearId } from '@/server/http';
import { historialPromocion, obtenerPromocion } from '@/server/repositorios/promociones';
import { HistorialCambios } from './HistorialCambios';
import styles from '../detalle.module.scss';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ guardado?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Promoción #${(await params).id}` };
}

export default async function PaginaDetallePromocion({ params, searchParams }: Props) {
  const id = parsearId((await params).id);
  if (id === null) notFound();

  const promocion = await obtenerPromocion(id);
  if (!promocion) notFound();

  const [historial, { guardado }] = await Promise.all([historialPromocion(id), searchParams]);
  const zona = configAmbiente().zonaHoraria;

  return (
    <>
      <EncabezadoPagina
        antes={
          <Link href="/promociones" className={styles.volver}>
            <IconArrowLeft /> Volver al listado
          </Link>
        }
        titulo={promocion.nombre}
        descripcion={<span className={styles.codigo}>{promocion.codigo}</span>}
        acciones={
          <Link href={`/promociones/${id}/editar`} className={buttonClassName()}>
            <IconEdit /> Editar
          </Link>
        }
      />

      {(guardado === 'creada' || guardado === 'editada') && (
        <div className={styles.bloque}>
          <Aviso tono="exito" role="status">
            <p>
              {guardado === 'creada'
                ? 'La promoción se creó correctamente.'
                : 'Los cambios se guardaron correctamente.'}
            </p>
          </Aviso>
        </div>
      )}

      <section aria-labelledby="titulo-detalle" className={styles.tarjeta}>
        <h2 id="titulo-detalle" className={styles.subtitulo}>
          Detalle
        </h2>
        <dl className={styles.detalle}>
          <div>
            <dt>Categoría</dt>
            <dd>{promocion.categoriaNombre}</dd>
          </div>
          <div>
            <dt>Tipo</dt>
            <dd>{ETIQUETA_TIPO[promocion.tipo]}</dd>
          </div>
          <div className={styles.ancho}>
            <dt>Regla</dt>
            <dd>{describirRegla(promocion, promocion.productoNombre)}</dd>
          </div>
          <div>
            <dt>Vigencia</dt>
            <dd>
              {formatearFecha(promocion.vigenteDesde)} al {formatearFecha(promocion.vigenteHasta)}{' '}
              <BadgeVigencia vigencia={promocion.vigencia} />
            </dd>
          </div>
          <div>
            <dt>Estado</dt>
            <dd>
              <BadgeActivo activo={promocion.activo} />
            </dd>
          </div>
          <div>
            <dt>Última modificación</dt>
            <dd>
              {formatearFechaHora(promocion.actualizadoEn, zona)} por {promocion.actualizadoPor}
            </dd>
          </div>
          <div>
            <dt>Versión (rowversion)</dt>
            <dd className={styles.codigo}>{promocion.version}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="titulo-historial" className={styles.bloque}>
        <h2 id="titulo-historial" className={styles.subtitulo}>
          Historial de cambios
        </h2>
        <HistorialCambios historial={historial} zonaHoraria={zona} />
      </section>
    </>
  );
}
