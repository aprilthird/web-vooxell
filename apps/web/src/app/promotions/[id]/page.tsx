import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { buttonClassName, IconArrowLeft, IconEdit } from '@vooxell/ui-kit';
import { environmentConfig } from '@/config/environments';
import { Notice } from '@/components/Notice';
import { ActiveBadge, ValidityBadge } from '@/components/Badges';
import { PageHeader } from '@/components/PageHeader';
import { PROMOTION_TYPE_LABEL } from '@/lib/domain';
import { describeRule, formatDate, formatDateTime } from '@/lib/format';
import { parseId } from '@/server/http';
import { getPromotion, getPromotionHistory } from '@/server/repositories/promotions';
import { ChangeHistory } from './ChangeHistory';
import styles from '../detail.module.scss';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Promoción #${(await params).id}` };
}

export default async function PromotionDetailPage({ params, searchParams }: Props) {
  const id = parseId((await params).id);
  if (id === null) notFound();

  const promotion = await getPromotion(id);
  if (!promotion) notFound();

  const [history, { saved }] = await Promise.all([getPromotionHistory(id), searchParams]);
  const timeZone = environmentConfig().timeZone;

  return (
    <>
      <PageHeader
        before={
          <Link href="/promotions" className={styles.back}>
            <IconArrowLeft /> Volver al listado
          </Link>
        }
        title={promotion.name}
        description={<span className={styles.code}>{promotion.code}</span>}
        actions={
          <Link href={`/promotions/${id}/edit`} className={buttonClassName()}>
            <IconEdit /> Editar
          </Link>
        }
      />

      {(saved === 'created' || saved === 'updated') && (
        <div className={styles.block}>
          <Notice tone="success" role="status">
            <p>
              {saved === 'created'
                ? 'La promoción se creó correctamente.'
                : 'Los cambios se guardaron correctamente.'}
            </p>
          </Notice>
        </div>
      )}

      <section aria-labelledby="details-title" className={styles.card}>
        <h2 id="details-title" className={styles.subtitle}>
          Detalle
        </h2>
        <dl className={styles.details}>
          <div>
            <dt>Categoría</dt>
            <dd>{promotion.categoryName}</dd>
          </div>
          <div>
            <dt>Tipo</dt>
            <dd>{PROMOTION_TYPE_LABEL[promotion.type]}</dd>
          </div>
          <div className={styles.wide}>
            <dt>Regla</dt>
            <dd>{describeRule(promotion, promotion.productName)}</dd>
          </div>
          <div>
            <dt>Vigencia</dt>
            <dd>
              {formatDate(promotion.validFrom)} al {formatDate(promotion.validTo)}{' '}
              <ValidityBadge validity={promotion.validity} />
            </dd>
          </div>
          <div>
            <dt>Estado</dt>
            <dd>
              <ActiveBadge active={promotion.active} />
            </dd>
          </div>
          <div>
            <dt>Última modificación</dt>
            <dd>
              {formatDateTime(promotion.updatedAt, timeZone)} por {promotion.updatedBy}
            </dd>
          </div>
          <div>
            <dt>Versión (rowversion)</dt>
            <dd className={styles.code}>{promotion.version}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="history-title" className={styles.block}>
        <h2 id="history-title" className={styles.subtitle}>
          Historial de cambios
        </h2>
        <ChangeHistory history={history} timeZone={timeZone} />
      </section>
    </>
  );
}
