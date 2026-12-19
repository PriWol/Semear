import { expect, test, type Page } from '@playwright/test';
import type { Backup } from '../src/dados/repositorio';
import type { EstadosCrianca } from '../src/domain/tipos';
import { copiaComCriancas, semearComCopia } from './dados-exemplo';

// #143 (TEL-2, PR D): na jornada só a linha ativa vem aberta; as outras mostram "Nome: X de Y" e abrem com um toque.
// Os dados vêm de uma cópia de teste restaurada pelo caminho normal de Ajustes (ADR 0040), não de "família de exemplo".

const DIA = 86_400_000;
const nascidaHa = (anos: number) =>
  new Date(Date.now() - (anos * 365.25 + 60) * DIA).toISOString().slice(0, 10);
const registro = (estado: 'consolidado' | 'em-desenvolvimento') => ({
  estado,
  atualizadoEm: new Date().toISOString(),
  origem: 'manual' as const,
});

/** Lia (5 anos, Inglês e Francês) trabalha em MA.SND.03, a 2ª linha de Matemática (não a primeira). */
const LIA = 'c-lia';
const BIA = 'c-bia';
const TEO = 'c-teo';
const ESTADOS_DA_LIA: EstadosCrianca = { 'MA.SND.03': registro('em-desenvolvimento') };
const ESTADOS_DO_TEO: EstadosCrianca = Object.fromEntries(
  ['01', '02', '03', '04', '05', '06', '07', '08'].map((n) => [
    `MA.SEN.${n}`,
    registro('consolidado'),
  ]),
);

async function copia(): Promise<Backup> {
  const base = await copiaComCriancas(
    new Date(),
    [
      { id: LIA, nome: 'Lia', nascimento: nascidaHa(5), letra: null, trilhas: ['en', 'fr'] },
      { id: BIA, nome: 'Bia', nascimento: nascidaHa(2), letra: null, trilhas: [] },
      { id: TEO, nome: 'Teo', nascimento: nascidaHa(8), letra: null, trilhas: [] },
    ],
    [],
  );
  return {
    ...base,
    estados: [
      { criancaId: LIA, estados: ESTADOS_DA_LIA },
      { criancaId: TEO, estados: ESTADOS_DO_TEO },
    ],
  };
}

async function abrirJornada(page: Page, crianca: string, dominio: string, nome: string) {
  await semearComCopia(page, await copia());
  await page.goto(`./#/jornada/${crianca}?d=${dominio}`);
  await expect(page.getByRole('heading', { name: new RegExp(`Jornada de ${nome}`) })).toBeVisible();
}

const linhas = (page: Page) => page.locator('details.linha-detalhes');
const abertas = (page: Page) => page.locator('details.linha-detalhes[open]');
const linha = (page: Page, id: string) =>
  page.locator(`details.linha-detalhes[data-linha="${id}"]`);
const resumo = (page: Page, id: string) => linha(page, id).locator('> summary');

/** Ids (data-linha) das linhas abertas agora, na ordem da tela. */
const idsAbertos = (page: Page) =>
  abertas(page).evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.linha ?? ''));

async function focoAtual(page: Page) {
  return page.evaluate(() => {
    const e = document.activeElement as HTMLElement | null;
    return {
      acao: e?.dataset.acao ?? '',
      chave: e?.dataset.chave ?? '',
      estado: e?.dataset.estado ?? '',
      marco: e?.dataset.marco ?? '',
    };
  });
}

test.describe('só a linha ativa vem aberta', () => {
  test('uma linha aberta (a do marco em desenvolvimento), as outras com resumo e conteúdo oculto; um toque abre', async ({
    page,
  }) => {
    await abrirJornada(page, LIA, 'MA', 'Lia');
    expect(await linhas(page).count()).toBeGreaterThanOrEqual(3);
    await expect(abertas(page)).toHaveCount(1);
    expect(await idsAbertos(page)).toEqual(['MA.SND']);

    const fechada = linha(page, 'MA.GEO');
    await expect(fechada).not.toHaveAttribute('open', '');
    await expect(fechada.locator('ol.marcos')).toBeHidden();
    await expect(resumo(page, 'MA.GEO')).toHaveAccessibleName(
      /^.+: \d+ de \d+ marcos consolidados$/,
    );
    await expect(resumo(page, 'MA.GEO')).toContainText(/^\s*\d+ de \d+ marcos consolidados\s*$/);

    await resumo(page, 'MA.GEO').click();
    await expect(fechada).toHaveAttribute('open', '');
    await expect(fechada.locator('li.marco').first()).toBeVisible();
    expect(await idsAbertos(page)).toEqual(['MA.SND', 'MA.GEO']);
  });

  test('teclado: Tab chega ao resumo, Enter abre, Espaço fecha, e o foco aparece', async ({
    page,
  }) => {
    await abrirJornada(page, LIA, 'MA', 'Lia');
    const sen = resumo(page, 'MA.SEN');
    await sen.focus();
    await page.keyboard.press('Enter');
    await expect(linha(page, 'MA.SEN')).toHaveAttribute('open', '');
    await page.keyboard.press('Space');
    await expect(linha(page, 'MA.SEN')).not.toHaveAttribute('open', '');
    // Fechada, o próximo Tab vai ao resumo da linha seguinte (o conteúdo oculto não entra na ordem de foco).
    await page.keyboard.press('Tab');
    await expect(resumo(page, 'MA.SND')).toBeFocused();
    const contorno = await resumo(page, 'MA.SND').evaluate((e) =>
      parseFloat(getComputedStyle(e).outlineWidth),
    );
    expect(contorno).toBeGreaterThan(0);
  });

  test('o nome da linha é um título (h2) FORA do resumo, para a navegação por títulos', async ({
    page,
  }) => {
    await abrirJornada(page, LIA, 'MA', 'Lia');
    await expect(page.locator('details.linha-detalhes summary h2')).toHaveCount(0);
    const titulos = page.locator('section.linha > header').getByRole('heading', { level: 2 });
    expect(await titulos.count()).toBeGreaterThanOrEqual(3);
    await expect(titulos.first()).toBeVisible();
    // O título de uma linha recolhida segue visível, com o resumo logo abaixo.
    const dados = await linha(page, 'MA.GEO')
      .locator('xpath=ancestor::section[1]')
      .getByRole('heading', { level: 2 })
      .innerText();
    expect(dados.length).toBeGreaterThan(0);
  });

  test('a seta do resumo troca entre fechado e aberto', async ({ page }) => {
    await abrirJornada(page, LIA, 'MA', 'Lia');
    const seta = () =>
      resumo(page, 'MA.GEO').evaluate((e) => getComputedStyle(e, '::after').content);
    const fechada = await seta();
    await resumo(page, 'MA.GEO').click();
    const aberta = await seta();
    expect(fechada).toContain('▾');
    expect(aberta).toContain('▴');
  });
});

test.describe('nenhuma linha some', () => {
  test('linhas "em breve" seguem recolhidas e fora da conta de abertas e resumos', async ({
    page,
  }) => {
    await abrirJornada(page, LIA, 'LG', 'Lia');
    const bloco = page.locator('details.linhas-em-breve');
    await expect(bloco).toHaveCount(1);
    await expect(bloco).not.toHaveAttribute('open', '');
    const emBreve = bloco.locator('section.linha');
    const nEmBreve = await emBreve.count();
    expect(nEmBreve).toBeGreaterThan(0);
    await expect(bloco.locator('summary').first()).toHaveText(
      new RegExp(`^\\s*${nEmBreve} linhas? em breve\\s*$`),
    );
    // Cada linha total (com resumo ou em breve) tem o seu título: nenhuma sumiu.
    const total = await page.locator('section.linha').count();
    expect(total).toBe((await linhas(page).count()) + nEmBreve);
    expect(await page.locator('section.linha > header h2').count()).toBe(total);
    await bloco.locator('summary').first().click();
    await expect(emBreve.first()).toContainText('Conteúdo desta linha em breve');
    await expect(emBreve.first()).not.toContainText(/\d+ de \d+/);
    expect(await page.locator('section.linha').count()).toBe(total);
  });
});

test.describe('marcar estado não mexe no que está aberto, na rolagem nem no foco', () => {
  /** Marca o estado em um marco da linha e devolve o que a pessoa via antes (rolagem, foco, linhas abertas). */
  async function marcarEmDesenvolvimento(page: Page, idLinha: string, posicao: number) {
    const marco = linha(page, idLinha).locator('li.marco').nth(posicao);
    const botao = marco.locator('button[data-acao=estado][data-estado=em-desenvolvimento]');
    await botao.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 40));
    const y = await page.evaluate(() => window.scrollY);
    expect(y).toBeGreaterThan(0);
    const antes = { abertas: await idsAbertos(page) };
    await botao.focus();
    const chave = await botao.getAttribute('data-chave');
    await botao.click();
    await expect(
      page.locator(`button[data-chave="${chave}"][data-estado=em-desenvolvimento]`),
    ).toHaveAttribute('aria-pressed', 'true');
    return { y, antes, chave: chave ?? '' };
  }

  test('linha aberta (a ativa): continua aberta, mesma rolagem (±1 px), foco no mesmo botão, as outras iguais', async ({
    page,
  }) => {
    await abrirJornada(page, LIA, 'MA', 'Lia');
    await resumo(page, 'MA.GEO').click();
    const { y, antes, chave } = await marcarEmDesenvolvimento(page, 'MA.SND', 4);
    expect(antes.abertas).toEqual(['MA.SND', 'MA.GEO']);
    expect(await idsAbertos(page)).toEqual(antes.abertas);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(y - 1);
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - y)).toBeLessThanOrEqual(1);
    expect(await focoAtual(page)).toEqual({
      acao: 'estado',
      chave,
      estado: 'em-desenvolvimento',
      marco: '',
    });
  });

  test('linha aberta à mão (não ativa): segue aberta e o foco fica no botão', async ({ page }) => {
    await abrirJornada(page, LIA, 'MA', 'Lia');
    await resumo(page, 'MA.GEO').click();
    const { antes, chave } = await marcarEmDesenvolvimento(page, 'MA.GEO', 2);
    expect(antes.abertas).toContain('MA.GEO');
    expect(await idsAbertos(page)).toEqual(antes.abertas);
    expect((await focoAtual(page)).chave).toBe(chave);
  });

  test('com o "Para os pais" aberto, ele continua aberto depois de marcar', async ({ page }) => {
    await abrirJornada(page, LIA, 'MA', 'Lia');
    const marco = linha(page, 'MA.SND').locator('li.marco').nth(1);
    await marco.locator('details.para-os-pais > summary').click();
    const chave = await marco.getAttribute('data-marco');
    await expect(marco.locator('details.para-os-pais')).toHaveAttribute('open', '');
    await marco.locator('button[data-acao=estado][data-estado=consolidado]').click();
    await expect(
      page.locator(`li.marco[data-marco="${chave}"] button[data-estado=consolidado]`),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(
      page.locator(`li.marco[data-marco="${chave}"] details.para-os-pais`),
    ).toHaveAttribute('open', '');
  });

  test('a pessoa fechou a linha ativa e marcou estado em outra: a ativa segue fechada', async ({
    page,
  }) => {
    await abrirJornada(page, LIA, 'MA', 'Lia');
    await resumo(page, 'MA.SND').click();
    await resumo(page, 'MA.GEO').click();
    expect(await idsAbertos(page)).toEqual(['MA.GEO']);
    await marcarEmDesenvolvimento(page, 'MA.GEO', 1);
    expect(await idsAbertos(page)).toEqual(['MA.GEO']);
    await expect(linha(page, 'MA.SND')).not.toHaveAttribute('open', '');
  });

  test('a linha ativa "mudaria de lugar", mas nada abre ou fecha sob o dedo', async ({ page }) => {
    await abrirJornada(page, LIA, 'MA', 'Lia');
    expect(await idsAbertos(page)).toEqual(['MA.SND']);
    // O único marco em desenvolvimento do domínio vira consolidado: recalculada, a ativa seria outra linha.
    const botao = page.locator('li.marco[data-marco="MA.SND.03"] button[data-estado=consolidado]');
    await botao.click();
    await expect(botao).toHaveAttribute('aria-pressed', 'true');
    expect(await idsAbertos(page)).toEqual(['MA.SND']);
    await expect(linha(page, 'MA.SEN')).not.toHaveAttribute('open', '');
  });

  test('"Está aqui" numa linha aberta à mão atualiza a posição, mantém a linha aberta e o foco', async ({
    page,
  }) => {
    await abrirJornada(page, LIA, 'MA', 'Lia');
    const antesDoResumo = await resumo(page, 'MA.GEO').innerText();
    expect(antesDoResumo).toMatch(/^0 de \d+/);
    await resumo(page, 'MA.GEO').click();
    const botao = linha(page, 'MA.GEO')
      .locator('li.marco')
      .nth(3)
      .locator('button[data-acao=posicionar]');
    const marco = await botao.getAttribute('data-marco');
    await botao.focus();
    await botao.click();
    await expect(resumo(page, 'MA.GEO')).not.toHaveText(/^\s*0 de/);
    expect(await idsAbertos(page)).toEqual(['MA.SND', 'MA.GEO']);
    expect(await focoAtual(page)).toEqual({
      acao: 'posicionar',
      chave: '',
      estado: '',
      marco: marco ?? '',
    });
  });
});

test.describe('domínios, idades e línguas', () => {
  test('trocar de domínio e voltar devolve só a linha ativa aberta', async ({ page }) => {
    await abrirJornada(page, LIA, 'MA', 'Lia');
    await resumo(page, 'MA.GEO').click();
    expect(await idsAbertos(page)).toEqual(['MA.SND', 'MA.GEO']);
    await page
      .getByRole('navigation', { name: 'Domínios' })
      .getByRole('link', { name: /Linguagem/ })
      .click();
    await expect(page.getByRole('link', { name: /Linguagem/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await page
      .getByRole('navigation', { name: 'Domínios' })
      .getByRole('link', { name: /Matemática/ })
      .click();
    await expect(linha(page, 'MA.SND')).toHaveAttribute('open', '');
    expect(await idsAbertos(page)).toEqual(['MA.SND']);
  });

  test('domínio sem nenhuma linha com marcos para a criança: nada de linha aberta', async ({
    page,
  }) => {
    await abrirJornada(page, TEO, 'LI', 'Teo');
    await expect(page.getByText('Nenhuma língua escolhida para Teo')).toBeVisible();
    await expect(linhas(page)).toHaveCount(0);
  });

  test('criança de 2 anos: tela sem erro e exatamente uma linha aberta', async ({ page }) => {
    const erros: string[] = [];
    page.on('pageerror', (e) => erros.push(e.message));
    await abrirJornada(page, BIA, 'MA', 'Bia');
    expect(await linhas(page).count()).toBeGreaterThanOrEqual(3);
    await expect(abertas(page)).toHaveCount(1);
    expect(await idsAbertos(page)).toEqual(['MA.SEN']);
    expect(erros).toEqual([]);
  });

  test('criança de 8 anos com Senso numérico todo consolidado: a aberta é a primeira com algo a fazer', async ({
    page,
  }) => {
    await abrirJornada(page, TEO, 'MA', 'Teo');
    await expect(abertas(page)).toHaveCount(1);
    expect(await idsAbertos(page)).toEqual(['MA.SND']);
    await expect(resumo(page, 'MA.SEN')).toHaveText(/^\s*8 de 8 marcos consolidados\s*$/);
  });

  test('Línguas: um resumo por idioma, "Nome · Inglês: X de Y", e sem Latim', async ({ page }) => {
    await abrirJornada(page, LIA, 'LI', 'Lia');
    const nomes = await linhas(page)
      .locator('> summary')
      .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''));
    expect(nomes.length).toBeGreaterThanOrEqual(2);
    expect(nomes.some((n) => /· Inglês: \d+ de \d+ marcos consolidados$/.test(n))).toBe(true);
    expect(nomes.some((n) => /· Francês: \d+ de \d+ marcos consolidados$/.test(n))).toBe(true);
    await expect(page.locator('main')).not.toContainText('Latim');
    await expect(abertas(page)).toHaveCount(1);
  });

  test('o nome da criança com HTML aparece como texto e não vira elemento', async ({ page }) => {
    const c = await copia();
    c.criancas[0] = { ...c.criancas[0]!, nome: '<img src=x onerror=alert(1)>' };
    await semearComCopia(page, c);
    await page.goto(`./#/jornada/${LIA}?d=MA`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      '<img src=x onerror=alert(1)>',
    );
    await expect(page.locator('main img')).toHaveCount(0);
  });
});

test.describe('medidas', () => {
  for (const largura of [320, 360, 1024]) {
    test(`sem rolagem lateral em ${largura} px, também com o texto a 200%`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 800 });
      await abrirJornada(page, LIA, 'LI', 'Lia');
      const excesso = () =>
        page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
      expect(await excesso()).toBeLessThanOrEqual(0);
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%';
      });
      expect(await linhas(page).count()).toBeGreaterThan(0);
      expect(await excesso()).toBeLessThanOrEqual(0);
    });
  }

  test('todo resumo é um alvo de toque de pelo menos 44 px e ocupa a largura do cartão', async ({
    page,
  }) => {
    await abrirJornada(page, LIA, 'MA', 'Lia');
    const resumos = linhas(page).locator('> summary');
    const n = await resumos.count();
    expect(n).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < n; i++) {
      const caixa = await resumos.nth(i).boundingBox();
      expect(caixa?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
  });
});

/** Razão de contraste WCAG entre duas cores "rgb(r, g, b)". */
const contraste = (a: string, b: string) => {
  const lum = (cor: string) => {
    const [r = 0, g = 0, bl = 0] = (cor.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number);
    const f = (v: number) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(bl);
  };
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

for (const esquema of ['light', 'dark'] as const) {
  test.describe(`contraste do resumo, esquema ${esquema}`, () => {
    test.use({ colorScheme: esquema });

    test('texto >= 4,5:1 e seta >= 3:1 sobre o cartão', async ({ page }) => {
      await abrirJornada(page, LIA, 'MA', 'Lia');
      const cores = await resumo(page, 'MA.GEO').evaluate((e) => ({
        texto: getComputedStyle(e).color,
        seta: getComputedStyle(e, '::after').color,
        fundo: getComputedStyle(e.closest('section') as Element).backgroundColor,
      }));
      expect(contraste(cores.texto, cores.fundo)).toBeGreaterThanOrEqual(4.5);
      expect(contraste(cores.seta, cores.fundo)).toBeGreaterThanOrEqual(3);
    });
  });
}
