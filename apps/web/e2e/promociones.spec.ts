import { expect, test, type Page } from '@playwright/test';

const hoy = new Date().toISOString().slice(0, 10);
const enDias = (dias: number) =>
  new Date(Date.now() + dias * 86_400_000).toISOString().slice(0, 10);

async function crearPromocion(page: Page, codigo: string, nombre: string): Promise<string> {
  await page.goto('/promociones/nueva');
  await page.getByLabel('Código').fill(codigo);
  await page.getByLabel('Nombre').fill(nombre);
  await page.getByLabel('Categoría').selectOption({ label: 'Electrónica' });
  await page.getByLabel('Porcentaje de descuento (%)').fill('15');
  await page.getByLabel('Tope de descuento ($)').fill('10000');
  await page.getByLabel('Desde').fill(hoy);
  await page.getByLabel('Hasta').fill(enDias(30));
  await page.getByRole('button', { name: 'Crear promoción' }).click();
  await expect(page).toHaveURL(/\/promociones\/\d+\?guardado=creada$/);
  return page.url().match(/\/promociones\/(\d+)/)![1]!;
}

test.describe('Promociones', () => {
  test('el listado filtra por tipo y vigencia con paginación en servidor', async ({ page }) => {
    await page.goto('/promociones');
    await expect(page.getByRole('heading', { level: 1, name: 'Promociones' })).toBeVisible();

    await page.getByLabel('Tipo').selectOption('DOS_POR_UNO');
    await page.getByLabel('Vigencia').selectOption('VIGENTE');
    await page.getByRole('button', { name: 'Aplicar filtros' }).click();

    await expect(page).toHaveURL(/tipo=DOS_POR_UNO/);
    const filas = page.getByRole('table').getByRole('row');
    await expect(filas.nth(1)).toContainText('Lleva 2 y paga 1');
    await expect(page.getByRole('table')).not.toContainText('Vencida');
  });

  test('el formulario valida y cambia los parámetros según el tipo', async ({ page }) => {
    await page.goto('/promociones/nueva');
    await page.getByRole('button', { name: 'Crear promoción' }).click();

    await expect(page.locator('#categoriaId-error')).toHaveText('Selecciona una categoría');
    await expect(page.getByText('Ingresa el porcentaje')).toBeVisible();
    await expect(page.getByLabel('Código')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByLabel('Código')).toBeFocused(); // foco en el primer error

    await page.getByLabel('Porcentaje de descuento (%)').fill('95');
    await page.getByLabel('Desde').fill(enDias(10));
    await page.getByLabel('Hasta').fill(enDias(1));
    await page.getByRole('button', { name: 'Crear promoción' }).click();
    await expect(page.getByText('El porcentaje máximo es 90')).toBeVisible();
    await expect(
      page.getByText('La fecha de fin no puede ser anterior a la de inicio'),
    ).toBeVisible();

    // DOS_POR_UNO pide producto, filtrado por la categoría elegida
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

  test('crear una promoción registra la creación en el historial', async ({ page }) => {
    const codigo = `E2E-${Date.now()}`;
    await crearPromocion(page, codigo, 'Promo creada por e2e');

    await expect(page.getByRole('status')).toContainText('se creó correctamente');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Promo creada por e2e');
    const historial = page.getByRole('region', { name: 'Historial de cambios de la promoción' });
    await expect(historial).toContainText('Creación');
    await expect(historial).toContainText('e2e@vooxell.test');
    await expect(historial).toContainText('15% de descuento');
  });

  test('detecta el conflicto cuando otra persona editó la promoción', async ({ browser }) => {
    const contextoA = await browser.newContext();
    const contextoB = await browser.newContext();
    const paginaA = await contextoA.newPage();
    const paginaB = await contextoB.newPage();

    const id = await crearPromocion(paginaA, `E2E-C-${Date.now()}`, 'Original');

    // Ambas personas abren el formulario con la misma versión
    await paginaA.goto(`/promociones/${id}/editar`);
    await paginaB.goto(`/promociones/${id}/editar`);

    // A guarda primero
    await paginaA.getByLabel('Nombre').fill('Cambio de A');
    await paginaA.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(paginaA).toHaveURL(new RegExp(`/promociones/${id}\\?guardado=editada`));

    // B guarda con la versión vieja: se muestra el conflicto, no se sobrescribe
    await paginaB.getByLabel('Nombre').fill('Cambio de B');
    await paginaB.getByRole('button', { name: 'Guardar cambios' }).click();
    const conflicto = paginaB.getByRole('alert').filter({ hasText: 'Otra persona modificó' });
    await expect(conflicto).toBeVisible();
    await expect(conflicto).toContainText('Cambio de A');
    await expect(conflicto).toContainText('Distinto');
    await expect(
      paginaB.getByRole('heading', { name: 'Otra persona modificó esta promoción' }),
    ).toBeFocused();

    // B decide cargar la versión guardada y vuelve a editar sobre ella
    await paginaB.getByRole('button', { name: /Descartar mis cambios/ }).click();
    await expect(paginaB.getByLabel('Nombre')).toHaveValue('Cambio de A');
    await paginaB.getByLabel('Nombre').fill('Cambio de B sobre A');
    await paginaB.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(paginaB).toHaveURL(new RegExp(`/promociones/${id}\\?guardado=editada`));
    await expect(paginaB.getByRole('heading', { level: 1 })).toHaveText('Cambio de B sobre A');

    const historial = paginaB.getByRole('region', { name: 'Historial de cambios de la promoción' });
    await expect(historial.getByText('Edición')).toHaveCount(2);

    await contextoA.close();
    await contextoB.close();
  });
});
