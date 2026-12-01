'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useWatch, type FieldErrors, type Path } from 'react-hook-form';
import { Button, buttonClassName } from '@vooxell/ui-kit';
import {
  actualizarPromocionAccion,
  crearPromocionAccion,
  type ResultadoGuardado,
} from '@/app/promociones/acciones';
import { Aviso } from '@/components/Aviso';
import {
  ETIQUETA_TIPO,
  TIPOS_PROMOCION,
  type Categoria,
  type Producto,
  type Promocion,
  type TipoPromocion,
} from '@/lib/dominio';
import {
  aNumeroOpcional,
  esquemaPromocion,
  parametrosIniciales,
  type DatosPromocion,
  type EntradaPromocion,
} from '@/lib/esquema-promocion';
import { Campo } from './Campo';
import { PanelConflicto } from './PanelConflicto';
import styles from './Formulario.module.scss';

interface FormularioPromocionProps {
  categorias: Categoria[];
  productos: Producto[];
  /** Si viene, el formulario edita esa promoción; si no, crea una nueva. */
  promocion?: Promocion;
}

export function valoresDesdePromocion(promocion?: Promocion): EntradaPromocion {
  if (!promocion) {
    return {
      codigo: '',
      nombre: '',
      categoriaId: undefined,
      tipo: 'PORCENTAJE',
      parametros: parametrosIniciales('PORCENTAJE'),
      vigenteDesde: '',
      vigenteHasta: '',
      activo: true,
    } as unknown as EntradaPromocion;
  }
  return {
    codigo: promocion.codigo,
    nombre: promocion.nombre,
    categoriaId: promocion.categoriaId,
    tipo: promocion.tipo,
    parametros: { ...promocion.parametros },
    vigenteDesde: promocion.vigenteDesde,
    vigenteHasta: promocion.vigenteHasta,
    activo: promocion.activo,
  } as EntradaPromocion;
}

/** Lee el mensaje de error de una ruta anidada ("parametros.porcentaje"). */
function mensajeError(errores: FieldErrors<EntradaPromocion>, ruta: string): string | undefined {
  let actual: unknown = errores;
  for (const parte of ruta.split('.')) {
    if (actual === null || typeof actual !== 'object') return undefined;
    actual = (actual as Record<string, unknown>)[parte];
  }
  const mensaje = (actual as { message?: unknown } | undefined)?.message;
  return typeof mensaje === 'string' ? mensaje : undefined;
}

const numerico = { setValueAs: aNumeroOpcional } as const;

export function FormularioPromocion({
  categorias,
  productos,
  promocion,
}: FormularioPromocionProps) {
  const router = useRouter();
  const modoEdicion = promocion !== undefined;
  const [version, setVersion] = useState(promocion?.version ?? '');
  const [conflicto, setConflicto] = useState<Promocion | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [avisoInfo, setAvisoInfo] = useState<string | null>(null);
  const refErrorGeneral = useRef<HTMLDivElement>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    clearErrors,
    getValues,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EntradaPromocion, unknown, DatosPromocion>({
    resolver: zodResolver(esquemaPromocion),
    defaultValues: valoresDesdePromocion(promocion),
    mode: 'onTouched',
  });

  const tipo = useWatch({ control, name: 'tipo' });
  const categoriaId = useWatch({ control, name: 'categoriaId' });
  const vigenteDesde = useWatch({ control, name: 'vigenteDesde' });

  const productosCategoria = useMemo(
    () => productos.filter((producto) => producto.categoriaId === categoriaId),
    [productos, categoriaId],
  );

  useEffect(() => {
    if (errorGeneral) refErrorGeneral.current?.focus();
  }, [errorGeneral]);

  const error = (ruta: string) => mensajeError(errors, ruta);

  const alEnviar = handleSubmit(async (datos) => {
    setErrorGeneral(null);
    setAvisoInfo(null);
    let resultado: ResultadoGuardado;
    try {
      resultado = modoEdicion
        ? await actualizarPromocionAccion(promocion.id, version, datos)
        : await crearPromocionAccion(datos);
    } catch {
      setErrorGeneral('No fue posible comunicarse con el servidor. Intenta nuevamente.');
      return;
    }

    if (resultado.ok) {
      router.push(`/promociones/${resultado.id}?guardado=${modoEdicion ? 'editada' : 'creada'}`);
      router.refresh();
      return;
    }
    switch (resultado.tipo) {
      case 'validacion':
        for (const [campo, mensaje] of Object.entries(resultado.errores)) {
          setError(campo as Path<EntradaPromocion>, { type: 'server', message: mensaje });
        }
        setErrorGeneral(resultado.mensaje);
        break;
      case 'conflicto':
        setConflicto(resultado.actual);
        break;
      case 'error':
        setErrorGeneral(resultado.mensaje);
        break;
    }
  });

  const usarVersionActual = () => {
    if (!conflicto) return;
    reset(valoresDesdePromocion(conflicto));
    setVersion(conflicto.version);
    setConflicto(null);
    setAvisoInfo('Se cargó la versión actual de la promoción. Tus cambios fueron descartados.');
  };

  const conservarMisCambios = () => {
    if (!conflicto) return;
    setVersion(conflicto.version);
    setAvisoInfo(
      `Conservaste tus cambios. Al guardar reemplazarás la versión de ${conflicto.actualizadoPor}.`,
    );
    setConflicto(null);
  };

  return (
    <form onSubmit={alEnviar} noValidate className={styles.formulario} aria-busy={isSubmitting}>
      {conflicto && (
        <PanelConflicto
          mios={getValues()}
          actual={conflicto}
          categorias={categorias}
          productos={productos}
          onUsarActual={usarVersionActual}
          onConservarMios={conservarMisCambios}
        />
      )}

      {errorGeneral && (
        <div ref={refErrorGeneral} tabIndex={-1} className={styles.avisoFoco}>
          <Aviso tono="error" titulo="No se pudo guardar" role="alert">
            <p>{errorGeneral}</p>
          </Aviso>
        </div>
      )}
      {avisoInfo && (
        <Aviso tono="info" role="status">
          <p>{avisoInfo}</p>
        </Aviso>
      )}

      <p className={styles.nota}>
        Los campos marcados con <span aria-hidden="true">*</span>
        <span className="sr-only">asterisco</span> son obligatorios.
      </p>

      <fieldset className={styles.grupo}>
        <legend>Datos generales</legend>
        <div className={styles.rejilla}>
          <Campo
            id="codigo"
            etiqueta="Código"
            requerido
            error={error('codigo')}
            ayuda="Ej.: PROMO-050"
          >
            {(aria) => (
              <input {...aria} {...register('codigo')} autoComplete="off" maxLength={30} />
            )}
          </Campo>
          <Campo id="nombre" etiqueta="Nombre" requerido error={error('nombre')}>
            {(aria) => <input {...aria} {...register('nombre')} maxLength={120} />}
          </Campo>
          <Campo id="categoriaId" etiqueta="Categoría" requerido error={error('categoriaId')}>
            {(aria) => (
              <select
                {...aria}
                {...register('categoriaId', {
                  ...numerico,
                  onChange: () => {
                    const productoId = getValues('parametros.productoId' as Path<EntradaPromocion>);
                    const nuevaCategoria = getValues('categoriaId');
                    const sigueValido = productos.some(
                      (p) => p.id === productoId && p.categoriaId === nuevaCategoria,
                    );
                    if (getValues('tipo') === 'DOS_POR_UNO' && !sigueValido) {
                      setValue(
                        'parametros.productoId' as Path<EntradaPromocion>,
                        undefined as never,
                      );
                    }
                  },
                })}
              >
                <option value="">Selecciona una categoría</option>
                {categorias.map((categoria) => (
                  <option key={categoria.id} value={categoria.id}>
                    {categoria.nombre}
                  </option>
                ))}
              </select>
            )}
          </Campo>
          <div className={styles.checkbox}>
            <input id="activo" type="checkbox" {...register('activo')} />
            <label htmlFor="activo">Promoción activa</label>
          </div>
        </div>
      </fieldset>

      <fieldset className={styles.grupo}>
        <legend>Vigencia</legend>
        <div className={styles.rejilla}>
          <Campo id="vigenteDesde" etiqueta="Desde" requerido error={error('vigenteDesde')}>
            {(aria) => <input {...aria} type="date" {...register('vigenteDesde')} />}
          </Campo>
          <Campo
            id="vigenteHasta"
            etiqueta="Hasta"
            requerido
            error={error('vigenteHasta')}
            ayuda="No puede ser anterior a la fecha de inicio."
          >
            {(aria) => (
              <input
                {...aria}
                type="date"
                min={vigenteDesde || undefined}
                {...register('vigenteHasta', { deps: ['vigenteDesde'] })}
              />
            )}
          </Campo>
        </div>
      </fieldset>

      <fieldset className={styles.grupo}>
        <legend>Regla de descuento</legend>
        <div className={styles.rejilla}>
          <Campo id="tipo" etiqueta="Tipo de promoción" requerido error={error('tipo')}>
            {(aria) => (
              <select
                {...aria}
                {...register('tipo', {
                  onChange: (evento: { target: { value: string } }) => {
                    // Cada tipo tiene parámetros distintos: se reinician al cambiar.
                    setValue(
                      'parametros',
                      parametrosIniciales(evento.target.value as TipoPromocion),
                    );
                    clearErrors('parametros');
                  },
                })}
              >
                {TIPOS_PROMOCION.map((opcion) => (
                  <option key={opcion} value={opcion}>
                    {ETIQUETA_TIPO[opcion]}
                  </option>
                ))}
              </select>
            )}
          </Campo>

          {tipo === 'PORCENTAJE' && (
            <>
              <Campo
                id="porcentaje"
                etiqueta="Porcentaje de descuento (%)"
                requerido
                error={error('parametros.porcentaje')}
                ayuda="Entre 1 y 90."
              >
                {(aria) => (
                  <input
                    {...aria}
                    type="number"
                    inputMode="decimal"
                    min={1}
                    max={90}
                    step="0.01"
                    {...register('parametros.porcentaje', numerico)}
                  />
                )}
              </Campo>
              <Campo
                id="tope"
                etiqueta="Tope de descuento ($)"
                error={error('parametros.tope')}
                ayuda="Opcional. Monto máximo a descontar."
              >
                {(aria) => (
                  <input
                    {...aria}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    {...register('parametros.tope', numerico)}
                  />
                )}
              </Campo>
            </>
          )}

          {tipo === 'MONTO_FIJO' && (
            <>
              <Campo
                id="monto"
                etiqueta="Monto de descuento ($)"
                requerido
                error={error('parametros.monto')}
              >
                {(aria) => (
                  <input
                    {...aria}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    {...register('parametros.monto', numerico)}
                  />
                )}
              </Campo>
              <Campo
                id="compraMinima"
                etiqueta="Compra mínima ($)"
                requerido
                error={error('parametros.compraMinima')}
              >
                {(aria) => (
                  <input
                    {...aria}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    {...register('parametros.compraMinima', numerico)}
                  />
                )}
              </Campo>
            </>
          )}

          {tipo === 'DOS_POR_UNO' && (
            <Campo
              id="productoId"
              etiqueta="Producto"
              requerido
              error={error('parametros.productoId')}
              ayuda={
                categoriaId
                  ? 'Sólo se listan productos de la categoría seleccionada.'
                  : 'Primero selecciona una categoría.'
              }
            >
              {(aria) => (
                <select
                  {...aria}
                  disabled={!categoriaId}
                  {...register('parametros.productoId', numerico)}
                >
                  <option value="">Selecciona un producto</option>
                  {productosCategoria.map((producto) => (
                    <option key={producto.id} value={producto.id}>
                      {producto.nombre} ({producto.sku})
                    </option>
                  ))}
                </select>
              )}
            </Campo>
          )}

          {tipo === 'PRECIO_ESPECIAL' && (
            <Campo
              id="precio"
              etiqueta="Precio especial ($)"
              requerido
              error={error('parametros.precio')}
            >
              {(aria) => (
                <input
                  {...aria}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  {...register('parametros.precio', numerico)}
                />
              )}
            </Campo>
          )}
        </div>
      </fieldset>

      <div className={styles.acciones}>
        <Button type="submit" loading={isSubmitting} disabled={conflicto !== null}>
          {modoEdicion ? 'Guardar cambios' : 'Crear promoción'}
        </Button>
        <Link
          href={modoEdicion ? `/promociones/${promocion.id}` : '/promociones'}
          className={buttonClassName({ variant: 'secondary' })}
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
