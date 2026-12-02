import { expect, test } from '@playwright/test';

test.describe('Recálculo de precios', () => {
  test('se usa con teclado: saltar al contenido y cancelar la confirmación con Esc', async ({
    page,
  }) => {
    await page.goto('/recalculo');
    await expect(page.getByRole('button', { name: 'Recalcular precios' })).toBeEnabled();
    await page.locator('body').focus(); // el documento recibe el foco antes del primer Tab
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused();

    const boton = page.getByRole('button', { name: 'Recalcular precios' });
    await boton.focus();
    await page.keyboard.press('Enter');
    const dialogo = page.getByRole('dialog', { name: '¿Iniciar el recálculo de precios?' });
    await expect(dialogo).toBeVisible();
    await expect(dialogo.getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialogo).toBeHidden();
    await expect(boton).toBeFocused(); // el foco vuelve al botón
  });

  test('lanza, monitorea en vivo y bloquea una segunda ejecución', async ({ page, request }) => {
    await page.goto('/recalculo');
    const boton = page.getByRole('button', { name: 'Recalcular precios' });
    await expect(boton).toBeEnabled();

    await boton.click();
    await page.getByRole('button', { name: 'Sí, iniciar recálculo' }).click();

    // Mientras corre: botón deshabilitado y la API rechaza otra ejecución
    await expect(boton).toBeDisabled();
    await expect(page.getByText('Hay un recálculo en curso')).toBeVisible();
    const segundo = await request.post('/api/recalculo');
    expect(segundo.status()).toBe(409);

    const barra = page.getByRole('progressbar');
    await expect(barra).not.toHaveAttribute('aria-valuenow', '0');

    // Resultado final (duración acortada a 8 s en playwright.config.ts)
    await expect(page.getByText('Recálculo completado').first()).toBeVisible({ timeout: 30_000 });
    await expect(barra).toHaveAttribute('aria-valuenow', '100');
    await expect(page.locator('[aria-live="polite"]')).toContainText('finalizado correctamente');
    await expect(boton).toBeEnabled();

    // El historial se refresca con la nueva ejecución
    const historial = page.getByRole('region', {
      name: 'Ejecuciones anteriores del recálculo de precios',
    });
    await expect(historial.getByRole('row').nth(1)).toContainText('Completado');
    await expect(historial.getByRole('row').nth(1)).toContainText('e2e@vooxell.test');
  });
});
