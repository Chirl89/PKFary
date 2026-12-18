import { expect, test } from '@playwright/test';

test.describe('PKFary — Flujo E2E principal', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
  });

  test('carga inicial en Claro de los Insectos, navega por pestañas y ejecuta acciones clave', async ({
    page,
  }) => {
    // 1. Carga inicial en Claro de los Insectos
    await expect(page.getByText('Claro de los Insectos').first()).toBeVisible();

    // 2. Navegación por teclado ([ / ]) entre pestañas principales
    await page.keyboard.press(']');
    await expect(page.getByText('Sendero del Claro')).toBeVisible();

    // 3. Iniciar expedición usando pase gratuito y lanzar Safari Ball
    await page.getByRole('button', { name: /Usar pase gratuito|Iniciar expedición/i }).first().click();
    await expect(page.getByRole('button', { name: /Lanzar/i }).first()).toBeVisible();
    await page.getByRole('button', { name: /Lanzar/i }).first().click();

    // 4. Ir al Huerto y plantar un cultivo
    await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('button', { name: /Huerto/i }).click();
    await expect(page.getByRole('button', { name: /Plantar/i }).first()).toBeVisible();
    await page.getByRole('button', { name: /Plantar/i }).first().click();

    // 5. Abrir Huevos / Incubadoras y verificar Tienda de Huevos estilo PokéFarm Q
    await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('button', { name: /Incubadoras|Huevos/i }).click();
    await expect(page.getByText('Tienda de Huevos')).toBeVisible();
    await expect(page.getByText(/Huevo Misterioso|Huevo de/i).first()).toBeVisible();

    // 6. Abrir PC Hub y abrir SafariDex
    await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('button', { name: /PC Hub/i }).click();
    await expect(page.getByText(/Butterfree|Caterpie/i).first()).toBeVisible();

    await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('button', { name: /SafariDex/i }).click();
    await expect(page.getByText(/SafariDex/i).first()).toBeVisible();

    // 6. Abrir Ajustes, verificar sección Cloud y Exportar/Importar JSON
    await page.getByRole('button', { name: /Ajustes/i }).click();
    await expect(page.getByRole('dialog', { name: 'Ajustes y guardado' })).toBeVisible();
    await expect(page.getByText(/Sincronización en la Nube \(Firebase\)/i)).toBeVisible();

    await page.getByRole('button', { name: 'Exportar a texto' }).click();
    const textarea = page.locator('textarea');
    await expect(textarea).toHaveValue(/"saveVersion": 1/);

    await page.getByRole('button', { name: 'Importar JSON pegado' }).click();
    await expect(page.getByText('Partida importada correctamente.')).toBeVisible();

    // 7. Cerrar modal con tecla Escape (acción CANCEL)
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Ajustes y guardado' })).toBeHidden();
  });
});
