import type { Metadata } from 'next';
import Link from 'next/link';
import { IconArrowLeft } from '@vooxell/ui-kit';
import { PageHeader } from '@/components/PageHeader';
import { PromotionForm } from '@/components/form/PromotionForm';
import { listCategories, listProducts } from '@/server/repositories/promotions';
import styles from '../detail.module.scss';

export const metadata: Metadata = { title: 'Nueva promoción' };
export const dynamic = 'force-dynamic';

export default async function NewPromotionPage() {
  const [categories, products] = await Promise.all([listCategories(), listProducts()]);
  return (
    <>
      <PageHeader
        before={
          <Link href="/promotions" className={styles.back}>
            <IconArrowLeft /> Volver al listado
          </Link>
        }
        title="Nueva promoción"
      />
      <PromotionForm categories={categories} products={products} />
    </>
  );
}
