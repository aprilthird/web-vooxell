'use client';

import { useEffect, useRef } from 'react';
import { Button, DataTable, StatusBadge, type DataTableColumn } from '@vooxell/ui-kit';
import {
  PROMOTION_TYPE_LABEL,
  type Category,
  type Product,
  type Promotion,
  type PromotionRule,
} from '@/lib/domain';
import type { PromotionInput } from '@/lib/promotion-schema';
import { describeRule, formatDate, formatDateTime } from '@/lib/format';
import { environmentConfig } from '@/config/environments';
import styles from './Form.module.scss';

interface ConflictPanelProps {
  mine: PromotionInput;
  current: Promotion;
  categories: Category[];
  products: Product[];
  onUseCurrent: () => void;
  onKeepMine: () => void;
}

interface ComparisonRow {
  field: string;
  mine: string;
  current: string;
}

/**
 * Shown when the SP detects that the "version" (rowversion) changed since the form
 * was opened. Compares field by field and lets the person decide: never overwrites silently.
 */
export function ConflictPanel({
  mine,
  current,
  categories,
  products,
  onUseCurrent,
  onKeepMine,
}: ConflictPanelProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  const categoryName = (id: number) => categories.find((c) => c.id === id)?.name ?? `#${id}`;
  const productName = (rule: PromotionRule) =>
    rule.type === 'DOS_POR_UNO'
      ? products.find((p) => p.id === rule.parameters.productId)?.name
      : undefined;
  const myRule = { type: mine.type, parameters: mine.parameters } as PromotionRule;
  const statusText = (active: boolean) => (active ? 'Activa' : 'Inactiva');

  const rows: ComparisonRow[] = [
    { field: 'Código', mine: mine.code.toUpperCase(), current: current.code },
    { field: 'Nombre', mine: mine.name, current: current.name },
    { field: 'Categoría', mine: categoryName(mine.categoryId), current: current.categoryName },
    {
      field: 'Tipo',
      mine: PROMOTION_TYPE_LABEL[mine.type],
      current: PROMOTION_TYPE_LABEL[current.type],
    },
    {
      field: 'Regla',
      mine: describeRule(myRule, productName(myRule)),
      current: describeRule(current, current.productName),
    },
    { field: 'Desde', mine: formatDate(mine.validFrom), current: formatDate(current.validFrom) },
    { field: 'Hasta', mine: formatDate(mine.validTo), current: formatDate(current.validTo) },
    { field: 'Estado', mine: statusText(mine.active), current: statusText(current.active) },
  ];

  const columns: DataTableColumn<ComparisonRow>[] = [
    { id: 'field', header: 'Campo', accessor: 'field', isRowHeader: true },
    { id: 'mine', header: 'Tu versión', accessor: 'mine' },
    {
      id: 'current',
      header: 'Versión guardada',
      cell: (row) => (
        <span className={styles.conflictCell}>
          {row.current}
          {row.current.trim() !== row.mine.trim() && (
            <StatusBadge tone="warning" label="Distinto" />
          )}
        </span>
      ),
    },
  ];

  return (
    <section className={styles.conflict} aria-labelledby="conflict-title" role="alert">
      <h2 id="conflict-title" ref={titleRef} tabIndex={-1}>
        Otra persona modificó esta promoción
      </h2>
      <p>
        <strong>{current.updatedBy}</strong> guardó cambios el{' '}
        {formatDateTime(current.updatedAt, environmentConfig().timeZone)} mientras la editabas. No
        se guardó nada. Revisa las diferencias y decide cómo continuar.
      </p>
      <DataTable
        caption="Comparación entre tu versión y la versión guardada"
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.field}
      />
      <div className={styles.actions}>
        <Button variant="secondary" onClick={onUseCurrent}>
          Descartar mis cambios y cargar la versión guardada
        </Button>
        <Button variant="danger" onClick={onKeepMine}>
          Conservar mis cambios (sobrescribir al guardar)
        </Button>
      </div>
    </section>
  );
}
