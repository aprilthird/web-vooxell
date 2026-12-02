'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from './Navigation.module.scss';

const LINKS = [
  { href: '/promotions', label: 'Promociones' },
  { href: '/recalculation', label: 'Recálculo de precios' },
] as const;

export function Navigation() {
  const pathname = usePathname();
  return (
    <nav aria-label="Principal">
      <ul className={styles.list}>
        {LINKS.map(({ href, label }) => {
          const isCurrent = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                className={styles.link}
                aria-current={isCurrent ? 'page' : undefined}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
