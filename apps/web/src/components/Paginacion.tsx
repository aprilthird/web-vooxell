import Link from 'next/link';
import styles from './Paginacion.module.scss';

interface PaginacionProps {
  pagina: number;
  tamanoPagina: number;
  total: number;
  /** Construye el href de una página conservando los filtros actuales. */
  hrefPagina: (pagina: number) => string;
  etiqueta?: string;
}

/** Páginas visibles: primera, última y vecinas de la actual, con "…" entre saltos. */
export function paginasVisibles(actual: number, totalPaginas: number): Array<number | 'salto'> {
  const paginas = new Set([1, totalPaginas, actual - 1, actual, actual + 1]);
  const ordenadas = [...paginas].filter((n) => n >= 1 && n <= totalPaginas).sort((a, b) => a - b);
  const resultado: Array<number | 'salto'> = [];
  ordenadas.forEach((numero, indice) => {
    const anterior = ordenadas[indice - 1];
    if (anterior !== undefined && numero - anterior > 1) resultado.push('salto');
    resultado.push(numero);
  });
  return resultado;
}

export function Paginacion({
  pagina,
  tamanoPagina,
  total,
  hrefPagina,
  etiqueta = 'Paginación',
}: PaginacionProps) {
  const totalPaginas = Math.max(1, Math.ceil(total / tamanoPagina));
  const desde = total === 0 ? 0 : (pagina - 1) * tamanoPagina + 1;
  const hasta = Math.min(total, pagina * tamanoPagina);

  return (
    <div className={styles.contenedor}>
      <p className={styles.resumen}>
        {total === 0 ? 'Sin resultados' : `Mostrando ${desde}–${hasta} de ${total}`}
      </p>
      {totalPaginas > 1 && (
        <nav aria-label={etiqueta}>
          <ul className={styles.lista}>
            <li>
              {pagina > 1 ? (
                <Link className={styles.enlace} href={hrefPagina(pagina - 1)} rel="prev">
                  ← Anterior
                </Link>
              ) : (
                <span className={styles.deshabilitado} aria-disabled="true">
                  ← Anterior
                </span>
              )}
            </li>
            {paginasVisibles(pagina, totalPaginas).map((item, indice) =>
              item === 'salto' ? (
                <li key={`salto-${indice}`} aria-hidden="true" className={styles.salto}>
                  …
                </li>
              ) : (
                <li key={item}>
                  <Link
                    className={styles.enlace}
                    href={hrefPagina(item)}
                    aria-current={item === pagina ? 'page' : undefined}
                    aria-label={`Página ${item}`}
                  >
                    {item}
                  </Link>
                </li>
              ),
            )}
            <li>
              {pagina < totalPaginas ? (
                <Link className={styles.enlace} href={hrefPagina(pagina + 1)} rel="next">
                  Siguiente →
                </Link>
              ) : (
                <span className={styles.deshabilitado} aria-disabled="true">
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
