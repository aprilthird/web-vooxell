import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@vooxell/ui-kit/styles.css';
import './globals.scss';
import { ambienteActual, configAmbiente } from '@/config/ambientes';
import { Navegacion } from '@/components/Navegacion';
import styles from './layout.module.scss';

export const metadata: Metadata = {
  title: { default: 'Promociones', template: '%s · Vooxell Promos' },
  description: 'Gestión de promociones y recálculo de precios',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const ambiente = ambienteActual();
  return (
    <html lang="es">
      <body>
        <a href="#contenido" className="saltar-contenido">
          Saltar al contenido
        </a>
        <header className={styles.header}>
          <div className={styles.headerInner}>
            <span className={styles.marca}>
              Vooxell <strong>Promos</strong>
            </span>
            <Navegacion />
            {ambiente !== 'production' && (
              <span className={styles.ambiente} title="Ambiente de ejecución">
                {configAmbiente(ambiente).etiqueta}
              </span>
            )}
          </div>
        </header>
        <main id="contenido" tabIndex={-1} className={styles.main}>
          {children}
        </main>
      </body>
    </html>
  );
}
