import type { ReactNode } from 'react';
import { IconAlert, IconCheckCircle, IconXCircle } from '@vooxell/ui-kit';
import styles from './Notice.module.scss';

type NoticeTone = 'success' | 'error' | 'warning' | 'info';

interface NoticeProps {
  tone: NoticeTone;
  title?: string;
  children?: ReactNode;
  /** role="alert" interrupts the screen reader; "status" is announced politely. */
  role?: 'alert' | 'status';
  id?: string;
}

const ICONS = {
  success: IconCheckCircle,
  error: IconXCircle,
  warning: IconAlert,
  info: IconAlert,
} as const;

export function Notice({ tone, title, children, role, id }: NoticeProps) {
  const Icon = ICONS[tone];
  return (
    <div className={`${styles.notice} ${styles[tone]}`} role={role} id={id}>
      <Icon className={styles.icon} />
      <div>
        {title && <p className={styles.title}>{title}</p>}
        {children}
      </div>
    </div>
  );
}
