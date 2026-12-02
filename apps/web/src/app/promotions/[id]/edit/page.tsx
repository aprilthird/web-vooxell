import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { IconArrowLeft } from '@vooxell/ui-kit';
import { PageHeader } from '@/components/PageHeader';
import { PromotionForm } from '@/components/form/PromotionForm';
import { parseId } from '@/server/http';
import { getPromotion, listCategories, listProducts } from '@/server/repositories/promotions';
import styles from '../../detail.module.scss';

export const metadata: Metadata = { title: 'Editar promoción' };
export const dynamic = 'force-dynamic';

export default async function EditPromotionPage({ params }: { params: Promise<{ id: string }> }) {
  const id = parseId((await params).id);
  if (id === null) notFound();

  const [promotion, categories, products] = await Promise.all([
    getPromotion(id),
    listCategories(),
    listProducts(),
  ]);
  if (!promotion) notFound();

  return (
    <>
      <PageHeader
        before={
          <Link href={`/promotions/${id}`} className={styles.back}>
            <IconArrowLeft /> Volver a la promoción
          </Link>
        }
        title={`Editar ${promotion.code}`}
        description={promotion.name}
      />
      {/* key = version: if a newer version arrives after a refresh, the form resets */}
      <PromotionForm
        key={promotion.version}
        promotion={promotion}
        categories={categories}
        products={products}
      />
    </>
  );
}
