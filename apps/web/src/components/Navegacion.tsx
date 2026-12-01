'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from './Navegacion.module.scss';

const ENLACES = [
  { href: '/promociones', etiqueta: 'Promociones' },
  { href: '/recalculo', etiqueta: 'Recálculo de precios' },
] as const;

export function Navegacion() {
  const ruta = usePathname();
  return (
    <nav aria-label="Principal">
      <ul className={styles.lista}>
        {ENLACES.map(({ href, etiqueta }) => {
          const activo = ruta === href || ruta.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                className={styles.enlace}
                aria-current={activo ? 'page' : undefined}
              >
                {etiqueta}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
