import { expect, test, type Page } from '@playwright/test';
import { semearComExemplo } from './dados-exemplo';
import { medirAlvos, PISO } from './sonda-alvos';

// #243: todo alvo de toque de Atividades, Ficha da atividade, Plano da semana e Ajustes tem ao menos 44 px
// em 320, 390 e 1280 px. Complementa `layout-estreito.spec.ts` (que só olha 320 px e alguns elementos).

const LARGURAS = [
  { largura: 320, altura: 700 },
  { largura: 390, altura: 844 },
  { largura: 1280, altura: 800 },
];

async function abrirTela(page: Page, tela: string): Promise<void> {
  if (tela === 'atividades') {
    await page.goto('./#/atividades');
    await expect(page.locator('.lista-atividades h2 a').first()).toBeVisible();
  } else if (tela === 'ficha') {
    await page.goto('./#/atividades');
    const primeiro = page.locator('.lista-atividades h2 a').first();
    await expect(primeiro).toBeVisible();
    await primeiro.click();
    await expect(page.locator('#crianca-imprimir')).toBeVisible();
  } else if (tela === 'semana') {
    await page.goto('./#/semana/exemplo-ana');
    await expect(page.locator('h1').first()).toBeVisible();
    if ((await page.locator('#modo-semana').count()) === 0) {
      await page
        .getByRole('button', { name: /planejar/i })
        .first()
        .click();
    }
    await expect(page.locator('#modo-semana')).toBeVisible();
  } else {
    await page.goto('./#/config');
    await expect(page.locator('h1').first()).toBeVisible();
  }
}

for (const tela of ['atividades', 'ficha', 'semana', 'ajustes']) {
  for (const { largura, altura } of LARGURAS) {
    test(`alvos de toque >= ${PISO} px: ${tela} em ${largura} px`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: altura });
      await semearComExemplo(page);
      await abrirTela(page, tela);
      expect(await medirAlvos(page), `alvos < ${PISO} px em ${tela} ${largura}px`).toEqual([]);
    });
  }
}

test.describe('a própria sonda', () => {
  async function injetar(page: Page, html: string): Promise<void> {
    await page.goto('./#/atividades');
    await expect(page.locator('h1').first()).toBeVisible();
    await page.evaluate((h) => document.body.insertAdjacentHTML('beforeend', h), html);
  }

  test('aponta um alvo de 40 px', async ({ page }) => {
    await injetar(page, '<button id="teste-40" style="height:40px;display:block">Pequeno</button>');
    const achados = await medirAlvos(page);
    expect(achados.map((a) => a.seletor)).toContain('button#teste-40');
    expect(achados.find((a) => a.seletor === 'button#teste-40')?.altura).toBe(40);
  });

  test('aceita um alvo de 44 px', async ({ page }) => {
    await injetar(page, '<button id="teste-44" style="height:44px;display:block">Justo</button>');
    expect((await medirAlvos(page)).map((a) => a.seletor)).not.toContain('button#teste-44');
  });

  test('não reprova link no meio de texto corrido', async ({ page }) => {
    await injetar(
      page,
      '<p id="texto">Veja <a id="teste-inline" href="#/guia">o guia</a> para saber mais.</p>',
    );
    expect((await medirAlvos(page)).map((a) => a.seletor)).not.toContain('a#teste-inline');
  });
});
