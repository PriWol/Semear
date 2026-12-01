import { expect, test, type Locator, type Page } from '@playwright/test';
import { semearComExemplo } from './dados-exemplo';
import { abrirFiltros } from './filtros';

// #13: buscar uma atividade (sem acento) e imprimir só ela, para uma criança escolhida.
test('buscar → imprimir uma atividade avulsa', async ({ page }) => {
  page.on('dialog', (d) => void d.accept());
  await semearComExemplo(page);

  await page.getByRole('link', { name: 'Atividades', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Atividades' })).toBeVisible();

  // sem acento e sem diferenciar maiúsculas
  await page.getByRole('searchbox').fill('SILABA');
  await expect(page.locator('[data-atividade="atv-caca-silabas"]')).toBeVisible();
  await expect(page.locator('[data-atividade="atv-feira-numeros"]')).toHaveCount(0);

  // o cartão mostra o título do marco, nunca o código cru; o código fica só no title (hover)
  const cartao = page.locator('[data-atividade="atv-caca-silabas"]');
  await expect(cartao.locator('.marco-cartao')).not.toHaveText(/\b[A-Z]{2}\.[A-Z]{3}\.\d{2}\b/);
  await expect(cartao.locator('.marco-cartao')).toHaveAttribute(
    'title',
    /[A-Z]{2}\.[A-Z]{3}\.\d{2}/,
  );

  // filtro por área
  // (a área Matemática tem mais de 20 atividades: a busca "feira" mantém a atividade na primeira página)
  await page.getByRole('searchbox').fill('feira');
  await abrirFiltros(page);
  await page.getByLabel('Área').selectOption('MA');
  await expect(page.locator('[data-atividade="atv-feira-numeros"]')).toBeVisible();
  await expect(page.locator('[data-atividade="atv-caca-silabas"]')).toHaveCount(0);

  // imprime: gera a sessão avulsa e abre o pacote
  await page
    .locator('[data-atividade="atv-feira-numeros"]')
    .getByRole('button', { name: /Imprimir esta atividade/ })
    .click();
  await expect(page.getByRole('heading', { name: /Sessão S-/ })).toBeVisible();
  await page.getByRole('link', { name: 'Início' }).click();
  await expect(page.locator('.lista-sessoes')).toContainText('S-');
});

// Marco em rascunho citado por atividade aprovada é ignorado no código (testes unitários); aqui, só a lista abre.
test('a lista de atividades abre com as atividades aprovadas', async ({ page }) => {
  await semearComExemplo(page);
  await page.getByRole('link', { name: 'Atividades', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Atividades' })).toBeVisible();
  await expect(page.locator('#resultado-atividades')).not.toBeEmpty();
});

// A busca filtra por idade: uma atividade de 2 a 4 anos aparece aos 3 e some aos 7 (a idade não precisa ser a de uma criança).
test('buscar por idade', async ({ page }) => {
  await semearComExemplo(page);
  await page.getByRole('link', { name: 'Atividades', exact: true }).click();
  await page.getByLabel('Buscar').fill('pintar com o dedo');
  const atividade = page.locator('[data-atividade="atv-cad-pintar-com-o-dedo"]');
  await expect(atividade).toBeVisible();
  await abrirFiltros(page);
  await page.getByLabel('Idade').selectOption('3');
  await expect(atividade).toBeVisible();
  await page.getByLabel('Idade').selectOption('7');
  await expect(atividade).toHaveCount(0);
  await page.getByLabel('Idade').selectOption('');
  await expect(atividade).toBeVisible();
});

// Ver a atividade na tela não cria sessão; só "Imprimir esta atividade" cria.
test('abrir uma atividade para ler, sem criar sessão, e depois imprimir', async ({ page }) => {
  await semearComExemplo(page);
  await page.getByRole('link', { name: 'Atividades', exact: true }).click();
  await page.getByRole('searchbox').fill('pintar com o dedo');
  await page
    .locator('[data-atividade="atv-cad-pintar-com-o-dedo"]')
    .getByRole('link', { name: 'Pintar com o dedo' })
    .click();

  await expect(page).toHaveURL(/#\/atividade\/atv-cad-pintar-com-o-dedo/);
  await expect(page.getByRole('heading', { name: 'Pintar com o dedo', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Passo a passo/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Materiais/ })).toBeVisible();
  await expect(page.locator('.passos-leitura li').first()).toBeVisible();
  await expect(page.locator('.cuidados')).toContainText('Tinta atóxica');
  // marco por título, nunca o id cru
  await expect(page.locator('.atividade-leitura')).not.toContainText('AR.PIN.01');
  await expect(page.getByText(/Caderno de atividades · 2 anos/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Abrir o PDF' })).toHaveAttribute(
    'href',
    /^tesouro\//,
  );

  // nenhuma sessão foi criada só por ler
  await page.getByRole('link', { name: 'Início' }).click();
  // (a família de exemplo já tem sessões: a atividade lida não pode aparecer no histórico)
  await expect(page.locator('.lista-sessoes')).toContainText('S-');
  await expect(page.locator('.lista-sessoes')).not.toContainText('Pintar com o dedo');

  // voltando à atividade, imprimir cria a sessão e abre a prévia
  await page.goBack();
  await page.getByRole('button', { name: /Imprimir esta atividade/ }).click();
  await expect(page.getByRole('heading', { name: /Sessão S-/ })).toBeVisible();
  await page.getByRole('link', { name: 'Início' }).click();
  await expect(page.locator('.lista-sessoes')).toContainText('Pintar com o dedo');
});

test('voltar da atividade mantém a busca da lista', async ({ page }) => {
  await semearComExemplo(page);
  await page.getByRole('link', { name: 'Atividades', exact: true }).click();
  await page.getByRole('searchbox').fill('feira');
  await page.locator('[data-atividade="atv-feira-numeros"]').getByRole('link').click();
  await page
    .getByRole('link', { name: /Voltar às atividades/ })
    .first()
    .click();
  await expect(page.getByRole('searchbox')).toHaveValue('feira');
  await expect(page.locator('[data-atividade="atv-caca-silabas"]')).toHaveCount(0);
});

test('atividade inexistente mostra a mensagem', async ({ page }) => {
  await page.goto('./#/atividade/nao-existe');
  await expect(page.getByRole('heading', { name: 'Não encontramos essa atividade' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Voltar às atividades' })).toBeVisible();
});

for (const largura of [320, 390]) {
  test(`página da atividade sem rolagem horizontal em ${largura}px e sem rede externa`, async ({
    page,
  }) => {
    const externas: string[] = [];
    page.on('request', (r) => {
      const u = new URL(r.url());
      const permitido = /^(localhost|127\.0\.0\.1)(:|$)|^fonts\.(googleapis|gstatic)\.com$/;
      if (u.protocol.startsWith('http') && !permitido.test(u.host)) externas.push(r.url());
    });
    await page.setViewportSize({ width: largura, height: 800 });
    await semearComExemplo(page);
    await page.evaluate(() => (location.hash = '#/atividade/atv-cad-pintar-com-o-dedo'));
    await expect(page.getByRole('heading', { name: 'Pintar com o dedo', level: 1 })).toBeVisible();
    const rolagem = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(rolagem).toBeLessThanOrEqual(0);
    expect(externas).toEqual([]);
  });
}

// #130: 20 por vez, "Ver mais 20", contagem para leitor de tela e "Limpar filtros".
test('lista paginada de 20 em 20, com contagem e limpar filtros', async ({ page }) => {
  await semearComExemplo(page);
  await page.getByRole('link', { name: 'Atividades', exact: true }).click();

  const cartoes = page.locator('[data-atividade]');
  const contagem = page.locator('#contagem-atividades');
  await expect(cartoes).toHaveCount(20);
  await expect(contagem).toHaveAttribute('aria-live', 'polite');
  await expect(contagem).toHaveText(/^Mostrando 20 de \d+ atividades$/);
  await expect(page.getByRole('button', { name: 'Limpar filtros' })).toBeHidden();

  await page.getByRole('button', { name: 'Ver mais 20' }).click();
  await expect(cartoes).toHaveCount(40);
  await expect(contagem).toHaveText(/^Mostrando 40 de \d+ atividades$/);

  // qualquer filtro volta aos primeiros 20 e oferece "Limpar filtros"
  await abrirFiltros(page);
  await page.getByLabel('Duração').selectOption('60');
  await expect(page.getByRole('button', { name: 'Limpar filtros' })).toBeVisible();
  await expect(cartoes.first()).toBeVisible();
  expect(await cartoes.count()).toBeLessThanOrEqual(20);

  // sem resultado: mensagem e a mesma saída
  await page.getByRole('searchbox').fill('zzzzqqqq');
  await expect(page.getByText('Nenhuma atividade encontrada. Tente')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Limpar filtros' })).toBeVisible();

  await page.getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(page.getByRole('searchbox')).toHaveValue('');
  await expect(page.getByLabel('Duração')).toHaveValue('');
  await expect(page.getByText(/^Filtros \(0\)$/)).toBeVisible();
  await expect(cartoes).toHaveCount(20);
  await expect(contagem).toHaveText(/^Mostrando 20 de \d+ atividades$/);
  await expect(page.getByRole('button', { name: 'Limpar filtros' })).toBeHidden();
});

for (const largura of [320, 390]) {
  test(`lista de atividades sem rolagem horizontal em ${largura}px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await semearComExemplo(page);
    await page.getByRole('link', { name: 'Atividades', exact: true }).click();
    await page.getByRole('searchbox').fill('a');
    await expect(page.getByRole('button', { name: 'Limpar filtros' })).toBeVisible();
    const rolagem = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(rolagem).toBeLessThanOrEqual(0);
  });
}

// ---------- TEL-4 (#143): filtros recolhidos, cartão tocável, idade escolhe a criança ----------
const resumo = (page: Page) => page.locator('#filtros-recolhidos > summary');
const alturaDe = async (alvo: Locator) => (await alvo.boundingBox())?.height ?? 0;

test('filtros abrem recolhidos, o contador acompanha e "Limpar filtros" volta a zero', async ({
  page,
}) => {
  await semearComExemplo(page);
  await page.getByRole('link', { name: 'Atividades', exact: true }).click();
  await expect(page.getByRole('searchbox')).toBeVisible();
  await expect(resumo(page)).toHaveText('Filtros (0)');
  await expect(page.getByLabel('Área')).toBeHidden();

  // busca e "Para quem imprimir" não contam
  await page.getByRole('searchbox').fill('feira');
  await expect(resumo(page)).toHaveText('Filtros (0)');

  await abrirFiltros(page);
  await page.getByLabel('Para quem imprimir').selectOption({ label: 'Theo' });
  await expect(resumo(page)).toHaveText('Filtros (0)');
  await page.getByLabel('Área').selectOption('MA');
  await page.getByLabel('Idade').selectOption('5');
  await expect(resumo(page)).toHaveText('Filtros (2)');

  await page.getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(resumo(page)).toHaveText('Filtros (0)');
  await expect(page.locator('#filtros-recolhidos')).toHaveAttribute('open', '');
});

test('com filtro guardado na sessão o painel volta fechado e o contador avisa', async ({
  page,
}) => {
  await semearComExemplo(page);
  await page.getByRole('link', { name: 'Atividades', exact: true }).click();
  await abrirFiltros(page);
  await page.getByLabel('Área').selectOption('MA');
  await page.locator('.lista-atividades > li a').first().click();
  await page
    .getByRole('link', { name: /Voltar às atividades/ })
    .first()
    .click();
  await expect(resumo(page)).toHaveText('Filtros (1)');
  await expect(page.locator('#filtros-recolhidos')).not.toHaveAttribute('open', '');
});

test('o botão Filtros abre pelo teclado', async ({ page }) => {
  await semearComExemplo(page);
  await page.getByRole('link', { name: 'Atividades', exact: true }).click();
  await resumo(page).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Área')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Área')).toBeHidden();
});

test('busca, campos e botão Filtros têm ao menos 48 px de altura', async ({ page }) => {
  await semearComExemplo(page);
  await page.getByRole('link', { name: 'Atividades', exact: true }).click();
  expect(await alturaDe(page.getByRole('searchbox'))).toBeGreaterThanOrEqual(48);
  expect(await alturaDe(resumo(page))).toBeGreaterThanOrEqual(48);
  await abrirFiltros(page);
  for (const nome of ['Para quem imprimir', 'Área', 'Vertente', 'Duração', 'Idade']) {
    expect(await alturaDe(page.getByLabel(nome))).toBeGreaterThanOrEqual(48);
  }
});

test('o cartão inteiro abre a atividade; o botão Imprimir só imprime', async ({ page }) => {
  await semearComExemplo(page);
  await page.getByRole('link', { name: 'Atividades', exact: true }).click();
  const cartao = page.locator('[data-atividade="atv-caca-silabas"]');
  await page.getByRole('searchbox').fill('silabas');
  await expect(cartao).toBeVisible();
  await expect(cartao.getByRole('link')).toHaveCount(1);

  // toque numa área vazia (canto superior direito do cartão, fora do título e do botão)
  const caixa = (await cartao.boundingBox())!;
  await page.mouse.click(caixa.x + caixa.width - 8, caixa.y + 8);
  await expect(page).toHaveURL(/#\/atividade\/atv-caca-silabas/);

  await page.goBack();
  await cartao.getByRole('button', { name: /Imprimir esta atividade/ }).click();
  await expect(page.getByRole('heading', { name: /Sessão S-/ })).toBeVisible();
  await expect(page).not.toHaveURL(/#\/atividade\//);
});

test('o foco por teclado contorna o cartão inteiro, sem anel duplo no título', async ({ page }) => {
  await semearComExemplo(page);
  await page.getByRole('link', { name: 'Atividades', exact: true }).click();
  const link = page.locator('.lista-atividades > li a').first();
  await link.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  const { cartao, titulo } = await link.evaluate((a) => ({
    cartao: getComputedStyle(a.closest('li')!).outlineStyle,
    titulo: getComputedStyle(a).outlineStyle,
  }));
  expect(cartao).not.toBe('none');
  expect(titulo).toBe('none');
});

test('Idade escolhe a criança certa em "Para quem imprimir"; escolha manual é respeitada', async ({
  page,
}) => {
  await semearComExemplo(page); // Ana 5 anos, Theo 7
  await page.getByRole('link', { name: 'Atividades', exact: true }).click();
  await abrirFiltros(page);
  const quem = page.getByLabel('Para quem imprimir');
  await page.getByLabel('Idade').selectOption('7');
  await expect(quem).toHaveValue('exemplo-theo');
  await page.getByLabel('Idade').selectOption('5');
  await expect(quem).toHaveValue('exemplo-ana');
  // idade sem criança: não mexe
  await page.getByLabel('Idade').selectOption('3');
  await expect(quem).toHaveValue('exemplo-ana');
  // escolha manual não é sobrescrita por outro filtro
  await quem.selectOption('exemplo-theo');
  await page.getByLabel('Duração').selectOption('60');
  await expect(quem).toHaveValue('exemplo-theo');
});

for (const largura of [320, 390]) {
  test(`Atividades com o painel aberto sem rolagem horizontal em ${largura}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await semearComExemplo(page);
    await page.getByRole('link', { name: 'Atividades', exact: true }).click();
    await abrirFiltros(page);
    const rolagem = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(rolagem).toBeLessThanOrEqual(0);
  });
}
