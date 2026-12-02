import { expect, test, type Page } from '@playwright/test';

const today = new Date().toISOString().slice(0, 10);
const inDays = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

// Locators use the Spanish UI labels: that is what the user (and assistive tech) sees.
async function createPromotion(page: Page, code: string, name: string): Promise<string> {
  await page.goto('/promotions/new');
  await page.getByLabel('Código').fill(code);
  await page.getByLabel('Nombre').fill(name);
  await page.getByLabel('Categoría').selectOption({ label: 'Electrónica' });
  await page.getByLabel('Porcentaje de descuento (%)').fill('15');
  await page.getByLabel('Tope de descuento ($)').fill('10000');
  await page.getByLabel('Desde').fill(today);
  await page.getByLabel('Hasta').fill(inDays(30));
  await page.getByRole('button', { name: 'Crear promoción' }).click();
  await expect(page).toHaveURL(/\/promotions\/\d+\?saved=created$/);
  return page.url().match(/\/promotions\/(\d+)/)![1]!;
}

test.describe('Promotions', () => {
  test('the list filters by type and validity with server-side pagination', async ({ page }) => {
    await page.goto('/promotions');
    await expect(page.getByRole('heading', { level: 1, name: 'Promociones' })).toBeVisible();

    await page.getByLabel('Tipo').selectOption('DOS_POR_UNO');
    await page.getByLabel('Vigencia').selectOption('VIGENTE');
    await page.getByRole('button', { name: 'Aplicar filtros' }).click();

    await expect(page).toHaveURL(/type=DOS_POR_UNO/);
    const rows = page.getByRole('table').getByRole('row');
    await expect(rows.nth(1)).toContainText('Lleva 2 y paga 1');
    await expect(page.getByRole('table')).not.toContainText('Vencida');
  });

  test('the form validates and swaps parameters by type', async ({ page }) => {
    await page.goto('/promotions/new');
    await page.getByRole('button', { name: 'Crear promoción' }).click();

    await expect(page.locator('#categoryId-error')).toHaveText('Selecciona una categoría');
    await expect(page.getByText('Ingresa el porcentaje')).toBeVisible();
    await expect(page.getByLabel('Código')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByLabel('Código')).toBeFocused(); // focus moves to the first error

    await page.getByLabel('Porcentaje de descuento (%)').fill('95');
    await page.getByLabel('Desde').fill(inDays(10));
    await page.getByLabel('Hasta').fill(inDays(1));
    await page.getByRole('button', { name: 'Crear promoción' }).click();
    await expect(page.getByText('El porcentaje máximo es 90')).toBeVisible();
    await expect(
      page.getByText('La fecha de fin no puede ser anterior a la de inicio'),
    ).toBeVisible();

    // DOS_POR_UNO asks for a product, filtered by the selected category
    await page.getByLabel('Tipo de promoción').selectOption('DOS_POR_UNO');
    await expect(page.getByLabel('Porcentaje de descuento (%)')).toHaveCount(0);
    await expect(page.getByLabel('Producto')).toBeDisabled();
    await page.getByLabel('Categoría').selectOption({ label: 'Deportes' });
    await expect(page.getByLabel('Producto')).toBeEnabled();
    await expect(page.getByLabel('Producto').locator('option')).toHaveCount(7); // placeholder + 6

    await page.getByLabel('Tipo de promoción').selectOption('MONTO_FIJO');
    await expect(page.getByLabel('Monto de descuento ($)')).toBeVisible();
    await expect(page.getByLabel('Compra mínima ($)')).toBeVisible();
  });

  test('creating a promotion records the creation in the history', async ({ page }) => {
    const code = `E2E-${Date.now()}`;
    await createPromotion(page, code, 'Promo creada por e2e');

    await expect(page.getByRole('status')).toContainText('se creó correctamente');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Promo creada por e2e');
    const history = page.getByRole('region', { name: 'Historial de cambios de la promoción' });
    await expect(history).toContainText('Creación');
    await expect(history).toContainText('e2e@vooxell.test');
    await expect(history).toContainText('15% de descuento');
  });

  test('detects the conflict when someone else edited the promotion', async ({ browser }) => {
    const contextA = await browser.newContext();
    const contextB = await browser.newContext();
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    const id = await createPromotion(pageA, `E2E-C-${Date.now()}`, 'Original');

    // Both people open the form with the same version
    await pageA.goto(`/promotions/${id}/edit`);
    await pageB.goto(`/promotions/${id}/edit`);

    // A saves first
    await pageA.getByLabel('Nombre').fill('Cambio de A');
    await pageA.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(pageA).toHaveURL(new RegExp(`/promotions/${id}\\?saved=updated`));

    // B saves with the stale version: the conflict is shown, nothing is overwritten
    await pageB.getByLabel('Nombre').fill('Cambio de B');
    await pageB.getByRole('button', { name: 'Guardar cambios' }).click();
    const conflict = pageB.getByRole('alert').filter({ hasText: 'Otra persona modificó' });
    await expect(conflict).toBeVisible();
    await expect(conflict).toContainText('Cambio de A');
    await expect(conflict).toContainText('Distinto');
    await expect(
      pageB.getByRole('heading', { name: 'Otra persona modificó esta promoción' }),
    ).toBeFocused();

    // B loads the saved version and edits on top of it
    await pageB.getByRole('button', { name: /Descartar mis cambios/ }).click();
    await expect(pageB.getByLabel('Nombre')).toHaveValue('Cambio de A');
    await pageB.getByLabel('Nombre').fill('Cambio de B sobre A');
    await pageB.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(pageB).toHaveURL(new RegExp(`/promotions/${id}\\?saved=updated`));
    await expect(pageB.getByRole('heading', { level: 1 })).toHaveText('Cambio de B sobre A');

    const history = pageB.getByRole('region', { name: 'Historial de cambios de la promoción' });
    await expect(history.getByText('Edición')).toHaveCount(2);

    await contextA.close();
    await contextB.close();
  });
});
