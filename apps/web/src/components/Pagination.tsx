import Link from 'next/link';
import styles from './Pagination.module.scss';

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  /** Builds the href of a page keeping the current filters. */
  pageHref: (page: number) => string;
  label?: string;
}

/** Visible pages: first, last and neighbours of the current one, with "…" between gaps. */
export function visiblePages(current: number, totalPages: number): Array<number | 'gap'> {
  const pages = new Set([1, totalPages, current - 1, current, current + 1]);
  const sorted = [...pages].filter((n) => n >= 1 && n <= totalPages).sort((a, b) => a - b);
  const result: Array<number | 'gap'> = [];
  sorted.forEach((pageNumber, index) => {
    const previous = sorted[index - 1];
    if (previous !== undefined && pageNumber - previous > 1) result.push('gap');
    result.push(pageNumber);
  });
  return result;
}

export function Pagination({
  page,
  pageSize,
  total,
  pageHref,
  label = 'Paginación',
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  return (
    <div className={styles.container}>
      <p className={styles.summary}>
        {total === 0 ? 'Sin resultados' : `Mostrando ${from}–${to} de ${total}`}
      </p>
      {totalPages > 1 && (
        <nav aria-label={label}>
          <ul className={styles.list}>
            <li>
              {page > 1 ? (
                <Link className={styles.link} href={pageHref(page - 1)} rel="prev">
                  ← Anterior
                </Link>
              ) : (
                <span className={styles.disabled} aria-disabled="true">
                  ← Anterior
                </span>
              )}
            </li>
            {visiblePages(page, totalPages).map((item, index) =>
              item === 'gap' ? (
                <li key={`gap-${index}`} aria-hidden="true" className={styles.gap}>
                  …
                </li>
              ) : (
                <li key={item}>
                  <Link
                    className={styles.link}
                    href={pageHref(item)}
                    aria-current={item === page ? 'page' : undefined}
                    aria-label={`Página ${item}`}
                  >
                    {item}
                  </Link>
                </li>
              ),
            )}
            <li>
              {page < totalPages ? (
                <Link className={styles.link} href={pageHref(page + 1)} rel="next">
                  Siguiente →
                </Link>
              ) : (
                <span className={styles.disabled} aria-disabled="true">
                  Siguiente →
                </span>
              )}
            </li>
          </ul>
        </nav>
      )}
    </div>
  );
}
