import { test, expect } from '@playwright/test';

test('la app carga y muestra el dashboard', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Control de Gastos')).toBeVisible();
  await expect(page.getByText('Saldo Libre Disponible')).toBeVisible();
  await expect(page.getByText('Flujo de gastos')).toBeVisible();
});

test('navega por el dock a Metas, Historial y Ajustes', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Metas' }).click();
  await expect(page.getByText('Metas de ahorro')).toBeVisible();

  await page.getByRole('button', { name: 'Historial' }).click();
  await expect(page.getByRole('heading', { name: 'Historial' })).toBeVisible();

  await page.getByRole('button', { name: 'Ajustes' }).click();
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
});

test('registra un ingreso y se refleja en historial', async ({ page }) => {
  await page.goto('/');
  await page.getByPlaceholder('Ej. 150').fill('100');
  await page.getByPlaceholder('Ej. Quincena Cinestar').fill('Pago prueba');
  await page.getByRole('button', { name: 'Guardar ingreso' }).click();

  await expect(page.getByText('Ingreso registrado.')).toBeVisible();

  await page.getByRole('button', { name: 'Historial' }).click();
  await expect(page.getByText('Pago prueba')).toBeVisible();
});
