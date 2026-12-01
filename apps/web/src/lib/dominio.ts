/* Tipos y catálogos del dominio. Módulo isomorfo: lo usan servidor y cliente. */

export const TIPOS_PROMOCION = [
  'PORCENTAJE',
  'MONTO_FIJO',
  'DOS_POR_UNO',
  'PRECIO_ESPECIAL',
] as const;
export type TipoPromocion = (typeof TIPOS_PROMOCION)[number];

export const ETIQUETA_TIPO: Record<TipoPromocion, string> = {
  PORCENTAJE: 'Porcentaje',
  MONTO_FIJO: 'Monto fijo',
  DOS_POR_UNO: '2x1',
  PRECIO_ESPECIAL: 'Precio especial',
};

export interface ParametrosPorTipo {
  PORCENTAJE: { porcentaje: number; tope?: number };
  MONTO_FIJO: { monto: number; compraMinima: number };
  DOS_POR_UNO: { productoId: number };
  PRECIO_ESPECIAL: { precio: number };
}

/** Unión discriminada tipo -> parámetros: TypeScript sabe qué parámetros tiene cada tipo. */
export type ReglaPromocion = {
  [K in TipoPromocion]: { tipo: K; parametros: ParametrosPorTipo[K] };
}[TipoPromocion];

export const VIGENCIAS = ['VIGENTE', 'PROXIMA', 'VENCIDA'] as const;
export type Vigencia = (typeof VIGENCIAS)[number];

export const ETIQUETA_VIGENCIA: Record<Vigencia, string> = {
  VIGENTE: 'Vigente',
  PROXIMA: 'Próxima',
  VENCIDA: 'Vencida',
};

export type Promocion = ReglaPromocion & {
  id: number;
  codigo: string;
  nombre: string;
  categoriaId: number;
  categoriaNombre: string;
  productoNombre: string | null;
  /** Fechas de calendario en formato ISO YYYY-MM-DD (sin hora ni zona). */
  vigenteDesde: string;
  vigenteHasta: string;
  activo: boolean;
  /** rowversion de SQL Server en hexadecimal (0x...): token de concurrencia optimista. */
  version: string;
  creadoEn: string;
  actualizadoPor: string;
  actualizadoEn: string;
  vigencia: Vigencia;
};

export interface Categoria {
  id: number;
  codigo: string;
  nombre: string;
}

export interface Producto {
  id: number;
  sku: string;
  nombre: string;
  categoriaId: number;
  precioBase: number;
}

export type OperacionHistorial = 'INSERT' | 'UPDATE' | 'DELETE';

export const ETIQUETA_OPERACION: Record<OperacionHistorial, string> = {
  INSERT: 'Creación',
  UPDATE: 'Edición',
  DELETE: 'Eliminación',
};

/** Instantánea de negocio guardada por dbo.fn_promocion_snapshot. */
export interface SnapshotPromocion {
  codigo: string;
  nombre: string;
  categoria_id: number;
  categoria: string;
  tipo: TipoPromocion;
  parametros: Record<string, unknown>;
  producto: string | null;
  vigente_desde: string;
  vigente_hasta: string;
  activo: boolean;
}

export interface EntradaHistorial {
  id: number;
  operacion: OperacionHistorial;
  anteriores: SnapshotPromocion | null;
  nuevos: SnapshotPromocion;
  usuario: string;
  fecha: string;
}

export interface Pagina<T> {
  filas: T[];
  total: number;
  pagina: number;
  tamanoPagina: number;
}

/* ------------------------------------------------------------- Recálculo */
export const ESTADOS_RECALCULO = ['PENDIENTE', 'EN_CURSO', 'OK', 'ERROR'] as const;
export type EstadoRecalculo = (typeof ESTADOS_RECALCULO)[number];

export const ETIQUETA_ESTADO_RECALCULO: Record<EstadoRecalculo, string> = {
  PENDIENTE: 'Pendiente',
  EN_CURSO: 'En curso',
  OK: 'Completado',
  ERROR: 'Error',
};

export interface EjecucionRecalculo {
  id: number;
  estado: EstadoRecalculo;
  progreso: number;
  iniciadoPor: string;
  inicio: string;
  fin: string | null;
  productosTotal: number;
  productosProcesados: number;
  mensaje: string | null;
}

export function ejecucionActiva(estado: EstadoRecalculo): boolean {
  return estado === 'PENDIENTE' || estado === 'EN_CURSO';
}
