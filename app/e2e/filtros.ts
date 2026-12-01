import { expect, type Page } from '@playwright/test';

/** Abre o painel "Filtros" de Atividades se ele estiver recolhido (TEL-4: abre sempre fechado). */
export async function abrirFiltros(page: Page): Promise<void> {
  const painel = page.locator('#filtros-recolhidos');
  if ((await painel.getAttribute('open')) === null) {
    await painel.locator('summary').click();
  }
  await expect(page.getByLabel('Área')).toBeVisible();
}
