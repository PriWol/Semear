import { expect, test } from '@playwright/test';

// ADR 0040 (#181): o app não oferece família de exemplo. Guarda contra a volta do botão e da faixa.
test('as boas-vindas só oferecem "Cadastrar a família", e o app não tem "Apagar exemplo"', async ({
  page,
}) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Bem-vindo ao Semear' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Cadastrar a família' })).toBeVisible();
  await expect(page.getByRole('button', { name: /exemplo/i })).toHaveCount(0);
  await expect(page.locator('#faixa-exemplo')).toHaveCount(0);
  await expect(page.getByText('família de exemplo')).toHaveCount(0);

  await page.goto('./#/config');
  await expect(page.getByRole('heading', { name: 'Ajustes', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: /Apagar o exemplo/i })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Apagar todos os dados/ })).toBeVisible();
});
