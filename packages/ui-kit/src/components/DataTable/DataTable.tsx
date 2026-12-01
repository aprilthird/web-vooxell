import type { Key, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import styles from './DataTable.module.scss';

type Align = 'start' | 'center' | 'end';

interface DataTableColumnBase {
  /** Identificador único de la columna (se usa como key). */
  id: string;
  header: ReactNode;
  align?: Align;
  /** Ancho CSS opcional, p. ej. "8rem". */
  width?: string;
  /** Marca la celda como encabezado de fila (<th scope="row">) para lectores de pantalla. */
  isRowHeader?: boolean;
}

/** Columna que muestra directamente una propiedad de la fila. */
interface DataTableAccessorColumn<T> extends DataTableColumnBase {
  accessor: keyof T & string;
  cell?: never;
}

/** Columna con render personalizado. */
interface DataTableCellColumn<T> extends DataTableColumnBase {
  cell: (row: T, rowIndex: number) => ReactNode;
  accessor?: never;
}

export type DataTableColumn<T> = DataTableAccessorColumn<T> | DataTableCellColumn<T>;

export interface DataTableProps<T> {
  columns: ReadonlyArray<DataTableColumn<T>>;
  rows: ReadonlyArray<T>;
  getRowKey: (row: T, rowIndex: number) => Key;
  /** Título accesible de la tabla (obligatorio). */
  caption: string;
  /** Oculta visualmente el caption pero lo mantiene para lectores de pantalla. */
  hideCaption?: boolean;
  emptyMessage?: ReactNode;
  /** Atenúa la tabla y marca aria-busy mientras se cargan datos. */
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
 * Tabla de datos genérica y tipada: las columnas se validan contra el tipo de fila
 * (`accessor` sólo acepta claves de T; `cell` recibe la fila tipada).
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
    // Región desplazable enfocable: permite hacer scroll horizontal con teclado.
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
