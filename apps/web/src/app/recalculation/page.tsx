import type { Metadata } from 'next';
import { DataTable, type DataTableColumn } from '@vooxell/ui-kit';
import { environmentConfig } from '@/config/environments';
import { RecalculationBadge } from '@/components/Badges';
import { PageHeader } from '@/components/PageHeader';
import { Pagination } from '@/components/Pagination';
import type { RecalculationRun } from '@/lib/domain';
import { formatDateTime, formatDuration } from '@/lib/format';
import { getActiveRun, listRuns } from '@/server/repositories/recalculations';
import { RecalculationPanel } from './RecalculationPanel';
import styles from './recalculation.module.scss';

export const metadata: Metadata = { title: 'Recálculo de precios' };
export const dynamic = 'force-dynamic';

const PAGE_SIZE = 10;

export default async function RecalculationPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const timeZone = environmentConfig().timeZone;

  // Get the active run first (this cleans up orphans), then the now-consistent history.
  const activeRun = await getActiveRun();
  const history = await listRuns(page, PAGE_SIZE);
  const latest = activeRun ?? (page === 1 ? history.rows[0] : null) ?? null;

  const columns: DataTableColumn<RecalculationRun>[] = [
    { id: 'id', header: 'N°', isRowHeader: true, cell: (r) => `#${r.id}`, width: '4rem' },
    { id: 'status', header: 'Estado', cell: (r) => <RecalculationBadge status={r.status} /> },
    { id: 'progress', header: 'Progreso', align: 'end', cell: (r) => `${r.progress}%` },
    {
      id: 'products',
      header: 'Productos',
      align: 'end',
      cell: (r) => `${r.processedProducts} / ${r.totalProducts}`,
    },
    { id: 'startedAt', header: 'Inicio', cell: (r) => formatDateTime(r.startedAt, timeZone) },
    {
      id: 'duration',
      header: 'Duración',
      cell: (r) => (r.finishedAt ? formatDuration(r.startedAt, r.finishedAt) : '—'),
    },
    { id: 'startedBy', header: 'Iniciado por', accessor: 'startedBy' },
    { id: 'message', header: 'Resultado', cell: (r) => r.message ?? '—' },
  ];

  return (
    <>
      <PageHeader
        title="Recálculo de precios"
        description="Lanza el proceso de recálculo y monitorea su avance en tiempo casi real."
      />

      <RecalculationPanel initialRun={latest} timeZone={timeZone} />

      <section aria-labelledby="runs-history-title" className={styles.history}>
        <h2 id="runs-history-title" className={styles.subtitle}>
          Ejecuciones anteriores
        </h2>
        <DataTable
          caption="Ejecuciones anteriores del recálculo de precios"
          hideCaption
          columns={columns}
          rows={history.rows}
          getRowKey={(r) => r.id}
          emptyMessage="Aún no hay ejecuciones registradas."
        />
        <Pagination
          label="Paginación de ejecuciones"
          page={page}
          pageSize={PAGE_SIZE}
          total={history.total}
          pageHref={(n) => (n === 1 ? '/recalculation' : `/recalculation?page=${n}`)}
        />
      </section>
    </>
  );
}
