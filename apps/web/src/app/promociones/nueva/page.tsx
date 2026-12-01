import type { Metadata } from 'next';
import Link from 'next/link';
import { IconArrowLeft } from '@vooxell/ui-kit';
import { EncabezadoPagina } from '@/components/EncabezadoPagina';
import { FormularioPromocion } from '@/components/formulario/FormularioPromocion';
import { listarCategorias, listarProductos } from '@/server/repositorios/promociones';
import styles from '../detalle.module.scss';

export const metadata: Metadata = { title: 'Nueva promoción' };
export const dynamic = 'force-dynamic';

export default async function PaginaNuevaPromocion() {
  const [categorias, productos] = await Promise.all([listarCategorias(), listarProductos()]);
  return (
    <>
      <EncabezadoPagina
        antes={
          <Link href="/promociones" className={styles.volver}>
            <IconArrowLeft /> Volver al listado
          </Link>
        }
        titulo="Nueva promoción"
      />
      <FormularioPromocion categorias={categorias} productos={productos} />
    </>
  );
}
