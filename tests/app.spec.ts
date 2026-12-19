import { test, expect } from '@playwright/test';

test('la app carga y muestra el dashboard', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('gastos_bio_test_skip','1'));
  await page.goto('/');
  await expect(page.getByText('Control de Gastos')).toBeVisible();
  await expect(page.getByText('Saldo Libre Disponible')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Guardar gasto' })).toBeVisible();
});

test('navega por el dock a Resumen, Metas, Historial y Ajustes', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('gastos_bio_test_skip','1'));
  await page.goto('/');
  await page.getByRole('button', { name: 'Resumen' }).click();
  await expect(page.getByRole('heading', { name: 'Resumen' })).toBeVisible();
  await expect(page.getByText('Flujo de gastos', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Metas' }).click();
  await expect(page.getByText('Metas de ahorro')).toBeVisible();

  await page.getByRole('button', { name: 'Historial' }).click();
  await expect(page.getByRole('heading', { name: 'Historial' })).toBeVisible();

  await page.getByRole('button', { name: 'Ajustes' }).click();
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
});

test('registra un gasto rápido desde inicio y se refleja en historial', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('gastos_bio_test_skip','1'));
  await page.goto('/');
  await page.getByPlaceholder('Ej. 12.50').fill('12.50');
  await page.getByRole('button', { name: 'Antojos', exact: true }).click();
  await page.getByPlaceholder('Ej. gaseosa').fill('Gasto prueba');
  await page.getByRole('button', { name: 'Guardar gasto' }).click();

  await expect(page.getByText('Gasto registrado.')).toBeVisible();

  await page.getByRole('button', { name: 'Historial' }).click();
  await expect(page.getByText('Gasto prueba')).toBeVisible();
});

test('pega texto Yape/Plin con fecha + S/ y prellena monto correcto', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('gastos_bio_test_skip','1'));
  await page.goto('/');
  await page.getByRole('button', { name: 'Pegar Yape/Plin' }).click();
  await page.locator('textarea').fill('Yape\nPagaste S/ 25.50\n19/12/2026 10:45 pm\nBodega Maria');

  await expect(page.getByLabel('Monto detectado (S/)')).toHaveValue('25.5');
  await expect(page.getByLabel('Nota detectada')).toHaveValue('Bodega Maria');

  await page.getByRole('button', { name: 'Aplicar al formulario' }).click();
  await expect(page.getByPlaceholder('Ej. 12.50')).toHaveValue('25.5');
  await expect(page.getByPlaceholder('Ej. gaseosa')).toHaveValue('Bodega Maria');
});

test('eliminar un ingreso revierte el ahorro en la meta', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('gastos_bio_test_skip','1'));
  await page.goto('/');
  const ingresoMonto = page.getByPlaceholder('Ej. 150');
  await ingresoMonto.scrollIntoViewIfNeeded();
  await ingresoMonto.fill('100');
  await page.getByPlaceholder('Ej. Quincena Cinestar').fill('Ingreso prueba');
  await page.getByRole('button', { name: 'Guardar ingreso' }).click();
  await expect(page.getByText('Ingreso registrado.')).toBeVisible();

  await page.getByRole('button', { name: 'Metas' }).click();
  await expect(page.getByText('S/ 35.00').first()).toBeVisible();

  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Historial' }).click();
  await expect(page.getByText('Ingreso prueba')).toBeVisible();
  await page.getByRole('button', { name: 'Eliminar' }).first().click();

  await page.getByRole('button', { name: 'Metas' }).click();
  await expect(page.getByText('S/ 0.00').first()).toBeVisible();
});
