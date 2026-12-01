import type { ReactNode } from 'react';
import styles from './EncabezadoPagina.module.scss';

interface EncabezadoPaginaProps {
  titulo: string;
  descripcion?: ReactNode;
  acciones?: ReactNode;
  antes?: ReactNode;
}

export function EncabezadoPagina({ titulo, descripcion, acciones, antes }: EncabezadoPaginaProps) {
  return (
    <div className={styles.encabezado}>
      <div>
        {antes}
        <h1 className={styles.titulo}>{titulo}</h1>
        {descripcion && <p className={styles.descripcion}>{descripcion}</p>}
      </div>
      {acciones && <div className={styles.acciones}>{acciones}</div>}
    </div>
  );
}
