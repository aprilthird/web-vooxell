import { cx } from '../../utils/cx';
import type { StatusTone } from '../StatusBadge/StatusBadge';
import styles from './ProgressBar.module.scss';

export interface ProgressBarProps {
  /** Value between 0 and 100. */
  value: number;
  /** Accessible name of the bar. */
  label: string;
  tone?: Exclude<StatusTone, 'neutral'>;
  showValue?: boolean;
  className?: string;
}

export function ProgressBar({
  value,
  label,
  tone = 'info',
  showValue = true,
  className,
}: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, Math.round(value)));
  return (
    <div className={cx(styles.container, className)}>
      <div
        className={styles.track}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
        aria-valuetext={`${clamped}%`}
      >
        <div className={cx(styles.fill, styles[tone])} style={{ width: `${clamped}%` }} />
      </div>
      {showValue && (
        <span className={styles.value} aria-hidden="true">
          {clamped}%
        </span>
      )}
    </div>
  );
}
