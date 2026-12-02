import { DataTable, StatusBadge, type DataTableColumn } from '@vooxell/ui-kit';
import { HISTORY_OPERATION_LABEL, type HistoryEntry } from '@/lib/domain';
import { formatDateTime } from '@/lib/format';
import { changesBetween } from '@/lib/history';
import styles from '../detail.module.scss';

interface ChangeHistoryProps {
  history: HistoryEntry[];
  timeZone: string;
}

export function ChangeHistory({ history, timeZone }: ChangeHistoryProps) {
  const columns: DataTableColumn<HistoryEntry>[] = [
    {
      id: 'changedAt',
      header: 'Fecha',
      isRowHeader: true,
      width: '11rem',
      cell: (entry) => formatDateTime(entry.changedAt, timeZone),
    },
    { id: 'user', header: 'Usuario', accessor: 'user' },
    {
      id: 'operation',
      header: 'Operación',
      cell: (entry) => (
        <StatusBadge
          tone={entry.operation === 'INSERT' ? 'success' : 'info'}
          label={HISTORY_OPERATION_LABEL[entry.operation]}
        />
      ),
    },
    {
      id: 'changes',
      header: 'Cambios',
      cell: (entry) => {
        const changes = changesBetween(entry.before, entry.after);
        if (changes.length === 0)
          return <span className={styles.muted}>Sin cambios de negocio</span>;
        return (
          <ul className={styles.changes}>
            {changes.map((change) => (
              <li key={change.field}>
                <strong>{change.field}:</strong>{' '}
                {change.before !== null && (
                  <>
                    <del>
                      <span className="sr-only">antes </span>
                      {change.before}
                    </del>{' '}
                    <span aria-hidden="true">→</span>{' '}
                  </>
                )}
                <ins>
                  {change.before !== null && <span className="sr-only">ahora </span>}
                  {change.after}
                </ins>
              </li>
            ))}
          </ul>
        );
      },
    },
  ];

  return (
    <DataTable
      caption="Historial de cambios de la promoción"
      hideCaption
      columns={columns}
      rows={history}
      getRowKey={(entry) => entry.id}
      emptyMessage="Esta promoción no tiene cambios registrados."
    />
  );
}
