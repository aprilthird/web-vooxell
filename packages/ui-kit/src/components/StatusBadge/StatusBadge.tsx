import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import styles from './StatusBadge.module.scss';

export type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export interface StatusBadgeProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** Texto visible: el color nunca es la única señal del estado (WCAG 1.4.1). */
  label: string;
  tone?: StatusTone;
  /** Punto animado para estados "en progreso". */
  pulse?: boolean;
  icon?: ReactNode;
}

export function StatusBadge({
  label,
  tone = 'neutral',
  pulse = false,
  icon,
  className,
  ...rest
}: StatusBadgeProps) {
  return (
    <span className={cx(styles.badge, styles[tone], className)} {...rest}>
      {icon ? (
        <span className={styles.icon} aria-hidden="true">
          {icon}
        </span>
      ) : (
        <span className={cx(styles.dot, pulse && styles.pulse)} aria-hidden="true" />
      )}
      {label}
    </span>
  );
}
