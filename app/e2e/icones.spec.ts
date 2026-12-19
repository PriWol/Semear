import { expect, test } from '@playwright/test';
import { semearComExemplo } from './dados-exemplo';
import { abrirTodasAsLinhas } from './jornada';

// #130, ADR 0034: ícones de linha fina (Phosphor) no lugar dos emojis da interface.
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{23E9}-\u{23FF}\u{2197}\u{2B07}]/u;

type Pagina = import('@playwright/test').Page;

async function abrirExemplo(page: Pagina) {
  await semearComExemplo(page);
}

// As telas trocam só pelo hash e o app renderiza de forma assíncrona: logo após o `goto`, a tela ANTERIOR ainda está
// no DOM. Por isso esperamos a URL e o h1 ESPECÍFICO da tela de destino antes de ler ou medir qualquer coisa (#215).
async function irPara(page: Pagina, rota: string, titulo: string | RegExp) {
  await page.goto(`./#${rota}`);
  // A rota raiz pode aparecer sem hash na URL; as demais terminam no hash pedido.
  const escapada = rota.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  await expect(page).toHaveURL(rota === '/' ? /\/(#\/?)?$/ : new RegExp(`#${escapada}$`));
  await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();
}

// Fontes com `display=swap` mudam o layout quando chegam; medir antes disso dá números instáveis.
async function fontesProntas(page: Pagina) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

// A boas-vindas mostra a gravura do girassol (e não mais o ícone de planta); o topo continua com o ícone da marca.
test('boas-vindas e topo mostram imagem e ícone SVG (e nenhum emoji)', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.boas-vindas img[data-gravura="girassol"]')).toBeVisible();
  await expect(page.locator('.topo .marca svg.icone')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Bem-vindo ao Semear' })).toBeVisible();
  await expect(page.locator('body')).not.toContainText(EMOJI);
});

test('telas principais trocam o emoji por svg.icone, com nome acessível pelo texto', async ({
  page,
}) => {
  const externas: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (
      u.protocol.startsWith('http') &&
      !/localhost|127\.0\.0\.1|fonts\.(googleapis|gstatic)\.com/.test(u.host)
    )
      externas.push(r.url());
  });
  await abrirExemplo(page);

  // Início: domínios, Biblioteca, Acervo, Guia.
  await expect(page.locator('.progresso-dominios svg.icone').first()).toBeVisible();
  for (const nome of ['Biblioteca', 'Acervo gratuito', 'Guia das vertentes']) {
    const link = page.getByRole('link', { name: nome, exact: true });
    await expect(link).toBeVisible();
    await expect(link.locator('svg.icone')).toHaveAttribute('aria-hidden', 'true');
  }

  // Jornada: abas de domínio, estados, "Para os pais".
  await irPara(page, '/jornada/exemplo-ana', /^Jornada de/);
  await expect(page.locator('nav.abas a svg.icone').first()).toBeVisible();
  await abrirTodasAsLinhas(page);
  await expect(page.locator('.estado-botao svg.icone').first()).toBeVisible();
  await expect(page.locator('.para-os-pais summary svg.icone').first()).toBeVisible();

  // Atividades: botão por nome, sem o emoji.
  await irPara(page, '/atividades', 'Atividades');
  const imprimir = page.getByRole('button', { name: 'Imprimir esta atividade' }).first();
  await expect(imprimir).toBeVisible();
  await expect(imprimir.locator('svg.icone')).toBeVisible();

  // Página de uma atividade: títulos de seção com ícone.
  await page.locator('.lista-atividades a').first().click();
  await expect(page.getByRole('heading', { name: /Objetivo/ })).toBeVisible();
  await expect(page.locator('h2 svg.icone').first()).toBeVisible();

  // Sessão: botões de saída.
  await irPara(page, '/sessao/exemplo-sessao-1', /^Sessão/);
  for (const nome of ['Imprimir / salvar PDF', 'Baixar arquivo', 'Abrir em tela cheia']) {
    const b = page.getByRole('button', { name: nome });
    await expect(b).toBeVisible();
    await expect(b.locator('svg.icone')).toBeVisible();
  }

  // Ajustes e Biblioteca: sem emoji.
  const semEmoji: [string, string | RegExp][] = [
    ['/config', 'Ajustes'],
    ['/biblioteca', 'Biblioteca'],
    ['/acervo', 'Acervo gratuito'],
    ['/guia', 'Guia das vertentes'],
    ['/semana/exemplo-ana', /^Semana de/],
  ];
  for (const [rota, titulo] of semEmoji) {
    await irPara(page, rota, titulo);
    await expect(page.locator('main'), rota).not.toContainText(EMOJI);
  }
  expect(externas).toEqual([]);
});

test('o ícone tem o tamanho do token e o alvo de toque do botão não encolhe', async ({ page }) => {
  await abrirExemplo(page);
  await irPara(page, '/atividades', 'Atividades');
  await fontesProntas(page);
  const botao = page.getByRole('button', { name: 'Imprimir esta atividade' }).first();
  await expect(botao).toBeVisible();
  await expect
    .poll(async () => (await botao.boundingBox())?.height ?? 0)
    .toBeGreaterThanOrEqual(44);
  const medirLado = () =>
    botao.locator('svg.icone').evaluate((e) => {
      const r = e.getBoundingClientRect();
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      return { l: r.width / rem, a: r.height / rem };
    });
  await expect.poll(async () => Math.abs((await medirLado()).l - 1.25)).toBeLessThan(0.05);
  await expect.poll(async () => Math.abs((await medirLado()).a - 1.25)).toBeLessThan(0.05);
});

for (const largura of [320, 390]) {
  test(`sem rolagem lateral em ${largura}px com os ícones`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await abrirExemplo(page);
    const telas: [string, string | RegExp][] = [
      ['/', /^Olá/],
      ['/jornada/exemplo-ana', /^Jornada de/],
      ['/atividades', 'Atividades'],
      ['/config', 'Ajustes'],
      ['/biblioteca', 'Biblioteca'],
    ];
    for (const [rota, titulo] of telas) {
      await irPara(page, rota, titulo);
      await fontesProntas(page);
      await expect
        .poll(
          () =>
            page.evaluate(
              () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
            ),
          { message: `${rota} a ${largura}px` },
        )
        .toBeLessThanOrEqual(0);
    }
  });
}

// Os atalhos do Início ficam alinhados: o botão sem ícone ("+ Adicionar criança") tem a mesma altura e o mesmo topo
// dos que têm ícone (antes, soltos num parágrafo, alinhavam pela linha de base do texto e ficavam mais baixos).
test('atalhos do Início alinhados, com ou sem ícone', async ({ page }) => {
  await abrirExemplo(page);
  await expect(page.locator('#atalhos-inicio .botao')).toHaveCount(4);
  await fontesProntas(page);
  // Maior desvio de altura e de topo (na mesma linha) entre os atalhos; deve convergir para < 1 px quando o layout assenta.
  const medirDesvios = () =>
    page.locator('#atalhos-inicio .botao').evaluateAll((els) => {
      const caixas = els.map((e) => {
        const r = e.getBoundingClientRect();
        return { topo: r.top, altura: r.height };
      });
      const base = caixas[0]!;
      const dAltura = Math.max(...caixas.map((c) => Math.abs(c.altura - base.altura)));
      // quem está na mesma linha tem o mesmo topo (linhas diferentes distam mais que a altura de um botão)
      const linha = caixas.filter((c) => Math.abs(c.topo - base.topo) < base.altura / 2);
      const dTopo = Math.max(...linha.map((c) => Math.abs(c.topo - base.topo)));
      return Math.max(dAltura, dTopo);
    });
  await expect.poll(medirDesvios).toBeLessThan(1);
});
