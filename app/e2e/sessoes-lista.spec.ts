import { expect, test, type Page } from '@playwright/test';
import type { Backup } from '../src/dados/repositorio';
import { semearComExemplo } from './dados-exemplo';

// Estória #142 (PRE-6): "Ver todas as sessões".
const HOSTS_PERMITIDOS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

/** A cópia de exemplo (3 sessões) mais 32 sessões em 4 meses, alternando as duas crianças. */
function com35(copia: Backup): Backup {
  const base = copia.sessoes[0]!;
  const extras = Array.from({ length: 32 }, (_, i) => {
    const mes = 5 + (i % 4); // junho a setembro de 2026
    return {
      ...base,
      id: `extra-${i}`,
      codigo: `S-${2000 + i}-X1`,
      criancaId: i % 2 === 0 ? 'exemplo-ana' : 'exemplo-theo',
      criadaEm: new Date(2026, mes, 1 + (i % 20), 12).toISOString(),
      registradaEm: i % 3 === 0 ? new Date(2026, mes, 2 + (i % 20), 12).toISOString() : undefined,
    };
  });
  const sessoes = [...copia.sessoes, ...extras].map((s) =>
    s.registradaEm === undefined ? { ...s, registradaEm: undefined } : s,
  );
  // JSON não leva `undefined`: some sozinho ao serializar.
  return { ...copia, sessoes };
}

async function abrirLista(page: Page) {
  await page.goto('./#/sessoes');
  await expect(page.getByRole('heading', { name: 'Todas as sessões', level: 1 })).toBeVisible();
}

test('35 sessões agrupadas por mês, filtro por criança e selos com texto', async ({ page }) => {
  await semearComExemplo(page, new Date(), com35);
  await page.getByRole('link', { name: 'Ver todas as sessões' }).click();
  await expect(page.locator('.sessoes-item')).toHaveCount(35);
  await expect(page.locator('#sessoes-contagem')).toHaveText('35 sessões');
  const meses = await page.locator('.sessoes-mes h2').allInnerTexts();
  expect(meses.length).toBeGreaterThanOrEqual(4);

  // Os selos têm texto (a cor nunca é o único sinal).
  await expect(page.locator('.selo-feita').first()).toContainText('Registrada ✓');
  await expect(page.locator('.selo-pronto').first()).toContainText('Falta registrar');

  await page.getByLabel('Criança').selectOption({ label: 'Theo' });
  const itens = page.locator('.sessoes-item');
  const total = await itens.count();
  expect(total).toBeGreaterThan(0);
  expect(total).toBeLessThan(35);
  for (const t of await itens.allInnerTexts()) expect(t).toContain('Theo');
  await page.getByLabel('Criança').selectOption({ label: 'Todas as crianças' });
  await expect(itens).toHaveCount(35);
});

test('tocar na sessão leva ao registro', async ({ page }) => {
  await semearComExemplo(page);
  await abrirLista(page);
  await page.locator('.sessoes-item a').first().click();
  await expect(page).toHaveURL(/#\/sessao\/[^/]+\/registrar/);
});

test('excluir: cancelar mantém; confirmar remove e continua fora depois de recarregar', async ({
  page,
}) => {
  await semearComExemplo(page);
  await abrirLista(page);
  await expect(page.locator('.sessoes-item')).toHaveCount(3);
  const primeiro = page.locator('.sessoes-item').first();
  const codigo = ((await primeiro.innerText()).match(/S-\d{4}-[A-Z]\d+/) ?? [''])[0]!;

  await primeiro.getByRole('button', { name: `Excluir a sessão ${codigo}` }).click();
  await page.getByRole('button', { name: 'Manter a sessão' }).click();
  await expect(page.locator('.sessoes-item')).toHaveCount(3);

  await primeiro.getByRole('button', { name: `Excluir a sessão ${codigo}` }).click();
  await page.getByRole('button', { name: 'Excluir a sessão', exact: true }).click();
  await expect(page.locator('.sessoes-item')).toHaveCount(2);
  await expect(page.locator('.sessoes-lista, #sessoes-lista')).not.toContainText(codigo);
  await page.reload();
  await expect(page.locator('.sessoes-item')).toHaveCount(2);
  await expect(page.locator('#sessoes-lista')).not.toContainText(codigo);
});

test('sem sessões: mensagem e caminho para preparar', async ({ page }) => {
  await semearComExemplo(page, new Date(), (c) => ({
    ...c,
    sessoes: [],
    historico: c.historico.filter((e) => !e.sessaoId),
  }));
  await abrirLista(page);
  await expect(page.getByText('Nenhuma sessão ainda.')).toBeVisible();
  await page.getByRole('link', { name: 'Preparar sessão' }).click();
  await expect(page).toHaveURL(/#\/sessao\/nova/);
});

test('em 390 px não rola na horizontal; só fala com o Google Fonts', async ({ page }) => {
  const hosts = new Set<string>();
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol.startsWith('http') && u.hostname !== 'localhost' && u.hostname !== '127.0.0.1')
      hosts.add(u.hostname);
  });
  await page.setViewportSize({ width: 390, height: 800 });
  await semearComExemplo(page, new Date(), com35);
  await abrirLista(page);
  const rola = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(rola).toBe(false);
  for (const h of hosts) expect(HOSTS_PERMITIDOS).toContain(h);
});
