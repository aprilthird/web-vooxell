import { StatusBadge, type StatusTone } from '@vooxell/ui-kit';
import {
  ETIQUETA_ESTADO_RECALCULO,
  ETIQUETA_VIGENCIA,
  type EstadoRecalculo,
  type Vigencia,
} from '@/lib/dominio';

const TONO_VIGENCIA: Record<Vigencia, StatusTone> = {
  VIGENTE: 'success',
  PROXIMA: 'info',
  VENCIDA: 'neutral',
};

export const TONO_RECALCULO: Record<EstadoRecalculo, StatusTone> = {
  PENDIENTE: 'neutral',
  EN_CURSO: 'info',
  OK: 'success',
  ERROR: 'danger',
};

export function BadgeVigencia({ vigencia }: { vigencia: Vigencia }) {
  return <StatusBadge tone={TONO_VIGENCIA[vigencia]} label={ETIQUETA_VIGENCIA[vigencia]} />;
}

export function BadgeActivo({ activo }: { activo: boolean }) {
  return (
    <StatusBadge tone={activo ? 'success' : 'warning'} label={activo ? 'Activa' : 'Inactiva'} />
  );
}

export function BadgeRecalculo({ estado }: { estado: EstadoRecalculo }) {
  return (
    <StatusBadge
      tone={TONO_RECALCULO[estado]}
      label={ETIQUETA_ESTADO_RECALCULO[estado]}
      pulse={estado === 'EN_CURSO' || estado === 'PENDIENTE'}
    />
  );
}
