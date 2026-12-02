'use server';

import { revalidatePath } from 'next/cache';
import type { z } from 'zod';
import type { Promotion } from '@/lib/domain';
import { promotionSchema } from '@/lib/promotion-schema';
import { env } from '@/server/env';
import { BusinessError } from '@/server/errors';
import { createPromotion, getPromotion, updatePromotion } from '@/server/repositories/promotions';

export type SaveResult =
  | { ok: true; id: number }
  | { ok: false; kind: 'validation'; message: string; errors: Record<string, string> }
  | { ok: false; kind: 'conflict'; message: string; current: Promotion }
  | { ok: false; kind: 'error'; message: string };

function fieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    errors[issue.path.join('.')] ??= issue.message;
  }
  return errors;
}

const invalidFields = (error: z.ZodError): SaveResult => ({
  ok: false,
  kind: 'validation',
  message: 'Revisa los campos marcados.',
  errors: fieldErrors(error),
});

function resultFromError(error: unknown): SaveResult {
  if (error instanceof BusinessError) {
    if (error.code === 'DUPLICATE_CODE') {
      return {
        ok: false,
        kind: 'validation',
        message: error.message,
        errors: { code: error.message },
      };
    }
    if (error.code === 'VALIDATION') {
      return { ok: false, kind: 'validation', message: error.message, errors: {} };
    }
    return { ok: false, kind: 'error', message: error.message };
  }
  console.error('[promotion actions] unexpected error', error);
  return {
    ok: false,
    kind: 'error',
    message: 'No fue posible guardar la promoción. Intenta nuevamente.',
  };
}

/*
 * Server Actions are public endpoints: EVERYTHING is validated again with the
 * same zod schema used by the form, without trusting what the client sends.
 */

export async function createPromotionAction(input: unknown): Promise<SaveResult> {
  const validation = promotionSchema.safeParse(input);
  if (!validation.success) return invalidFields(validation.error);
  try {
    const created = await createPromotion(validation.data, env().APP_USER);
    revalidatePath('/promotions');
    return { ok: true, id: created.id };
  } catch (error) {
    return resultFromError(error);
  }
}

export async function updatePromotionAction(
  id: unknown,
  version: unknown,
  input: unknown,
): Promise<SaveResult> {
  if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0 || typeof version !== 'string') {
    return { ok: false, kind: 'error', message: 'Solicitud inválida.' };
  }
  const validation = promotionSchema.safeParse(input);
  if (!validation.success) return invalidFields(validation.error);
  try {
    await updatePromotion(id, version, validation.data, env().APP_USER);
    revalidatePath('/promotions');
    revalidatePath(`/promotions/${id}`);
    return { ok: true, id };
  } catch (error) {
    // Concurrency conflict: return the current version so the UI can show the
    // conflict and let the person decide, instead of silently overwriting.
    if (error instanceof BusinessError && error.code === 'VERSION_CONFLICT') {
      const current = await getPromotion(id);
      if (!current) return { ok: false, kind: 'error', message: 'La promoción ya no existe.' };
      return { ok: false, kind: 'conflict', message: error.message, current };
    }
    return resultFromError(error);
  }
}
