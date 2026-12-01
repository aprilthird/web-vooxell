import 'server-only';
import type {
  Categoria,
  EntradaHistorial,
  OperacionHistorial,
  Pagina,
  Producto,
  Promocion,
  ReglaPromocion,
  SnapshotPromocion,
  TipoPromocion,
  Vigencia,
} from '@/lib/dominio';
import type { DatosPromocion } from '@/lib/esquema-promocion';
import { configAmbiente } from '@/config/ambientes';
import { hoyEnZona } from '@/lib/formato';
import { ejecutarSp, filas, p, sql } from '../db';
import { ErrorNegocio } from '../errores';

/* ------------------------------------------------------------ mapeo filas */

interface FilaPromocion {
  id: number;
  codigo: string;
  nombre: string;
  categoria_id: number;
  categoria_nombre: string;
  tipo: TipoPromocion;
  parametros: string;
  producto_nombre: string | null;
  vigente_desde: Date;
  vigente_hasta: Date;
  activo: boolean;
  version: Buffer;
  creado_en: Date;
  actualizado_por: string;
  actualizado_en: Date;
  vigencia: Vigencia;
}

/** DATE de SQL Server llega como Date a medianoche UTC: se toma sólo la parte de fecha. */
const fechaIso = (fecha: Date): string => fecha.toISOString().slice(0, 10);

/** 'YYYY-MM-DD' -> Date a medianoche UTC (el driver usa UTC: no hay corrimiento de día). */
const aFechaSql = (iso: string): Date => new Date(`${iso}T00:00:00.000Z`);

export function versionAHex(version: Buffer): string {
  return `0x${version.toString('hex').toUpperCase()}`;
}

export function hexAVersion(hex: string): Buffer {
  if (!/^0x[0-9a-fA-F]{16}$/.test(hex)) {
    throw new ErrorNegocio('VALIDACION', 'La versión de la promoción no es válida.', 422);
  }
  return Buffer.from(hex.slice(2), 'hex');
}

function mapearPromocion(fila: FilaPromocion): Promocion {
  const regla = { tipo: fila.tipo, parametros: JSON.parse(fila.parametros) } as ReglaPromocion;
  return {
    ...regla,
    id: fila.id,
    codigo: fila.codigo,
    nombre: fila.nombre,
    categoriaId: fila.categoria_id,
    categoriaNombre: fila.categoria_nombre,
    productoNombre: fila.producto_nombre,
    vigenteDesde: fechaIso(fila.vigente_desde),
    vigenteHasta: fechaIso(fila.vigente_hasta),
    activo: fila.activo,
    version: versionAHex(fila.version),
    creadoEn: fila.creado_en.toISOString(),
    actualizadoPor: fila.actualizado_por,
    actualizadoEn: fila.actualizado_en.toISOString(),
    vigencia: fila.vigencia,
  };
}

const hoy = () => aFechaSql(hoyEnZona(configAmbiente().zonaHoraria));

/* ---------------------------------------------------------------- lectura */

export interface FiltrosPromocion {
  categoriaId?: number;
  tipo?: TipoPromocion;
  activo?: boolean;
  vigencia?: Vigencia;
  busqueda?: string;
  pagina: number;
  tamanoPagina: number;
}

export async function listarPromociones(filtros: FiltrosPromocion): Promise<Pagina<Promocion>> {
  const resultado = await ejecutarSp('dbo.usp_promocion_listar', [
    p('categoria_id', sql.Int, filtros.categoriaId ?? null),
    p('tipo', sql.VarChar(20), filtros.tipo ?? null),
    p('activo', sql.Bit, filtros.activo ?? null),
    p('vigencia', sql.VarChar(10), filtros.vigencia ?? null),
    p('busqueda', sql.NVarChar(100), filtros.busqueda ?? null),
    p('pagina', sql.Int, filtros.pagina),
    p('tamano_pagina', sql.Int, filtros.tamanoPagina),
    p('hoy', sql.Date, hoy()),
  ]);
  const [conteo] = filas<{ total: number }>(resultado, 0);
  return {
    total: conteo?.total ?? 0,
    filas: filas<FilaPromocion>(resultado, 1).map(mapearPromocion),
    pagina: filtros.pagina,
    tamanoPagina: filtros.tamanoPagina,
  };
}

export async function obtenerPromocion(id: number): Promise<Promocion | null> {
  const resultado = await ejecutarSp('dbo.usp_promocion_obtener', [
    p('id', sql.Int, id),
    p('hoy', sql.Date, hoy()),
  ]);
  const [fila] = filas<FilaPromocion>(resultado);
  return fila ? mapearPromocion(fila) : null;
}

interface FilaHistorial {
  id: number;
  operacion: OperacionHistorial;
  valores_anteriores: string | null;
  valores_nuevos: string;
  usuario: string;
  fecha: Date;
}

export async function historialPromocion(id: number): Promise<EntradaHistorial[]> {
  const resultado = await ejecutarSp('dbo.usp_promocion_historial', [
    p('promocion_id', sql.Int, id),
  ]);
  return filas<FilaHistorial>(resultado).map((fila) => ({
    id: Number(fila.id), // BIGINT llega como string
    operacion: fila.operacion,
    anteriores: fila.valores_anteriores
      ? (JSON.parse(fila.valores_anteriores) as SnapshotPromocion)
      : null,
    nuevos: JSON.parse(fila.valores_nuevos) as SnapshotPromocion,
    usuario: fila.usuario,
    fecha: fila.fecha.toISOString(),
  }));
}

export async function listarCategorias(): Promise<Categoria[]> {
  const resultado = await ejecutarSp('dbo.usp_categoria_listar');
  return filas<Categoria>(resultado);
}

export async function listarProductos(): Promise<Producto[]> {
  const resultado = await ejecutarSp('dbo.usp_producto_listar');
  return filas<{
    id: number;
    sku: string;
    nombre: string;
    categoria_id: number;
    precio_base: number;
  }>(resultado).map((fila) => ({
    id: fila.id,
    sku: fila.sku,
    nombre: fila.nombre,
    categoriaId: fila.categoria_id,
    precioBase: Number(fila.precio_base),
  }));
}

/* -------------------------------------------------------------- escritura */

function parametrosComunes(datos: DatosPromocion, usuario: string) {
  return [
    p('codigo', sql.VarChar(30), datos.codigo),
    p('nombre', sql.NVarChar(120), datos.nombre),
    p('categoria_id', sql.Int, datos.categoriaId),
    p('tipo', sql.VarChar(20), datos.tipo),
    // Sólo se serializan los parámetros ya validados por zod (sin claves extra).
    p('parametros', sql.NVarChar(sql.MAX), JSON.stringify(datos.parametros)),
    p('vigente_desde', sql.Date, aFechaSql(datos.vigenteDesde)),
    p('vigente_hasta', sql.Date, aFechaSql(datos.vigenteHasta)),
    p('activo', sql.Bit, datos.activo),
    p('usuario', sql.NVarChar(100), usuario),
  ];
}

export async function crearPromocion(datos: DatosPromocion, usuario: string): Promise<Promocion> {
  const resultado = await ejecutarSp('dbo.usp_promocion_crear', parametrosComunes(datos, usuario));
  const [fila] = filas<FilaPromocion>(resultado);
  if (!fila) throw new Error('El procedimiento no devolvió la promoción creada.');
  return mapearPromocion(fila);
}

export async function actualizarPromocion(
  id: number,
  versionHex: string,
  datos: DatosPromocion,
  usuario: string,
): Promise<Promocion> {
  const resultado = await ejecutarSp('dbo.usp_promocion_actualizar', [
    p('id', sql.Int, id),
    p('version', sql.VarBinary(8), hexAVersion(versionHex)),
    ...parametrosComunes(datos, usuario),
  ]);
  const [fila] = filas<FilaPromocion>(resultado);
  if (!fila) throw new Error('El procedimiento no devolvió la promoción actualizada.');
  return mapearPromocion(fila);
}
