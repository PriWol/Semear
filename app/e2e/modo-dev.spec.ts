import { expect, test } from '@playwright/test';

// TEL-9 / D22: "Detalhes técnicos" e "Cobertura do conteúdo" só aparecem com ?dev.

test('sem ?dev os Ajustes não mostram as telas de curadoria', async ({ page }) => {
  await page.goto('./#/config');
  await expect(page.locator('#sobre')).toBeVisible();
  await expect(page.getByText('Detalhes técnicos')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Cobertura do conteúdo' })).toHaveCount(0);
});

test('com ?dev aparecem, a cobertura abre e o modo vale ao navegar na aba', async ({ page }) => {
  await page.goto('./?dev#/config');
  await expect(page.getByText('Detalhes técnicos')).toBeVisible();
  await page.getByRole('link', { name: 'Cobertura do conteúdo' }).click();
  await expect(page.getByRole('heading', { name: /Cobertura do conteúdo/ })).toBeVisible();
  await page.goto('./#/');
  await page.goto('./#/config');
  await expect(page.getByText('Detalhes técnicos')).toBeVisible();
});

test('a rota /conteudo abre por endereço direto', async ({ page }) => {
  await page.goto('./#/conteudo');
  await expect(page.getByRole('heading', { name: /Cobertura do conteúdo/ })).toBeVisible();
});

test('uma sessão nova sem ?dev não tem o modo', async ({ browser }) => {
  const contexto = await browser.newContext();
  const page = await contexto.newPage();
  await page.goto('./#/config');
  await expect(page.getByText('Detalhes técnicos')).toHaveCount(0);
  await contexto.close();
});
