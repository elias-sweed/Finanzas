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
  await page.getByRole('button', { name: 'Antojos' }).click();
  await page.getByPlaceholder('Ej. gaseosa').fill('Gasto prueba');
  await page.getByRole('button', { name: 'Guardar gasto' }).click();

  await expect(page.getByText('Gasto registrado.')).toBeVisible();

  await page.getByRole('button', { name: 'Historial' }).click();
  await expect(page.getByText('Gasto prueba')).toBeVisible();
});
