import { expect, test } from '@playwright/test';
import { semearComExemplo } from './dados-exemplo';

// TEL-5 e TEL-12 (#143). `html { font-size: 200% }` equivale ao zoom de TEXTO do navegador (o CSS usa rem); não é
// zoom de página, que reduz a largura útil. O critério da estória é o zoom de texto.
type Pagina = import('@playwright/test').Page;

async function irPara(page: Pagina, rota: string, titulo: string | RegExp) {
  await page.goto(`./#${rota}`);
  const escapada = rota.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  await expect(page).toHaveURL(rota === '/' ? /\/(#\/?)?$/ : new RegExp(`#${escapada}$`));
  await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();
}

const excessoLateral = (page: Pagina) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// Elementos interativos de `main` que passam da borda direita da janela ficam cortados.
const cortados = (page: Pagina) =>
  page.evaluate(() =>
    [...document.querySelectorAll('main button, main a, main input, main select, main textarea')]
      .filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5)
      .map((e) => e.textContent?.trim().slice(0, 30) ?? e.tagName),
  );

for (const largura of [320, 390]) {
  test(`texto a 200% em ${largura}px: Início e Preparar sessão sem rolagem lateral`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await semearComExemplo(page);
    await page.addStyleTag({ content: 'html { font-size: 200%; }' });
    const telas: [string, string | RegExp][] = [
      ['/', /^Olá/],
      ['/sessao/nova', /Preparar|Sessão/],
    ];
    for (const [rota, titulo] of telas) {
      await irPara(page, rota, titulo);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await expect
        .poll(() => excessoLateral(page), { message: `${rota} a ${largura}px` })
        .toBeLessThanOrEqual(0);
      await expect.poll(() => cortados(page), { message: `${rota} cortados` }).toEqual([]);
    }
  });
}

test('Preparar sessão a 200% com criança escolhida segue sem rolagem lateral', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await semearComExemplo(page);
  await page.addStyleTag({ content: 'html { font-size: 200%; }' });
  await irPara(page, '/sessao/nova', /Preparar|Sessão/);
  const radios = page.locator('main input[type="radio"]');
  if ((await radios.count()) > 0) await radios.first().check();
  await expect.poll(() => excessoLateral(page)).toBeLessThanOrEqual(0);
  await expect.poll(() => cortados(page)).toEqual([]);
});

test.describe('aviso de nova versão', () => {
  test('fica oculto sem versão nova', async ({ page }) => {
    await page.goto('./');
    const faixa = page.locator('#faixa-atualizar');
    await expect(faixa).toBeHidden();
    await expect(faixa).toHaveAttribute('role', 'status');
  });

  // Limitação: não simulamos o service worker real (frágil no e2e). Revelamos a faixa pelo DOM, como o
  // `onNeedRefresh` faz, e provamos o que é nosso: texto, botão e que nada recarrega sozinho.
  test('mostra o texto explicativo e não recarrega sozinho', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('./');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.evaluate(() => {
      (window as unknown as { marca: string }).marca = 'viva';
      document.getElementById('faixa-atualizar')?.removeAttribute('hidden');
    });
    const faixa = page.locator('#faixa-atualizar');
    await expect(faixa).toBeVisible();
    await expect(faixa).toContainText('Há uma versão nova do Semear.');
    await expect(faixa).toContainText('Atualize quando terminar o que está fazendo');
    const botao = faixa.getByRole('button', { name: 'Atualizar agora' });
    await expect(botao).toBeVisible();
    await expect
      .poll(async () => (await botao.boundingBox())?.height ?? 0)
      .toBeGreaterThanOrEqual(44);
    const url = page.url();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(page.url()).toBe(url);
    expect(await page.evaluate(() => (window as unknown as { marca: string }).marca)).toBe('viva');
    await expect.poll(() => excessoLateral(page)).toBeLessThanOrEqual(0);
  });

  test('a 200% a faixa quebra linha sem rolagem lateral', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('./');
    await page.addStyleTag({ content: 'html { font-size: 200%; }' });
    await page.evaluate(() =>
      document.getElementById('faixa-atualizar')?.removeAttribute('hidden'),
    );
    await expect(page.locator('#faixa-atualizar')).toBeVisible();
    await expect.poll(() => excessoLateral(page)).toBeLessThanOrEqual(0);
  });
});
