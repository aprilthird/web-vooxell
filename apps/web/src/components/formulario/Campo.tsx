import type { ReactNode } from 'react';
import styles from './Formulario.module.scss';

interface CampoProps {
  id: string;
  etiqueta: string;
  error?: string;
  ayuda?: string;
  requerido?: boolean;
  /** Recibe los atributos ARIA que debe aplicar al control (invalid + describedby). */
  children: (aria: {
    id: string;
    'aria-invalid': boolean | undefined;
    'aria-describedby': string | undefined;
    'aria-required': boolean | undefined;
  }) => ReactNode;
}

/** Label + control + ayuda + error, asociados correctamente para lectores de pantalla. */
export function Campo({ id, etiqueta, error, ayuda, requerido, children }: CampoProps) {
  const idAyuda = ayuda ? `${id}-ayuda` : undefined;
  const idError = error ? `${id}-error` : undefined;
  const describedBy = [idAyuda, idError].filter(Boolean).join(' ') || undefined;

  return (
    <div className={styles.campo}>
      <label htmlFor={id}>
        {etiqueta}
        {requerido && (
          <span className={styles.requerido} aria-hidden="true">
            {' '}
            *
          </span>
        )}
      </label>
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy,
        'aria-required': requerido || undefined,
      })}
      {ayuda && (
        <p id={idAyuda} className={styles.ayuda}>
          {ayuda}
        </p>
      )}
      {error && (
        <p id={idError} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
