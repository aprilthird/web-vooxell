import { StatusBadge, type StatusTone } from '@vooxell/ui-kit';
import {
  RECALCULATION_STATUS_LABEL,
  VALIDITY_LABEL,
  type RecalculationStatus,
  type Validity,
} from '@/lib/domain';

const VALIDITY_TONE: Record<Validity, StatusTone> = {
  VIGENTE: 'success',
  PROXIMA: 'info',
  VENCIDA: 'neutral',
};

export const RECALCULATION_TONE: Record<RecalculationStatus, StatusTone> = {
  PENDIENTE: 'neutral',
  EN_CURSO: 'info',
  OK: 'success',
  ERROR: 'danger',
};

export function ValidityBadge({ validity }: { validity: Validity }) {
  return <StatusBadge tone={VALIDITY_TONE[validity]} label={VALIDITY_LABEL[validity]} />;
}

export function ActiveBadge({ active }: { active: boolean }) {
  return (
    <StatusBadge tone={active ? 'success' : 'warning'} label={active ? 'Activa' : 'Inactiva'} />
  );
}

export function RecalculationBadge({ status }: { status: RecalculationStatus }) {
  return (
    <StatusBadge
      tone={RECALCULATION_TONE[status]}
      label={RECALCULATION_STATUS_LABEL[status]}
      pulse={status === 'EN_CURSO' || status === 'PENDIENTE'}
    />
  );
}
