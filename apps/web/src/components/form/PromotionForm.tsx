'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useWatch, type FieldErrors, type Path } from 'react-hook-form';
import { Button, buttonClassName } from '@vooxell/ui-kit';
import {
  createPromotionAction,
  updatePromotionAction,
  type SaveResult,
} from '@/app/promotions/actions';
import { Notice } from '@/components/Notice';
import {
  PROMOTION_TYPE_LABEL,
  PROMOTION_TYPES,
  type Category,
  type Product,
  type Promotion,
  type PromotionType,
} from '@/lib/domain';
import {
  initialParameters,
  promotionSchema,
  toOptionalNumber,
  type PromotionData,
  type PromotionInput,
} from '@/lib/promotion-schema';
import { ConflictPanel } from './ConflictPanel';
import { Field } from './Field';
import styles from './Form.module.scss';

interface PromotionFormProps {
  categories: Category[];
  products: Product[];
  /** When present the form edits that promotion; otherwise it creates a new one. */
  promotion?: Promotion;
}

export function valuesFromPromotion(promotion?: Promotion): PromotionInput {
  if (!promotion) {
    return {
      code: '',
      name: '',
      categoryId: undefined,
      type: 'PORCENTAJE',
      parameters: initialParameters('PORCENTAJE'),
      validFrom: '',
      validTo: '',
      active: true,
    } as unknown as PromotionInput;
  }
  return {
    code: promotion.code,
    name: promotion.name,
    categoryId: promotion.categoryId,
    type: promotion.type,
    parameters: { ...promotion.parameters },
    validFrom: promotion.validFrom,
    validTo: promotion.validTo,
    active: promotion.active,
  } as PromotionInput;
}

/** Reads the error message of a nested path ("parameters.percentage"). */
function errorMessage(errors: FieldErrors<PromotionInput>, path: string): string | undefined {
  let current: unknown = errors;
  for (const part of path.split('.')) {
    if (current === null || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  const message = (current as { message?: unknown } | undefined)?.message;
  return typeof message === 'string' ? message : undefined;
}

const numeric = { setValueAs: toOptionalNumber } as const;

export function PromotionForm({ categories, products, promotion }: PromotionFormProps) {
  const router = useRouter();
  const isEdit = promotion !== undefined;
  const [version, setVersion] = useState(promotion?.version ?? '');
  const [conflict, setConflict] = useState<Promotion | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const generalErrorRef = useRef<HTMLDivElement>(null);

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
  } = useForm<PromotionInput, unknown, PromotionData>({
    resolver: zodResolver(promotionSchema),
    defaultValues: valuesFromPromotion(promotion),
    mode: 'onTouched',
  });

  const type = useWatch({ control, name: 'type' });
  const categoryId = useWatch({ control, name: 'categoryId' });
  const validFrom = useWatch({ control, name: 'validFrom' });

  const categoryProducts = useMemo(
    () => products.filter((product) => product.categoryId === categoryId),
    [products, categoryId],
  );

  useEffect(() => {
    if (generalError) generalErrorRef.current?.focus();
  }, [generalError]);

  const error = (path: string) => errorMessage(errors, path);

  const onSubmit = handleSubmit(async (data) => {
    setGeneralError(null);
    setInfoMessage(null);
    let result: SaveResult;
    try {
      result = isEdit
        ? await updatePromotionAction(promotion.id, version, data)
        : await createPromotionAction(data);
    } catch {
      setGeneralError('No fue posible comunicarse con el servidor. Intenta nuevamente.');
      return;
    }

    if (result.ok) {
      router.push(`/promotions/${result.id}?saved=${isEdit ? 'updated' : 'created'}`);
      router.refresh();
      return;
    }
    switch (result.kind) {
      case 'validation':
        for (const [field, message] of Object.entries(result.errors)) {
          setError(field as Path<PromotionInput>, { type: 'server', message });
        }
        setGeneralError(result.message);
        break;
      case 'conflict':
        setConflict(result.current);
        break;
      case 'error':
        setGeneralError(result.message);
        break;
    }
  });

  const loadCurrentVersion = () => {
    if (!conflict) return;
    reset(valuesFromPromotion(conflict));
    setVersion(conflict.version);
    setConflict(null);
    setInfoMessage('Se cargó la versión actual de la promoción. Tus cambios fueron descartados.');
  };

  const keepMyChanges = () => {
    if (!conflict) return;
    setVersion(conflict.version);
    setInfoMessage(
      `Conservaste tus cambios. Al guardar reemplazarás la versión de ${conflict.updatedBy}.`,
    );
    setConflict(null);
  };

  return (
    <form onSubmit={onSubmit} noValidate className={styles.form} aria-busy={isSubmitting}>
      {conflict && (
        <ConflictPanel
          mine={getValues()}
          current={conflict}
          categories={categories}
          products={products}
          onUseCurrent={loadCurrentVersion}
          onKeepMine={keepMyChanges}
        />
      )}

      {generalError && (
        <div ref={generalErrorRef} tabIndex={-1} className={styles.focusTarget}>
          <Notice tone="error" title="No se pudo guardar" role="alert">
            <p>{generalError}</p>
          </Notice>
        </div>
      )}
      {infoMessage && (
        <Notice tone="info" role="status">
          <p>{infoMessage}</p>
        </Notice>
      )}

      <p className={styles.note}>
        Los campos marcados con <span aria-hidden="true">*</span>
        <span className="sr-only">asterisco</span> son obligatorios.
      </p>

      <fieldset className={styles.group}>
        <legend>Datos generales</legend>
        <div className={styles.grid}>
          <Field id="code" label="Código" required error={error('code')} hint="Ej.: PROMO-050">
            {(aria) => <input {...aria} {...register('code')} autoComplete="off" maxLength={30} />}
          </Field>
          <Field id="name" label="Nombre" required error={error('name')}>
            {(aria) => <input {...aria} {...register('name')} maxLength={120} />}
          </Field>
          <Field id="categoryId" label="Categoría" required error={error('categoryId')}>
            {(aria) => (
              <select
                {...aria}
                {...register('categoryId', {
                  ...numeric,
                  onChange: () => {
                    // A 2x1 product must belong to the category: clear it if it no longer does.
                    const productId = getValues('parameters.productId' as Path<PromotionInput>);
                    const newCategory = getValues('categoryId');
                    const stillValid = products.some(
                      (p) => p.id === productId && p.categoryId === newCategory,
                    );
                    if (getValues('type') === 'DOS_POR_UNO' && !stillValid) {
                      setValue('parameters.productId' as Path<PromotionInput>, undefined as never);
                    }
                  },
                })}
              >
                <option value="">Selecciona una categoría</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <div className={styles.checkbox}>
            <input id="active" type="checkbox" {...register('active')} />
            <label htmlFor="active">Promoción activa</label>
          </div>
        </div>
      </fieldset>

      <fieldset className={styles.group}>
        <legend>Vigencia</legend>
        <div className={styles.grid}>
          <Field id="validFrom" label="Desde" required error={error('validFrom')}>
            {(aria) => <input {...aria} type="date" {...register('validFrom')} />}
          </Field>
          <Field
            id="validTo"
            label="Hasta"
            required
            error={error('validTo')}
            hint="No puede ser anterior a la fecha de inicio."
          >
            {(aria) => (
              <input
                {...aria}
                type="date"
                min={validFrom || undefined}
                {...register('validTo', { deps: ['validFrom'] })}
              />
            )}
          </Field>
        </div>
      </fieldset>

      <fieldset className={styles.group}>
        <legend>Regla de descuento</legend>
        <div className={styles.grid}>
          <Field id="type" label="Tipo de promoción" required error={error('type')}>
            {(aria) => (
              <select
                {...aria}
                {...register('type', {
                  onChange: (event: { target: { value: string } }) => {
                    // Each type has different parameters: reset them on change.
                    setValue('parameters', initialParameters(event.target.value as PromotionType));
                    clearErrors('parameters');
                  },
                })}
              >
                {PROMOTION_TYPES.map((option) => (
                  <option key={option} value={option}>
                    {PROMOTION_TYPE_LABEL[option]}
                  </option>
                ))}
              </select>
            )}
          </Field>

          {type === 'PORCENTAJE' && (
            <>
              <Field
                id="percentage"
                label="Porcentaje de descuento (%)"
                required
                error={error('parameters.percentage')}
                hint="Entre 1 y 90."
              >
                {(aria) => (
                  <input
                    {...aria}
                    type="number"
                    inputMode="decimal"
                    min={1}
                    max={90}
                    step="0.01"
                    {...register('parameters.percentage', numeric)}
                  />
                )}
              </Field>
              <Field
                id="cap"
                label="Tope de descuento ($)"
                error={error('parameters.cap')}
                hint="Opcional. Monto máximo a descontar."
              >
                {(aria) => (
                  <input
                    {...aria}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    {...register('parameters.cap', numeric)}
                  />
                )}
              </Field>
            </>
          )}

          {type === 'MONTO_FIJO' && (
            <>
              <Field
                id="amount"
                label="Monto de descuento ($)"
                required
                error={error('parameters.amount')}
              >
                {(aria) => (
                  <input
                    {...aria}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    {...register('parameters.amount', numeric)}
                  />
                )}
              </Field>
              <Field
                id="minPurchase"
                label="Compra mínima ($)"
                required
                error={error('parameters.minPurchase')}
              >
                {(aria) => (
                  <input
                    {...aria}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    {...register('parameters.minPurchase', numeric)}
                  />
                )}
              </Field>
            </>
          )}

          {type === 'DOS_POR_UNO' && (
            <Field
              id="productId"
              label="Producto"
              required
              error={error('parameters.productId')}
              hint={
                categoryId
                  ? 'Sólo se listan productos de la categoría seleccionada.'
                  : 'Primero selecciona una categoría.'
              }
            >
              {(aria) => (
                <select
                  {...aria}
                  disabled={!categoryId}
                  {...register('parameters.productId', numeric)}
                >
                  <option value="">Selecciona un producto</option>
                  {categoryProducts.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name} ({product.sku})
                    </option>
                  ))}
                </select>
              )}
            </Field>
          )}

          {type === 'PRECIO_ESPECIAL' && (
            <Field
              id="price"
              label="Precio especial ($)"
              required
              error={error('parameters.price')}
            >
              {(aria) => (
                <input
                  {...aria}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  {...register('parameters.price', numeric)}
                />
              )}
            </Field>
          )}
        </div>
      </fieldset>

      <div className={styles.actions}>
        <Button type="submit" loading={isSubmitting} disabled={conflict !== null}>
          {isEdit ? 'Guardar cambios' : 'Crear promoción'}
        </Button>
        <Link
          href={isEdit ? `/promotions/${promotion.id}` : '/promotions'}
          className={buttonClassName({ variant: 'secondary' })}
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
