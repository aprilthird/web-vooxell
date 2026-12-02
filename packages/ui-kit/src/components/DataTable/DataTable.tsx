import type { Key, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import styles from './DataTable.module.scss';

type Align = 'start' | 'center' | 'end';

interface DataTableColumnBase {
  /** Unique column identifier (used as the React key). */
  id: string;
  header: ReactNode;
  align?: Align;
  /** Optional CSS width, e.g. "8rem". */
  width?: string;
  /** Renders the cell as a row header (<th scope="row">) for screen readers. */
  isRowHeader?: boolean;
}

/** Column that directly displays a property of the row. */
interface DataTableAccessorColumn<T> extends DataTableColumnBase {
  accessor: keyof T & string;
  cell?: never;
}

/** Column with a custom renderer. */
interface DataTableCellColumn<T> extends DataTableColumnBase {
  cell: (row: T, rowIndex: number) => ReactNode;
  accessor?: never;
}

export type DataTableColumn<T> = DataTableAccessorColumn<T> | DataTableCellColumn<T>;

export interface DataTableProps<T> {
  columns: ReadonlyArray<DataTableColumn<T>>;
  rows: ReadonlyArray<T>;
  getRowKey: (row: T, rowIndex: number) => Key;
  /** Accessible table title (required). */
  caption: string;
  /** Visually hides the caption but keeps it for screen readers. */
  hideCaption?: boolean;
  emptyMessage?: ReactNode;
  /** Dims the table and sets aria-busy while data is loading. */
  busy?: boolean;
  className?: string;
}

function renderCell<T>(column: DataTableColumn<T>, row: T, rowIndex: number): ReactNode {
  if (column.cell) return column.cell(row, rowIndex);
  const value = row[column.accessor];
  if (value === null || value === undefined) return '—';
  return String(value);
}

/**
 * Generic, typed data table: columns are checked against the row type
 * (`accessor` only accepts keys of T; `cell` receives the typed row).
 */
export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  caption,
  hideCaption = false,
  emptyMessage = 'No hay registros para mostrar.',
  busy = false,
  className,
}: DataTableProps<T>) {
  return (
    // Focusable scroll region: allows horizontal scrolling with the keyboard.
    <div
      className={cx(styles.wrapper, className)}
      role="region"
      aria-label={caption}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
    >
      <table className={cx(styles.table, busy && styles.busy)} aria-busy={busy || undefined}>
        <caption className={cx(styles.caption, hideCaption && styles.srOnly)}>{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                className={styles[column.align ?? 'start']}
                style={column.width ? { width: column.width } : undefined}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className={styles.empty}>
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row, rowIndex) => (
              <tr key={getRowKey(row, rowIndex)}>
                {columns.map((column) => {
                  const content = renderCell(column, row, rowIndex);
                  const className = styles[column.align ?? 'start'];
                  return column.isRowHeader ? (
                    <th key={column.id} scope="row" className={className}>
                      {content}
                    </th>
                  ) : (
                    <td key={column.id} className={className}>
                      {content}
                    </td>
                  );
                })}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
