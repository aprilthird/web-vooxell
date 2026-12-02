import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@vooxell/ui-kit/styles.css';
import './globals.scss';
import { currentEnvironment, environmentConfig } from '@/config/environments';
import { Navigation } from '@/components/Navigation';
import styles from './layout.module.scss';

export const metadata: Metadata = {
  title: { default: 'Promociones', template: '%s · Vooxell Promos' },
  description: 'Gestión de promociones y recálculo de precios',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const environment = currentEnvironment();
  return (
    <html lang="es">
      <body>
        <a href="#content" className="skip-link">
          Saltar al contenido
        </a>
        <header className={styles.header}>
          <div className={styles.headerInner}>
            <span className={styles.brand}>
              Vooxell <strong>Promos</strong>
            </span>
            <Navigation />
            {environment !== 'production' && (
              <span className={styles.environment} title="Ambiente de ejecución">
                {environmentConfig(environment).label}
              </span>
            )}
          </div>
        </header>
        <main id="content" tabIndex={-1} className={styles.main}>
          {children}
        </main>
      </body>
    </html>
  );
}
