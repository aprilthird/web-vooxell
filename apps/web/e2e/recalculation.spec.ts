import { expect, test } from '@playwright/test';

test.describe('Price recalculation', () => {
  test('keyboard use: skip to content and cancel the confirmation with Esc', async ({ page }) => {
    await page.goto('/recalculation');
    await expect(page.getByRole('button', { name: 'Recalcular precios' })).toBeEnabled();
    await page.locator('body').focus(); // the document gets focus before the first Tab
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused();

    const button = page.getByRole('button', { name: 'Recalcular precios' });
    await button.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: '¿Iniciar el recálculo de precios?' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(button).toBeFocused(); // focus returns to the button
  });

  test('launches, monitors live and blocks a second run', async ({ page, request }) => {
    await page.goto('/recalculation');
    const button = page.getByRole('button', { name: 'Recalcular precios' });
    await expect(button).toBeEnabled();

    await button.click();
    await page.getByRole('button', { name: 'Sí, iniciar recálculo' }).click();

    // While it runs: button disabled and the API rejects another run
    await expect(button).toBeDisabled();
    await expect(page.getByText('Hay un recálculo en curso')).toBeVisible();
    const second = await request.post('/api/recalculations');
    expect(second.status()).toBe(409);
    expect(await second.json()).toMatchObject({ code: 'RECALCULATION_IN_PROGRESS' });

    const bar = page.getByRole('progressbar');
    await expect(bar).not.toHaveAttribute('aria-valuenow', '0');

    // Final result (duration shortened to 8 s in playwright.config.ts)
    await expect(page.getByText('Recálculo completado').first()).toBeVisible({ timeout: 30_000 });
    await expect(bar).toHaveAttribute('aria-valuenow', '100');
    await expect(page.locator('[aria-live="polite"]')).toContainText('finalizado correctamente');
    await expect(button).toBeEnabled();

    // The history refreshes with the new run
    const history = page.getByRole('region', {
      name: 'Ejecuciones anteriores del recálculo de precios',
    });
    await expect(history.getByRole('row').nth(1)).toContainText('Completado');
    await expect(history.getByRole('row').nth(1)).toContainText('e2e@vooxell.test');
  });
});
