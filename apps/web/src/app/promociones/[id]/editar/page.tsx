import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { IconArrowLeft } from '@vooxell/ui-kit';
import { EncabezadoPagina } from '@/components/EncabezadoPagina';
import { FormularioPromocion } from '@/components/formulario/FormularioPromocion';
import { parsearId } from '@/server/http';
import {
  listarCategorias,
  listarProductos,
  obtenerPromocion,
} from '@/server/repositorios/promociones';
import styles from '../../detalle.module.scss';

export const metadata: Metadata = { title: 'Editar promoción' };
export const dynamic = 'force-dynamic';

export default async function PaginaEditarPromocion({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = parsearId((await params).id);
  if (id === null) notFound();

  const [promocion, categorias, productos] = await Promise.all([
    obtenerPromocion(id),
    listarCategorias(),
    listarProductos(),
  ]);
  if (!promocion) notFound();

  return (
    <>
      <EncabezadoPagina
        antes={
          <Link href={`/promociones/${id}`} className={styles.volver}>
            <IconArrowLeft /> Volver a la promoción
          </Link>
        }
        titulo={`Editar ${promocion.codigo}`}
        descripcion={promocion.nombre}
      />
      {/* key = version: si llega una versión nueva tras refrescar, el formulario se reinicia */}
      <FormularioPromocion
        key={promocion.version}
        promocion={promocion}
        categorias={categorias}
        productos={productos}
      />
    </>
  );
}
