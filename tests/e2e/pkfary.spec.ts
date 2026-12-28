import { expect, test } from '@playwright/test';

test.describe('PKFary — Flujo E2E principal (v0.68)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
  });

  test('elige inicial de Kanto, navega por las 5 pestañas, inicia expedición y exporta/importa v2', async ({
    page,
  }) => {
    // 1. Selector obligatorio de inicial de Kanto en partida nueva
    const starterDialog = page.getByRole('dialog', { name: /Elige tu Pokémon inicial|Nueva partida/i });
    await expect(starterDialog).toBeVisible();
    await starterDialog.getByRole('button', { name: /Bulbasaur/i }).first().click();
    await starterDialog.getByRole('button', { name: /Empezar aventura|Confirmar/i }).click();
    await expect(starterDialog).toBeHidden();

    // 2. Carga inicial en el hábitat Planta
    await expect(page.getByText(/Planta|Pradera/i).first()).toBeVisible();

    // 3. Acceso rápido a Todas las Zonas de Cría desde el header (toggle) y navegación por teclado (]) hacia Explorar
    const breedingHeaderBtn = page.getByRole('button', { name: /Todas las Zonas de Cría/i });
    await breedingHeaderBtn.click();
    await expect(page.getByText(/Zonas de Cría/i).first()).toBeVisible();
    await breedingHeaderBtn.click();
    await expect(page.getByText(/Planta|Pradera/i).first()).toBeVisible();

    await page.keyboard.press(']');
    await expect(page.getByText('Bosque Verde')).toBeVisible();

    // 4. Abrir detalle de Bosque Verde, iniciar expedición y lanzar Safari Ball
    await page.getByText('Bosque Verde').first().click();
    await page.getByRole('button', { name: /Pase gratis|Explorar|Iniciar/i }).first().click();
    await expect(page.getByRole('button', { name: /Safari Ball|Lanzar/i }).first()).toBeVisible();
    await page.getByRole('button', { name: /Safari Ball|Lanzar/i }).first().click();

    // 5. Abrir PC y subpestaña SafariDex
    await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('button', { name: /PC/i }).click();
    await expect(page.getByText(/Bulbasaur|Ditto/i).first()).toBeVisible();
    await page.getByRole('button', { name: /SafariDex/i }).click();
    await expect(page.getByText(/Kanto/i).first()).toBeVisible();

    // 6. Abrir Tienda
    await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('button', { name: /Tienda/i }).click();
    await expect(page.getByText(/Evolutivos|Especiales/i).first()).toBeVisible();

    // 7. Abrir Ajustes -> pestaña Cuenta y datos -> Exportar/Importar JSON v2
    await page.getByRole('button', { name: /Ajustes/i }).click();
    const settingsDialog = page.getByRole('dialog', { name: 'Ajustes y guardado' });
    await expect(settingsDialog).toBeVisible();
    await settingsDialog.getByRole('button', { name: /Cuenta y datos/i }).click();

    await settingsDialog.getByRole('button', { name: 'Exportar a texto' }).click();
    const textarea = settingsDialog.locator('textarea');
    await expect(textarea).toHaveValue(/"saveVersion": 2/);

    await settingsDialog.getByRole('button', { name: 'Importar JSON pegado' }).click();
    await expect(page.getByText('Partida importada correctamente.')).toBeVisible();

    // 8. Cerrar modal con tecla Escape (acción CANCEL)
    await page.keyboard.press('Escape');
    await expect(settingsDialog).toBeHidden();
  });
});
