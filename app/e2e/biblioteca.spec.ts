import { expect, test } from '@playwright/test';

// Biblioteca (ADR 0015): os volumes abrem neste mesmo site, na unidade certa, sem chamada externa.
test('Biblioteca lista os volumes 1 a 8 com links relativos para as unidades', async ({ page }) => {
  await page.goto('./#/config');
  await page.getByRole('link', { name: 'Biblioteca' }).click();
  await expect(page.getByRole('heading', { name: 'Biblioteca' })).toBeVisible();
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8])
    await expect(page.getByRole('heading', { name: new RegExp(`Volume ${n} `) })).toBeVisible();
  const vivaldi = page.getByRole('link', { name: /Unidade 5 · Vivaldi/ });
  await expect(vivaldi).toHaveAttribute('href', 'tesouro/volume4-tela.pdf#page=42');
  const monet = page.getByRole('link', { name: /Unidade 4 · Monet e o jardim/ });
  await expect(monet).toHaveAttribute('href', 'tesouro/volume5-tela.pdf#page=28');
});

test('Biblioteca traz os cadernos para 2 anos, com aviso de saúde e sem chamada externa', async ({
  page,
}) => {
  const externas: string[] = [];
  page.on('request', (r) => {
    if (
      !r.url().startsWith('http://localhost') &&
      !r.url().startsWith('http://127.0.0.1') &&
      !r.url().startsWith('data:') &&
      // Fontes do Google: a única chamada externa permitida (CLAUDE.md, Privacidade).
      !/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(r.url())
    )
      externas.push(r.url());
  });
  await page.goto('./#/biblioteca');
  await expect(
    page.getByRole('heading', { name: 'Para começar (2 a 3 anos)', level: 2 }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Cadernos para 2 anos' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Caderno de atividades · 2 anos' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Caderno de inglês · 2 anos' })).toBeVisible();
  // Aviso de saúde: uma vez só, no topo, como nota (#151, D2); os cartões só apontam para ele.
  const aviso = /ainda não foram conferidas por um profissional de saúde/;
  await expect(page.getByText(aviso)).toHaveCount(1);
  await expect(page.getByRole('note').filter({ hasText: aviso })).toHaveCount(1);
  await expect(page.locator('div.alerta')).toHaveCount(0);
  // Hierarquia: h1 > h2 (faixa e volumes) > h3 (cartões).
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Volumes 1 a 8', level: 2 })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Caderno de inglês · 2 anos', level: 3 }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: /^Volume 6 /, level: 3 })).toBeVisible();
  await expect(page.getByText('Em preparação')).toHaveCount(0);
  // Botões de abrir com o endereço certo.
  const arquivos: Record<string, string> = {
    'Volume 1 ': 'volume1',
    'Volume 2 ': 'volume2',
    'Volume 3 ': 'volume3',
    'Volume 4 ': 'volume4',
    'Volume 5 ': 'volume5',
    'Volume 6 ': 'volume6',
    'Volume 7 ': 'volume7',
    'Volume 8 ': 'volume8',
  };
  for (const [titulo, base] of Object.entries(arquivos))
    await expect(
      page
        .locator('section.cartao', {
          has: page.getByRole('heading', { name: new RegExp(`^${titulo}`) }),
        })
        .getByRole('link', { name: 'Abrir o volume' }),
    ).toHaveAttribute('href', `tesouro/${base}-tela.pdf#page=1`);
  const cadernos: Record<string, string> = {
    'Caderno de atividades · 2 anos': 'caderno-tela',
    'Caderno de inglês · 2 anos': 'caderno-ingles-tela',
  };
  for (const [titulo, base] of Object.entries(cadernos))
    await expect(
      page
        .locator('section.cartao', { has: page.getByRole('heading', { name: titulo }) })
        .getByRole('link', { name: 'Abrir o caderno' }),
    ).toHaveAttribute('href', `tesouro/${base}.pdf#page=1`);
  // O caderno de atividades diz qual volume cada unidade acompanha.
  const atividades = page.locator('section.cartao', {
    has: page.getByRole('heading', { name: 'Caderno de atividades · 2 anos' }),
  });
  for (let n = 1; n <= 8; n++)
    await expect(atividades.getByText(`acompanha o Volume ${n}`, { exact: false })).toHaveCount(1);
  // O Volume 8 já está no catálogo: nenhum rótulo de indisponível.
  await expect(page.getByText('ainda não disponível')).toHaveCount(0);
  await expect(page.getByText('acompanha o Volume')).toHaveCount(8);
  await expect(page.getByRole('link', { name: /Unidade 6 · Animals/ })).toHaveAttribute(
    'href',
    'tesouro/caderno-ingles-tela.pdf#page=58',
  );
  await expect(page.getByRole('link', { name: /Unidade 4 · A comida/ })).toHaveAttribute(
    'href',
    'tesouro/volume7-tela.pdf#page=24',
  );
  await expect(page.getByRole('link', { name: /Unidade 5 · Os animais/ })).toHaveAttribute(
    'href',
    'tesouro/volume7-tela.pdf#page=30',
  );
  await expect(page.getByRole('link', { name: /Unidade 3 · Mandar e obedecer/ })).toHaveAttribute(
    'href',
    'tesouro/volume8-tela.pdf#page=20',
  );
  expect(externas).toEqual([]);
});

for (const largura of [320, 360, 390, 1024]) {
  test(`Biblioteca sem rolagem horizontal em ${largura} px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await page.goto('./#/biblioteca');
    await expect(page.getByRole('heading', { name: 'Para começar (2 a 3 anos)' })).toBeVisible();
    const sobra = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(sobra).toBeLessThanOrEqual(0);
  });
}

test('a faixa "Para começar" e o aviso vêm antes do Volume 1, e a ordem dos títulos não pula nível', async ({
  page,
}) => {
  await page.goto('./#/biblioteca');
  await expect(page.getByRole('heading', { name: 'Para começar (2 a 3 anos)' })).toBeVisible();
  const y = async (nome: string | RegExp) =>
    (await page.getByRole('heading', { name: nome }).boundingBox())!.y;
  const aviso = (await page
    .getByRole('note')
    .filter({ hasText: /pediatra/ })
    .boundingBox())!.y;
  const faixa = await y('Para começar (2 a 3 anos)');
  expect(aviso).toBeLessThan(faixa);
  expect(faixa).toBeLessThan(await y('Caderno de atividades · 2 anos'));
  expect(await y('Caderno de inglês · 2 anos')).toBeLessThan(await y('Volumes 1 a 8'));
  expect(await y('Volumes 1 a 8')).toBeLessThan(await y(/^Volume 1 /));
  const niveis = await page
    .getByRole('heading')
    .evaluateAll((hs) => hs.map((h) => Number(h.tagName.slice(1))));
  expect(niveis[0]).toBe(1);
  for (let i = 1; i < niveis.length; i++)
    expect(niveis[i]!).toBeLessThanOrEqual(niveis[i - 1]! + 1);
});

test('"ver aviso" leva o foco ao aviso sem mudar a rota nem o histórico', async ({ page }) => {
  await page.goto('./#/config');
  await page.getByRole('link', { name: 'Biblioteca' }).click();
  await expect(page.getByRole('heading', { name: 'Biblioteca' })).toBeVisible();
  const links = page.getByRole('link', { name: 'ver aviso de saúde' });
  await expect(links).toHaveCount(2);
  const aviso = page.locator('#aviso-saude');
  await expect(aviso).toHaveAttribute('role', 'note');
  const ultimo = links.nth(1);
  await ultimo.scrollIntoViewIfNeeded();
  await ultimo.click();
  await expect(aviso).toBeFocused();
  await expect(aviso).toBeInViewport();
  expect(page.url()).toMatch(/#\/biblioteca$/);
  await expect(page.getByRole('heading', { name: 'Biblioteca' })).toBeVisible();
  // Teclado, a partir de um cartão rolado, e uma segunda vez seguida.
  await links.first().focus();
  await page.keyboard.press('Enter');
  await expect(aviso).toBeFocused();
  expect(page.url()).toMatch(/#\/biblioteca$/);
  // Voltar sai da Biblioteca (o link não criou entrada no histórico).
  await page.goBack();
  await expect(page).toHaveURL(/#\/config$/);
});
