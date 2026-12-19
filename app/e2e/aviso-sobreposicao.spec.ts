import { expect, test, type Locator, type Page } from '@playwright/test';
import { semearComExemplo } from './dados-exemplo';

// #245: o aviso ("Dados salvos.", alerta) fica em fluxo, acima do conteúdo, e nunca cobre os botões do
// cartão "Hoje com X". O aviso é global: sobrevive à troca de tela, então salva-se na ficha e volta-se ao Início.

type Caixa = { x: number; y: number; width: number; height: number };

const cruza = (a: Caixa, b: Caixa) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function caixa(loc: Locator): Promise<Caixa> {
  const c = await loc.boundingBox();
  if (!c) throw new Error('elemento sem caixa na tela');
  return c;
}

/** Botões e links visíveis do cartão "Hoje com X" (Imprimir/Preparar, Registrar, Mudar a sessão). */
async function caixasDosBotoes(page: Page): Promise<Caixa[]> {
  const itens = page.locator('.crianca-cartao.hoje').locator('button, a');
  const caixas: Caixa[] = [];
  for (const item of await itens.all()) {
    const c = await item.boundingBox();
    if (c && c.width > 0 && c.height > 0) caixas.push(c);
  }
  return caixas;
}

async function salvarEVoltarAoInicio(page: Page, anosDeIdade: number) {
  await page.clock.install();
  await semearComExemplo(page);
  await page.goto('./#/crianca/exemplo-ana');
  await expect(page.getByLabel('Data de nascimento')).toBeVisible();
  await page
    .getByLabel('Data de nascimento')
    .fill(`${new Date().getFullYear() - anosDeIdade}-03-15`);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.locator('#aviso')).toBeVisible();
  await page.evaluate(() => (location.hash = '#/'));
  await expect(page.locator('.crianca-cartao.hoje')).toBeVisible();
}

async function semSobreposicao(page: Page) {
  const aviso = await caixa(page.locator('#aviso'));
  const botoes = await caixasDosBotoes(page);
  expect(botoes.length).toBeGreaterThan(0);
  for (const b of botoes) expect(cruza(aviso, b)).toBe(false);
}

async function semRolagemLateral(page: Page) {
  const r = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    janela: window.innerWidth,
  }));
  expect(r.scroll).toBeLessThanOrEqual(r.janela);
}

test.describe('celular 390 px', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
  });

  test('E1: aviso de sucesso não cobre nenhum botão do cartão de hoje', async ({ page }) => {
    await salvarEVoltarAoInicio(page, 5);
    await expect(page.locator('#aviso')).toContainText('Dados salvos.');
    const aviso = await caixa(page.locator('#aviso'));
    expect(aviso.x).toBeGreaterThanOrEqual(0);
    expect(aviso.x + aviso.width).toBeLessThanOrEqual(390);
    await semSobreposicao(page);
    await semRolagemLateral(page);
  });

  test('E2: sem sobreposição com a tela no início e no fim', async ({ page }) => {
    await salvarEVoltarAoInicio(page, 5);
    await page.evaluate(() => window.scrollTo(0, 0));
    await semSobreposicao(page);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await semSobreposicao(page);
  });

  test('E3: alerta não cobre botões e o Fechar continua funcionando', async ({ page }) => {
    await salvarEVoltarAoInicio(page, 12);
    const aviso = page.locator('#aviso');
    await expect(aviso).toContainText('Atenção');
    await page.clock.fastForward(60_000);
    await expect(aviso).toBeVisible();
    await semSobreposicao(page);
    await aviso.getByRole('button', { name: 'Fechar' }).click();
    await expect(aviso).toBeHidden();
  });

  test('E4: texto longo do alerta quebra linha sem rolagem lateral', async ({ page }) => {
    await salvarEVoltarAoInicio(page, 12);
    const aviso = await caixa(page.locator('#aviso'));
    const linha = await page.locator('#aviso-texto').evaluate((e) => {
      return parseFloat(getComputedStyle(e).lineHeight) || 20;
    });
    expect(aviso.height).toBeGreaterThan(linha);
    await semRolagemLateral(page);
  });

  test('E10: o toque no Registrar funciona de primeira, com o aviso aberto', async ({ page }) => {
    await salvarEVoltarAoInicio(page, 5);
    await expect(page.locator('#aviso')).toBeVisible();
    await page
      .locator('.crianca-cartao.hoje')
      .getByRole('link', { name: 'Registrar sessão de Ana' })
      .click();
    await expect(page).toHaveURL(/#\/sessao\/registrar/);
  });
});

test('E5: desktop 1280 px, aviso visível, dentro da largura e sem cobrir botões', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await salvarEVoltarAoInicio(page, 5);
  const aviso = page.locator('#aviso');
  await expect(aviso).toBeVisible();
  const c = await caixa(aviso);
  expect(c.width).toBeLessThanOrEqual(1600);
  expect(c.x + c.width).toBeLessThanOrEqual(1280);
  await semSobreposicao(page);
});

for (const largura of [320, 360, 1024]) {
  test(`E6: sem rolagem lateral com o aviso aberto em ${largura} px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await salvarEVoltarAoInicio(page, 12);
    await semRolagemLateral(page);
  });
}

test.describe('tema escuro', () => {
  test.use({ colorScheme: 'dark' });

  test('E9: o aviso usa o fundo escuro do tema, não o bege claro', async ({ page }) => {
    await salvarEVoltarAoInicio(page, 5);
    const cores = await page.locator('#aviso').evaluate((e) => {
      const s = getComputedStyle(e);
      return { fundo: s.backgroundColor, texto: s.color };
    });
    const brilho = (c: string) => {
      const [r = 0, g = 0, b = 0] = (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number);
      return (r + g + b) / 3;
    };
    expect(brilho(cores.fundo)).toBeLessThan(90);
    expect(brilho(cores.texto)).toBeGreaterThan(190);
  });
});
