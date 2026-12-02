import 'server-only';
import type {
  Category,
  HistoryEntry,
  HistoryOperation,
  Page,
  Product,
  Promotion,
  PromotionType,
  Validity,
} from '@/lib/domain';
import type { PromotionData } from '@/lib/promotion-schema';
import { environmentConfig } from '@/config/environments';
import { todayInTimeZone } from '@/lib/format';
import { executeSp, param, rowsOf, sql } from '../db';
import { BusinessError } from '../errors';
import { parametersToDb, ruleFromDb, snapshotFromDb } from './promotion-mappers';

/*
 * Data access for promotions. Stored procedures, their @parameters and the result
 * set columns belong to the SQL layer (Spanish); rows are mapped to the English domain here.
 */

/* ---------------------------------------------------------- row mapping */

/** Row returned by usp_promocion_obtener / usp_promocion_listar / crear / actualizar. */
interface PromotionRow {
  id: number;
  codigo: string;
  nombre: string;
  categoria_id: number;
  categoria_nombre: string;
  tipo: PromotionType;
  parametros: string;
  producto_nombre: string | null;
  vigente_desde: Date;
  vigente_hasta: Date;
  activo: boolean;
  version: Buffer;
  creado_en: Date;
  actualizado_por: string;
  actualizado_en: Date;
  vigencia: Validity;
}

/** SQL Server DATE arrives as a Date at UTC midnight: keep only the date part. */
const toIsoDate = (date: Date): string => date.toISOString().slice(0, 10);

/** 'YYYY-MM-DD' -> Date at UTC midnight (the driver uses UTC: no day shift). */
const toSqlDate = (iso: string): Date => new Date(`${iso}T00:00:00.000Z`);

export function versionToHex(version: Buffer): string {
  return `0x${version.toString('hex').toUpperCase()}`;
}

export function hexToVersion(hex: string): Buffer {
  if (!/^0x[0-9a-fA-F]{16}$/.test(hex)) {
    throw new BusinessError('VALIDATION', 'La versión de la promoción no es válida.', 422);
  }
  return Buffer.from(hex.slice(2), 'hex');
}

function mapPromotion(row: PromotionRow): Promotion {
  return {
    ...ruleFromDb(row.tipo, row.parametros),
    id: row.id,
    code: row.codigo,
    name: row.nombre,
    categoryId: row.categoria_id,
    categoryName: row.categoria_nombre,
    productName: row.producto_nombre,
    validFrom: toIsoDate(row.vigente_desde),
    validTo: toIsoDate(row.vigente_hasta),
    active: row.activo,
    version: versionToHex(row.version),
    createdAt: row.creado_en.toISOString(),
    updatedBy: row.actualizado_por,
    updatedAt: row.actualizado_en.toISOString(),
    validity: row.vigencia,
  };
}

const today = () => toSqlDate(todayInTimeZone(environmentConfig().timeZone));

/* ---------------------------------------------------------------- reads */

export interface PromotionFilters {
  categoryId?: number;
  type?: PromotionType;
  active?: boolean;
  validity?: Validity;
  search?: string;
  page: number;
  pageSize: number;
}

export async function listPromotions(filters: PromotionFilters): Promise<Page<Promotion>> {
  const result = await executeSp('dbo.usp_promocion_listar', [
    param('categoria_id', sql.Int, filters.categoryId ?? null),
    param('tipo', sql.VarChar(20), filters.type ?? null),
    param('activo', sql.Bit, filters.active ?? null),
    param('vigencia', sql.VarChar(10), filters.validity ?? null),
    param('busqueda', sql.NVarChar(100), filters.search ?? null),
    param('pagina', sql.Int, filters.page),
    param('tamano_pagina', sql.Int, filters.pageSize),
    param('hoy', sql.Date, today()),
  ]);
  const [count] = rowsOf<{ total: number }>(result, 0);
  return {
    total: count?.total ?? 0,
    rows: rowsOf<PromotionRow>(result, 1).map(mapPromotion),
    page: filters.page,
    pageSize: filters.pageSize,
  };
}

export async function getPromotion(id: number): Promise<Promotion | null> {
  const result = await executeSp('dbo.usp_promocion_obtener', [
    param('id', sql.Int, id),
    param('hoy', sql.Date, today()),
  ]);
  const [row] = rowsOf<PromotionRow>(result);
  return row ? mapPromotion(row) : null;
}

interface HistoryRow {
  id: number;
  operacion: HistoryOperation;
  valores_anteriores: string | null;
  valores_nuevos: string;
  usuario: string;
  fecha: Date;
}

export async function getPromotionHistory(id: number): Promise<HistoryEntry[]> {
  const result = await executeSp('dbo.usp_promocion_historial', [
    param('promocion_id', sql.Int, id),
  ]);
  return rowsOf<HistoryRow>(result).map((row) => ({
    id: Number(row.id), // BIGINT arrives as a string
    operation: row.operacion,
    before: row.valores_anteriores ? snapshotFromDb(row.valores_anteriores) : null,
    after: snapshotFromDb(row.valores_nuevos),
    user: row.usuario,
    changedAt: row.fecha.toISOString(),
  }));
}

export async function listCategories(): Promise<Category[]> {
  const result = await executeSp('dbo.usp_categoria_listar');
  return rowsOf<{ id: number; codigo: string; nombre: string }>(result).map((row) => ({
    id: row.id,
    code: row.codigo,
    name: row.nombre,
  }));
}

export async function listProducts(): Promise<Product[]> {
  const result = await executeSp('dbo.usp_producto_listar');
  return rowsOf<{
    id: number;
    sku: string;
    nombre: string;
    categoria_id: number;
    precio_base: number;
  }>(result).map((row) => ({
    id: row.id,
    sku: row.sku,
    name: row.nombre,
    categoryId: row.categoria_id,
    basePrice: Number(row.precio_base),
  }));
}

/* --------------------------------------------------------------- writes */

function commonParameters(data: PromotionData, user: string) {
  return [
    param('codigo', sql.VarChar(30), data.code),
    param('nombre', sql.NVarChar(120), data.name),
    param('categoria_id', sql.Int, data.categoryId),
    param('tipo', sql.VarChar(20), data.type),
    // Only the parameters already validated by zod are serialized (no extra keys).
    param('parametros', sql.NVarChar(sql.MAX), parametersToDb(data)),
    param('vigente_desde', sql.Date, toSqlDate(data.validFrom)),
    param('vigente_hasta', sql.Date, toSqlDate(data.validTo)),
    param('activo', sql.Bit, data.active),
    param('usuario', sql.NVarChar(100), user),
  ];
}

export async function createPromotion(data: PromotionData, user: string): Promise<Promotion> {
  const result = await executeSp('dbo.usp_promocion_crear', commonParameters(data, user));
  const [row] = rowsOf<PromotionRow>(result);
  if (!row) throw new Error('The procedure did not return the created promotion.');
  return mapPromotion(row);
}

export async function updatePromotion(
  id: number,
  versionHex: string,
  data: PromotionData,
  user: string,
): Promise<Promotion> {
  const result = await executeSp('dbo.usp_promocion_actualizar', [
    param('id', sql.Int, id),
    param('version', sql.VarBinary(8), hexToVersion(versionHex)),
    ...commonParameters(data, user),
  ]);
  const [row] = rowsOf<PromotionRow>(result);
  if (!row) throw new Error('The procedure did not return the updated promotion.');
  return mapPromotion(row);
}
