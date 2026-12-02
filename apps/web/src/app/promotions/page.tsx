import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClassName, DataTable, IconPlus, type DataTableColumn } from '@vooxell/ui-kit';
import { environmentConfig } from '@/config/environments';
import { ActiveBadge, ValidityBadge } from '@/components/Badges';
import { PageHeader } from '@/components/PageHeader';
import { Pagination } from '@/components/Pagination';
import { PROMOTION_TYPE_LABEL, type Promotion } from '@/lib/domain';
import { buildQuery, parseFilters } from '@/lib/promotion-filters';
import { describeRule, formatDate } from '@/lib/format';
import { listCategories, listPromotions } from '@/server/repositories/promotions';
import { PromotionFilters } from './PromotionFilters';
import styles from './promotions.module.scss';

export const metadata: Metadata = { title: 'Promociones' };
export const dynamic = 'force-dynamic';

const columns: DataTableColumn<Promotion>[] = [
  {
    id: 'code',
    header: 'Código',
    isRowHeader: true,
    cell: (promo) => (
      <Link href={`/promotions/${promo.id}`} className={styles.code}>
        {promo.code}
      </Link>
    ),
  },
  { id: 'name', header: 'Nombre', accessor: 'name' },
  { id: 'category', header: 'Categoría', accessor: 'categoryName' },
  {
    id: 'type',
    header: 'Tipo / regla',
    cell: (promo) => (
      <>
        <strong>{PROMOTION_TYPE_LABEL[promo.type]}</strong>
        <span className={styles.secondary}>{describeRule(promo, promo.productName)}</span>
      </>
    ),
  },
  {
    id: 'validity',
    header: 'Vigencia',
    cell: (promo) => (
      <>
        <ValidityBadge validity={promo.validity} />
        <span className={styles.secondary}>
          {formatDate(promo.validFrom)} al {formatDate(promo.validTo)}
        </span>
      </>
    ),
  },
  { id: 'status', header: 'Estado', cell: (promo) => <ActiveBadge active={promo.active} /> },
  {
    id: 'actions',
    header: <span className="sr-only">Acciones</span>,
    align: 'end',
    cell: (promo) => (
      <Link
        href={`/promotions/${promo.id}/edit`}
        className={buttonClassName({ variant: 'secondary', size: 'sm' })}
        aria-label={`Editar ${promo.code}`}
      >
        Editar
      </Link>
    ),
  },
];

export default async function PromotionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = parseFilters(await searchParams);
  const pageSize = filters.size ?? environmentConfig().defaultPageSize;

  const [categories, result] = await Promise.all([
    listCategories(),
    listPromotions({
      categoryId: filters.category,
      type: filters.type,
      active: filters.status === undefined ? undefined : filters.status === 'active',
      validity: filters.validity,
      search: filters.q,
      page: filters.page,
      pageSize,
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Promociones"
        description="Reglas de descuento por categoría o producto."
        actions={
          <Link href="/promotions/new" className={buttonClassName()}>
            <IconPlus /> Nueva promoción
          </Link>
        }
      />

      <PromotionFilters filters={filters} categories={categories} />

      <DataTable
        caption={`Listado de promociones (${result.total} resultados)`}
        hideCaption
        columns={columns}
        rows={result.rows}
        getRowKey={(promo) => promo.id}
        emptyMessage="No hay promociones que coincidan con los filtros."
      />

      <Pagination
        label="Paginación de promociones"
        page={result.page}
        pageSize={result.pageSize}
        total={result.total}
        pageHref={(page) => `/promotions${buildQuery(filters, { page })}`}
      />
    </>
  );
}
