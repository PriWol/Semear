import { expect, test, type Page } from '@playwright/test';
import { semearComExemplo } from './dados-exemplo';

// TEL-6: nome ou data vazios têm mensagem em português junto ao campo, com foco nele (sem balão nativo).

async function abrirCadastro(page: Page) {
  await semearComExemplo(page);
  await page.goto('./#/crianca/nova');
  await expect(page.getByRole('heading', { name: 'Adicionar criança' })).toBeVisible();
}

test('nome vazio: mensagem junto ao campo, foco nele e nada é salvo', async ({ page }) => {
  await abrirCadastro(page);
  await page.getByLabel('Data de nascimento').fill('2021-03-15');
  await page.getByRole('button', { name: 'Salvar' }).click();
  const erro = page.locator('#erro-nome');
  await expect(erro).toBeVisible();
  await expect(erro).toHaveText('Escreva o nome da criança.');
  const campo = page.getByLabel('Nome');
  await expect(campo).toBeFocused();
  await expect(campo).toHaveAttribute('aria-invalid', 'true');
  await expect(campo).toHaveAccessibleDescription(/Escreva o nome da criança/);
  await expect(page.getByRole('heading', { name: 'Adicionar criança' })).toBeVisible();
});

test('nome só com espaços dá a mesma mensagem', async ({ page }) => {
  await abrirCadastro(page);
  await page.getByLabel('Nome').fill('   ');
  await page.getByLabel('Data de nascimento').fill('2021-03-15');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.locator('#erro-nome')).toBeVisible();
  await expect(page.getByLabel('Nome')).toBeFocused();
});

test('data vazia: mensagem em português junto à data, com foco', async ({ page }) => {
  await abrirCadastro(page);
  await page.getByLabel('Nome').fill('Bia');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.locator('#erro-nascimento')).toBeVisible();
  await expect(page.locator('#erro-nascimento')).toContainText('data de nascimento');
  await expect(page.getByLabel('Data de nascimento')).toBeFocused();
});

test('nome e data vazios: o nome vem primeiro; digitar limpa o erro; corrigir salva', async ({
  page,
}) => {
  await abrirCadastro(page);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByLabel('Nome')).toBeFocused();
  await page.getByLabel('Nome').fill('Bia');
  await expect(page.locator('#erro-nome')).toBeHidden();
  await expect(page.getByLabel('Nome')).not.toHaveAttribute('aria-invalid', 'true');
  await page.getByLabel('Data de nascimento').fill('2021-03-15');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: 'Pronto, Bia está cadastrada' })).toBeVisible();
});

test('em 320 px a mensagem quebra linha sem rolar para o lado', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await abrirCadastro(page);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.locator('#erro-nome')).toBeVisible();
  const excesso = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(excesso).toBeLessThanOrEqual(0);
});
