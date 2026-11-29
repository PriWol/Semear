import { expect, test, type Page } from '@playwright/test';
import { semearComExemplo } from './dados-exemplo';

// TEL-7: o estado vazio diz o que fazer ("Cadastrar a família" / "Cadastrar a criança"), nunca "Começar".

async function cadastrarSoFamilia(page: Page) {
  await page.goto('./');
  await page.getByRole('link', { name: 'Cadastrar a família' }).click();
  await page.getByLabel('Seu nome (educador)').fill('Maria');
  await page.getByRole('radio', { name: /Montessori/ }).check();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: 'Adicionar criança' })).toBeVisible();
}

test('sem família: Início e Atividades levam a "Cadastrar a família"', async ({ page }) => {
  await page.goto('./');
  const inicio = page.getByRole('link', { name: 'Cadastrar a família' });
  await expect(inicio).toHaveAttribute('href', '#/familia');
  await page.goto('./#/atividades');
  await expect(page.getByRole('link', { name: 'Cadastrar a família' })).toHaveAttribute(
    'href',
    '#/familia',
  );
  await expect(page.getByRole('link', { name: 'Começar' })).toHaveCount(0);
});

test('com família e sem criança: "Cadastrar a criança" em Início e Atividades', async ({
  page,
}) => {
  await cadastrarSoFamilia(page);
  for (const rota of ['./#/', './#/atividades']) {
    await page.goto(rota);
    const link = page.getByRole('link', { name: 'Cadastrar a criança' }).first();
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', '#/crianca/nova');
    await expect(page.getByRole('link', { name: 'Começar' })).toHaveCount(0);
  }
});

test('com família e criança: nenhum dos dois rótulos aparece', async ({ page }) => {
  await semearComExemplo(page);
  await page.goto('./#/atividades');
  await expect(page.getByRole('heading', { name: 'Atividades', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: /Cadastrar a (família|criança)/ })).toHaveCount(0);
});

test('em 320 px o botão cabe e tem 44 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('./');
  const caixa = await page.getByRole('link', { name: 'Cadastrar a família' }).boundingBox();
  expect(caixa?.height ?? 0).toBeGreaterThanOrEqual(44);
  const excesso = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(excesso).toBeLessThanOrEqual(0);
});
