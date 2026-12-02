import type { PromotionRule } from './domain';

export const LOCALE = 'es-CL';
const CURRENCY = 'CLP';

const currencyFormat = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  maximumFractionDigits: 0,
});

export function formatCurrency(value: number): string {
  return currencyFormat.format(value);
}

/** 'YYYY-MM-DD' -> 'DD-MM-YYYY' without going through Date (avoids time zone shifts). */
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  return year && month && day ? `${day}-${month}-${year}` : isoDate;
}

/**
 * Date-time "DD-MM-YYYY HH:mm:ss" in the given time zone.
 * Built by hand with formatToParts because `dateStyle`/`timeStyle` produce different
 * strings in Node and in the browser (different ICU versions: spaces and separators),
 * which causes hydration errors in client components.
 */
export function formatDateTime(iso: string, timeZone: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(iso))
      .map((part) => [part.type, part.value]),
  );
  return `${parts.day}-${parts.month}-${parts.year} ${parts.hour}:${parts.minute}:${parts.second}`;
}

/** Today's date (YYYY-MM-DD) in a specific time zone. */
export function todayInTimeZone(timeZone: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function formatDuration(startIso: string, endIso: string | null, now = Date.now()): string {
  const end = endIso ? new Date(endIso).getTime() : now;
  const seconds = Math.max(0, Math.round((end - new Date(startIso).getTime()) / 1000));
  const minutes = Math.floor(seconds / 60);
  return minutes > 0 ? `${minutes} min ${seconds % 60} s` : `${seconds} s`;
}

/** Human-readable (Spanish) description of the discount rule. */
export function describeRule(rule: PromotionRule, productName?: string | null): string {
  switch (rule.type) {
    case 'PORCENTAJE': {
      const { percentage, cap } = rule.parameters;
      return cap !== undefined
        ? `${percentage}% de descuento (tope ${formatCurrency(cap)})`
        : `${percentage}% de descuento`;
    }
    case 'MONTO_FIJO':
      return `${formatCurrency(rule.parameters.amount)} de descuento en compras desde ${formatCurrency(
        rule.parameters.minPurchase,
      )}`;
    case 'DOS_POR_UNO':
      return `Lleva 2 y paga 1: ${productName ?? `producto #${rule.parameters.productId}`}`;
    case 'PRECIO_ESPECIAL':
      return `Precio especial de ${formatCurrency(rule.parameters.price)}`;
  }
}
