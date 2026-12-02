/*
 * Domain types and catalogs. Isomorphic module: used by both server and client.
 *
 * Naming convention: code is in English, but the *values* persisted in SQL Server
 * (promotion types, validity, run statuses) keep the codes stored in the database
 * ('PORCENTAJE', 'EN_CURSO', ...). They are opaque identifiers shared with the
 * SQL layer, which is written in Spanish. User-facing labels live in the *_LABEL maps.
 */

export const PROMOTION_TYPES = [
  'PORCENTAJE',
  'MONTO_FIJO',
  'DOS_POR_UNO',
  'PRECIO_ESPECIAL',
] as const;
export type PromotionType = (typeof PROMOTION_TYPES)[number];

export const PROMOTION_TYPE_LABEL: Record<PromotionType, string> = {
  PORCENTAJE: 'Porcentaje',
  MONTO_FIJO: 'Monto fijo',
  DOS_POR_UNO: '2x1',
  PRECIO_ESPECIAL: 'Precio especial',
};

export interface ParametersByType {
  PORCENTAJE: { percentage: number; cap?: number };
  MONTO_FIJO: { amount: number; minPurchase: number };
  DOS_POR_UNO: { productId: number };
  PRECIO_ESPECIAL: { price: number };
}

/** Discriminated union type -> parameters: TypeScript knows which parameters each type has. */
export type PromotionRule = {
  [K in PromotionType]: { type: K; parameters: ParametersByType[K] };
}[PromotionType];

export const VALIDITIES = ['VIGENTE', 'PROXIMA', 'VENCIDA'] as const;
export type Validity = (typeof VALIDITIES)[number];

export const VALIDITY_LABEL: Record<Validity, string> = {
  VIGENTE: 'Vigente',
  PROXIMA: 'Próxima',
  VENCIDA: 'Vencida',
};

export type Promotion = PromotionRule & {
  id: number;
  code: string;
  name: string;
  categoryId: number;
  categoryName: string;
  productName: string | null;
  /** Calendar dates in ISO format YYYY-MM-DD (no time, no time zone). */
  validFrom: string;
  validTo: string;
  active: boolean;
  /** SQL Server rowversion as hex (0x...): optimistic concurrency token. */
  version: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
  validity: Validity;
};

export interface Category {
  id: number;
  code: string;
  name: string;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  categoryId: number;
  basePrice: number;
}

export type HistoryOperation = 'INSERT' | 'UPDATE' | 'DELETE';

export const HISTORY_OPERATION_LABEL: Record<HistoryOperation, string> = {
  INSERT: 'Creación',
  UPDATE: 'Edición',
  DELETE: 'Eliminación',
};

/** Business snapshot stored by dbo.fn_promocion_snapshot (mapped to English by the repository). */
export type PromotionSnapshot = PromotionRule & {
  code: string;
  name: string;
  categoryId: number;
  categoryName: string;
  productName: string | null;
  validFrom: string;
  validTo: string;
  active: boolean;
};

export interface HistoryEntry {
  id: number;
  operation: HistoryOperation;
  before: PromotionSnapshot | null;
  after: PromotionSnapshot;
  user: string;
  changedAt: string;
}

export interface Page<T> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
}

/* --------------------------------------------------------- Recalculation */
export const RECALCULATION_STATUSES = ['PENDIENTE', 'EN_CURSO', 'OK', 'ERROR'] as const;
export type RecalculationStatus = (typeof RECALCULATION_STATUSES)[number];

export const RECALCULATION_STATUS_LABEL: Record<RecalculationStatus, string> = {
  PENDIENTE: 'Pendiente',
  EN_CURSO: 'En curso',
  OK: 'Completado',
  ERROR: 'Error',
};

export interface RecalculationRun {
  id: number;
  status: RecalculationStatus;
  progress: number;
  startedBy: string;
  startedAt: string;
  finishedAt: string | null;
  totalProducts: number;
  processedProducts: number;
  message: string | null;
}

export function isRunActive(status: RecalculationStatus): boolean {
  return status === 'PENDIENTE' || status === 'EN_CURSO';
}
