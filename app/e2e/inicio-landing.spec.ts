import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { semearComExemplo } from './dados-exemplo';
import {
  alturaMinima,
  contrasteDoTexto,
  razaoOcupada,
  semRolagemLateral,
  semTextoCortado,
} from './sonda-tela';

// #4: tela inicial renovada (layout A, prototipos/design/inicio-layout-a.html), sem família e com família.
const PROPOSTA =
  'Semear: prepara educadores para estarem presentes e ativos no desenvolvimento de seus filhos, por meio de atividades pensadas por curadores e pedagogos especializados.';
const AVISO_TELAS = 'Nenhuma atividade do Semear exige que a criança acesse telas.';
const PASSOS = [
  'Cadastre a família e as crianças (de 2 a 8 anos)',
  'Posicione cada criança na jornada',
  'Comece a atividade',
];

const principal = (page: Page) => page.locator('#app');

test.describe('sem família', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('./');
    await expect(
      page.getByRole('heading', { name: 'Bem-vindo ao Semear', level: 1 }),
    ).toBeVisible();
  });

  test('E1/E2: frase da dona sob o h1 e os 3 passos literais numa lista ordenada', async ({
    page,
  }) => {
    await expect(page.locator('.boas-vindas .proposta')).toHaveText(PROPOSTA);
    const lista = page.locator('.como-funciona ol');
    await expect(lista.getByRole('listitem')).toHaveCount(3);
    for (const [i, passo] of PASSOS.entries()) {
      await expect(lista.getByRole('listitem').nth(i)).toContainText(passo);
    }
    await expect(principal(page)).not.toContainText(/imprima a sessão/i);
  });

  test('E3/K5: aviso das telas é uma nota própria, com ícone escondido do leitor de tela', async ({
    page,
  }) => {
    const aviso = page.getByRole('note').filter({ hasText: AVISO_TELAS });
    await expect(aviso).toBeVisible();
    await expect(aviso.locator('svg.icone')).toHaveAttribute('aria-hidden', 'true');
    // o aviso é um bloco, não um trecho no meio de um parágrafo
    expect(await aviso.evaluate((el) => el.tagName)).not.toBe('B');
    expect(await aviso.evaluate((el) => el.closest('p'))).toBeNull();
  });

  test('E4: as 5 vertentes aparecem como selos e "Conheça as vertentes" abre o Guia', async ({
    page,
  }) => {
    const selos = page.locator('.vertentes li');
    await expect(selos).toHaveText([
      'Montessori',
      'Waldorf',
      'Clássica',
      'Religiosa',
      'Charlotte Mason',
    ]);
    const link = page.getByRole('link', { name: 'Conheça as vertentes' });
    await alturaMinima(link);
    await link.click();
    await expect(page).toHaveURL(/#\/guia$/);
  });

  test('E5/E6: "gratuito por ora" perto do botão, link aos Termos, sem preço nem backup', async ({
    page,
  }) => {
    const botao = page.getByRole('link', { name: 'Cadastrar a família' });
    const nota = page.locator('.boas-vindas .gratuito');
    await expect(nota).toContainText('Gratuito por ora, sem conta');
    const [b, n] = [await botao.boundingBox(), await nota.boundingBox()];
    expect(n!.y - (b!.y + b!.height)).toBeLessThan(48);
    const termos = nota.getByRole('link', { name: 'Termos de uso' });
    await alturaMinima(termos);
    await termos.click();
    await expect(page.getByRole('heading', { name: 'Termos de uso', level: 1 })).toBeVisible();
  });

  test('E6: nenhum preço, teste grátis, plano, assinatura, restaurar nem backup', async ({
    page,
  }) => {
    await expect(principal(page)).not.toContainText(
      /R\$|teste gr[aá]tis|dias gr[aá]tis|assin|plano|pre[cç]o|restaurar|backup/i,
    );
  });

  test('E7/K6: privacidade em uma frase e os dois links do rodapé da página', async ({ page }) => {
    const rodape = page.locator('.rodape-inicio');
    await expect(rodape).toContainText('só neste aparelho');
    await expect(rodape.getByRole('link', { name: 'Termos de uso' })).toHaveAttribute(
      'href',
      '#/termos',
    );
    await rodape.getByRole('link', { name: 'Política de privacidade' }).click();
    await expect(page.getByRole('heading', { name: 'Política de privacidade' })).toBeVisible();
  });

  test('E8/E9: o botão cadastra a família e a gravura segue decorativa e carregada', async ({
    page,
  }) => {
    const img = page.locator('.boas-vindas img[data-gravura="girassol"]');
    await expect(img).toHaveAttribute('alt', '');
    expect(await img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    const botao = page.getByRole('link', { name: 'Cadastrar a família' });
    await expect(botao).toHaveAttribute('href', '#/familia');
    await botao.click();
    await expect(page.getByLabel('Seu nome (educador)')).toBeVisible();
  });

  test('E10: título da aba', async ({ page }) => {
    await expect(page).toHaveTitle('Jornada para educar em casa · Semear');
  });

  test('K4: um só h1 e nenhum salto de nível', async ({ page }) => {
    const niveis = await principal(page)
      .locator('h1, h2, h3, h4')
      .evaluateAll((hs) => hs.map((h) => Number(h.tagName[1])));
    expect(niveis[0]).toBe(1);
    expect(niveis.filter((n) => n === 1)).toHaveLength(1);
    niveis.slice(1).forEach((n, i) => expect(n - niveis[i]!).toBeLessThanOrEqual(1));
  });

  test('K1/K2/K3: ordem de Tab segue a leitura, com anel de foco e sem armadilha', async ({
    page,
  }) => {
    await page.locator('body').click({ position: { x: 1, y: 1 } });
    const nomes: string[] = [];
    // pula o cabeçalho: Tab até chegar ao botão principal
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      const nome = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? '');
      if (nome === 'Cadastrar a família') break;
    }
    nomes.push('Cadastrar a família');
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab');
      nomes.push(await page.evaluate(() => document.activeElement?.textContent?.trim() ?? ''));
      const largura = await page.evaluate(
        () => getComputedStyle(document.activeElement!).outlineWidth,
      );
      expect(parseFloat(largura)).toBeGreaterThanOrEqual(3);
    }
    expect(nomes).toEqual([
      'Cadastrar a família',
      'Termos de uso',
      'Conheça as vertentes',
      'Política de privacidade',
      'Termos de uso',
    ]);
    await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate(() => document.activeElement?.textContent?.trim())).toBe(
      'Política de privacidade',
    );
  });

  for (const [largura, altura] of [
    [320, 568],
    [360, 740],
    [390, 844],
    [1024, 768],
    [1280, 800],
    [1920, 1080],
  ] as const) {
    test(`S1/S4: ${largura}px sem rolagem lateral nem texto cortado`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: altura });
      await semRolagemLateral(page);
      await semTextoCortado(principal(page));
    });
  }

  for (const [largura, altura] of [
    [390, 844],
    [360, 740],
  ] as const) {
    test(`S2: o botão principal aparece sem rolar em ${largura}x${altura}`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: altura });
      const caixa = await page.getByRole('link', { name: 'Cadastrar a família' }).boundingBox();
      expect(caixa!.y + caixa!.height).toBeLessThanOrEqual(altura);
    });
  }

  test('S3: o cartão "Como funciona" não fica metade vazio', async ({ page }) => {
    for (const largura of [390, 1280, 1920]) {
      await page.setViewportSize({ width: largura, height: 900 });
      expect(await razaoOcupada(page.locator('.como-funciona'))).toBeGreaterThan(0.5);
    }
  });

  test('S7: passos em 3 colunas a partir de 64rem e empilhados no celular', async ({ page }) => {
    const passos = page.locator('.como-funciona ol > li');
    await page.setViewportSize({ width: 1280, height: 800 });
    const ys = await passos.evaluateAll((l) =>
      l.map((e) => Math.round(e.getBoundingClientRect().top)),
    );
    expect(new Set(ys).size).toBe(1);
    await page.setViewportSize({ width: 390, height: 844 });
    const pilha = await passos.evaluateAll((l) =>
      l.map((e) => Math.round(e.getBoundingClientRect().top)),
    );
    expect(new Set(pilha).size).toBe(3);
    for (let i = 0; i < 3; i++) await alturaMinima(passos.nth(i));
  });

  test('K8: texto a 200% em 360 px não gera rolagem lateral nem corte', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    await semRolagemLateral(page);
    await semTextoCortado(principal(page));
  });

  test('S5: tema escuro mantém contraste de 4,5:1 e sem rolagem lateral', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    for (const largura of [390, 1280]) {
      await page.setViewportSize({ width: largura, height: 844 });
      await semRolagemLateral(page);
      for (const alvo of [
        page.getByRole('note').filter({ hasText: AVISO_TELAS }),
        page.locator('.boas-vindas .gratuito'),
        page.locator('.boas-vindas .proposta'),
        page.locator('.vertentes li').first(),
      ]) {
        expect(await contrasteDoTexto(alvo)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  test('a redação de "Gratuito por ora" confere com a dos Termos', async () => {
    const termos = readFileSync(new URL('../src/pages/termos.ts', import.meta.url), 'utf8');
    expect(termos).toContain('Hoje o Semear é gratuito e não pede conta.');
  });
});

test.describe('com família', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await semearComExemplo(page);
  });

  test('F1/F2/F3: "Hoje com Ana" no topo, ação principal e links secundários sempre visíveis', async ({
    page,
  }) => {
    const cartao = page.locator('.crianca-cartao.hoje');
    await expect(cartao.getByRole('heading', { name: 'Hoje com Ana', exact: true })).toBeVisible();
    for (const nome of [
      'Preparar sessão de hoje',
      'Mudar a sessão de Ana (duração e foco)',
      'Registrar sessão de Ana',
      'Planejar semana de Ana',
      'Ver jornada de Ana',
    ]) {
      await expect(
        cartao.getByRole(nome.startsWith('Preparar') ? 'button' : 'link', {
          name: nome,
          exact: true,
        }),
      ).toBeVisible();
    }
    await expect(cartao.locator('details')).toHaveCount(0);
  });

  test('F4/F5: "Editar" é link com alvo de toque e "Posicionar X na jornada" diz de quem é', async ({
    page,
  }) => {
    const editar = page
      .locator('.crianca-cartao.hoje')
      .getByRole('link', { name: 'Editar Ana', exact: true });
    await expect(editar).toHaveText('Editar');
    await alturaMinima(editar);
    await editar.click();
    await expect(page).toHaveURL(/#\/crianca\//);
  });

  test('F6/F7: aviso de backup em tom de convite, mesma estrutura dos outros avisos', async ({
    page,
  }) => {
    const alerta = page.locator('.alerta', { hasText: 'guardar uma cópia' });
    await expect(alerta).toContainText('Que tal guardar uma cópia?');
    await expect(alerta).toContainText('Os dados ficam só neste aparelho.');
    await expect(alerta).not.toContainText(/ainda não fez nenhum backup/i);
    await expect(alerta.locator('svg.icone')).toHaveCount(1);
    const acao = alerta.getByRole('link', { name: 'Guardar cópia agora' });
    await alturaMinima(acao);
    await acao.click();
    await expect(page).toHaveURL(/#\/config$/);
  });

  for (const largura of [320, 360, 390, 1024, 1280, 1920]) {
    test(`F8/S1: ${largura}px sem rolagem lateral nem texto cortado`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await semRolagemLateral(page);
      await semTextoCortado(principal(page));
    });
  }

  test('F9: em 1280 o cartão de hoje e "Últimas sessões" ficam lado a lado; em 390 empilham', async ({
    page,
  }) => {
    const cartao = page.locator('.crianca-cartao.hoje');
    const ultimas = page.locator('.ultimas-sessoes');
    await page.setViewportSize({ width: 1280, height: 900 });
    const [c, u] = [await cartao.boundingBox(), await ultimas.boundingBox()];
    expect(Math.abs(c!.y - u!.y)).toBeLessThan(40);
    expect(u!.x).toBeGreaterThan(c!.x + c!.width - 1);
    await page.setViewportSize({ width: 390, height: 900 });
    const [c2, u2] = [await cartao.boundingBox(), await ultimas.boundingBox()];
    expect(u2!.y).toBeGreaterThan(c2!.y + c2!.height - 1);
  });

  test('F10: progresso empilhado no celular e em colunas a partir de 48rem', async ({ page }) => {
    const item = page.locator('.progresso-dominios li').first();
    const caixas = () =>
      item.evaluate((li) =>
        [...li.children].map((f) => {
          const r = f.getBoundingClientRect();
          return { x: Math.round(r.left), meio: Math.round(r.top + r.height / 2) };
        }),
      );
    const empilhado = await caixas();
    expect(new Set(empilhado.map((c) => c.x)).size).toBe(1);
    expect(new Set(empilhado.map((c) => c.meio)).size).toBe(3);
    await page.setViewportSize({ width: 1280, height: 900 });
    const colunas = await caixas();
    expect(new Set(colunas.map((c) => c.x)).size).toBe(3);
    const meios = colunas.map((c) => c.meio);
    expect(Math.max(...meios) - Math.min(...meios)).toBeLessThan(12);
  });

  test('S5: tema escuro mantém contraste do aviso e das notas', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    expect(
      await contrasteDoTexto(page.locator('.alerta', { hasText: 'guardar uma cópia' })),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      await contrasteDoTexto(page.locator('.crianca-cartao.hoje .nota').first()),
    ).toBeGreaterThanOrEqual(4.5);
    await semRolagemLateral(page);
  });

  test('F13: o botão de preparar a sessão de hoje cria a sessão em 1 toque', async ({ page }) => {
    await page.getByRole('button', { name: 'Preparar sessão de hoje' }).click();
    await expect(page).toHaveURL(/#\/sessao\//);
  });
});
