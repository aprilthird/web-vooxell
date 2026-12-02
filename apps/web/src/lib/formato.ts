import type { ReglaPromocion } from './dominio';

export const LOCALE = 'es-CL';
const MONEDA = 'CLP';

const formatoMoneda = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: MONEDA,
  maximumFractionDigits: 0,
});

export function formatearMoneda(valor: number): string {
  return formatoMoneda.format(valor);
}

/** 'YYYY-MM-DD' -> 'DD-MM-YYYY' sin pasar por Date (evita corrimientos por zona horaria). */
export function formatearFecha(isoFecha: string): string {
  const [anio, mes, dia] = isoFecha.split('-');
  return anio && mes && dia ? `${dia}-${mes}-${anio}` : isoFecha;
}

/**
 * Fecha-hora "DD-MM-YYYY HH:mm:ss" en la zona horaria indicada.
 * Se arma a mano con formatToParts porque `dateStyle`/`timeStyle` produce textos
 * distintos en Node y en el navegador (versiones de ICU diferentes: espacios y
 * separadores), lo que provoca errores de hidratación en componentes cliente.
 */
export function formatearFechaHora(iso: string, zonaHoraria: string): string {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: zonaHoraria,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(iso))
      .map((parte) => [parte.type, parte.value]),
  );
  return `${partes.day}-${partes.month}-${partes.year} ${partes.hour}:${partes.minute}:${partes.second}`;
}

/** Fecha de hoy (YYYY-MM-DD) en una zona horaria concreta. */
export function hoyEnZona(zonaHoraria: string, ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zonaHoraria,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ahora);
}

export function formatearDuracion(
  inicioIso: string,
  finIso: string | null,
  ahora = Date.now(),
): string {
  const fin = finIso ? new Date(finIso).getTime() : ahora;
  const segundos = Math.max(0, Math.round((fin - new Date(inicioIso).getTime()) / 1000));
  const minutos = Math.floor(segundos / 60);
  return minutos > 0 ? `${minutos} min ${segundos % 60} s` : `${segundos} s`;
}

/** Descripción legible de la regla de descuento. */
export function describirRegla(regla: ReglaPromocion, productoNombre?: string | null): string {
  switch (regla.tipo) {
    case 'PORCENTAJE': {
      const { porcentaje, tope } = regla.parametros;
      return tope !== undefined
        ? `${porcentaje}% de descuento (tope ${formatearMoneda(tope)})`
        : `${porcentaje}% de descuento`;
    }
    case 'MONTO_FIJO':
      return `${formatearMoneda(regla.parametros.monto)} de descuento en compras desde ${formatearMoneda(
        regla.parametros.compraMinima,
      )}`;
    case 'DOS_POR_UNO':
      return `Lleva 2 y paga 1: ${productoNombre ?? `producto #${regla.parametros.productoId}`}`;
    case 'PRECIO_ESPECIAL':
      return `Precio especial de ${formatearMoneda(regla.parametros.precio)}`;
  }
}
