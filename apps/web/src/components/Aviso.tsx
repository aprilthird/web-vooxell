import type { ReactNode } from 'react';
import { IconAlert, IconCheckCircle, IconXCircle } from '@vooxell/ui-kit';
import styles from './Aviso.module.scss';

type TonoAviso = 'exito' | 'error' | 'advertencia' | 'info';

interface AvisoProps {
  tono: TonoAviso;
  titulo?: string;
  children?: ReactNode;
  /** role="alert" interrumpe al lector de pantalla; "status" se anuncia de forma educada. */
  role?: 'alert' | 'status';
  id?: string;
}

const ICONOS = {
  exito: IconCheckCircle,
  error: IconXCircle,
  advertencia: IconAlert,
  info: IconAlert,
} as const;

export function Aviso({ tono, titulo, children, role, id }: AvisoProps) {
  const Icono = ICONOS[tono];
  return (
    <div className={`${styles.aviso} ${styles[tono]}`} role={role} id={id}>
      <Icono className={styles.icono} />
      <div>
        {titulo && <p className={styles.titulo}>{titulo}</p>}
        {children}
      </div>
    </div>
  );
}
