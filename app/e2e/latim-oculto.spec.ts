import { expect, test } from '@playwright/test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abrirAjustes, confirmarTrazerCopia } from './ajustes-ajuda';
import { copiaDeExemplo, semearComExemplo } from './dados-exemplo';

// TEL-10 / D17: Latim não é oferecido no cadastro nem aparece na jornada; o que já está guardado não se perde.

test('cadastro da família e da criança não oferecem Latim', async ({ page }) => {
  await semearComExemplo(page);
  await page.goto('./#/familia');
  const idiomasFamilia = page.locator('fieldset', { hasText: 'Línguas estrangeiras' });
  await expect(idiomasFamilia.getByLabel('Inglês')).toBeVisible();
  await expect(idiomasFamilia.getByLabel('Francês')).toBeVisible();
  await expect(idiomasFamilia).not.toContainText('Latim');
  await page.goto('./#/crianca/exemplo-theo');
  await expect(page.getByRole('heading', { name: /Editar Theo/ })).toBeVisible();
  await expect(page.locator('main')).not.toContainText('Latim');
});

test('criança que já tinha Latim: não aparece, e salvar sem mexer mantém o Latim no backup', async ({
  page,
}) => {
  const quando = new Date();
  const copia = await copiaDeExemplo(quando);
  const theo = copia.criancas.find((c) => c.id === 'exemplo-theo')!;
  theo.trilhas = ['en', 'la'];
  copia.familia = { ...copia.familia!, idiomasEducador: ['en', 'fr', 'la'] };
  const pasta = await mkdtemp(join(tmpdir(), 'semear-latim-'));
  try {
    const arquivo = join(pasta, 'copia.json');
    await writeFile(arquivo, JSON.stringify(copia), 'utf-8');
    await page.goto('./');
    await abrirAjustes(page);
    await page.locator('#importar').setInputFiles(arquivo);
    await confirmarTrazerCopia(page);
    await expect(page.getByRole('heading', { name: 'Olá, Marina!' })).toBeVisible();

    await page.goto('./#/jornada/exemplo-theo');
    await expect(page.getByRole('heading', { name: /Jornada de Theo/ })).toBeVisible();
    await expect(page.locator('main')).not.toContainText('Latim');

    await page.goto('./#/crianca/exemplo-theo');
    await expect(page.locator('main')).not.toContainText('Latim');
    await page.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByRole('heading', { name: 'Olá, Marina!' })).toBeVisible();

    await abrirAjustes(page);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Guardar uma cópia dos meus dados' }).click(),
    ]);
    const salvo = JSON.parse(await readFile((await download.path())!, 'utf-8')) as {
      criancas: { id: string; trilhas: string[] }[];
    };
    expect(salvo.criancas.find((c) => c.id === 'exemplo-theo')?.trilhas).toContain('la');
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
});
