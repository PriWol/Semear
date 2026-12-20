import { expect, test, type Page } from '@playwright/test';
import type { Backup } from '../src/dados/repositorio';
import { copiaComCriancas, semearComCopia, semearComExemplo } from './dados-exemplo';
import { abrirFiltros } from './filtros';

// #240: selo "Inédita"/"Feita Nx", filtro Situação e "Marcar como feita" (com data e desfazer).
// Relógio fixo e família de exemplo (Ana de 5 anos, Theo de 7); nada depende do dia em que o teste roda.
const HOJE = new Date(2026, 11, 8, 10);
const X = 'atv-caca-silabas';
const Y = 'atv-feira-numeros';

/** A cópia de exemplo sem sessões nem observações, mais uma sessão registrada da Ana na atividade X em 12/11. */
function comAnaTendoFeitoX(copia: Backup): Backup {
  const base = copia.sessoes[0]!;
  const feita = {
    ...base,
    id: 'feita-x',
    codigo: 'S-1112-A1',
    criancaId: 'exemplo-ana',
    atividadeIds: [X],
    tipo: 'avulsa' as const,
    criadaEm: new Date(2026, 10, 12, 12).toISOString(),
    registradaEm: new Date(2026, 10, 12, 13).toISOString(),
  };
  return { ...copia, sessoes: [feita], historico: [] };
}

async function abrirAtividades(page: Page, busca: string) {
  await page.getByRole('link', { name: 'Atividades', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Atividades', level: 1 })).toBeVisible();
  await page.getByRole('searchbox').fill(busca);
}

const cartao = (page: Page, id: string) => page.locator(`[data-atividade="${id}"]`);

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(HOJE);
});

test('selo e filtro com sessão registrada; trocar de criança muda os dois', async ({ page }) => {
  await semearComExemplo(page, HOJE, comAnaTendoFeitoX);
  await abrirAtividades(page, 'caca as silabas: comeca igual');
  // a lista abre na criança mais velha (Theo); a Ana é escolhida em "Para quem imprimir"
  await abrirFiltros(page);
  await page.getByLabel('Para quem imprimir').selectOption({ label: 'Ana' });
  await expect(cartao(page, X).locator('.selo-situacao')).toHaveText('✓ Feita 1x, última em 12/11');
  const situacao = page.getByRole('combobox', { name: 'Situação' });
  await situacao.selectOption('feitas');
  await expect(page.getByText(/^Filtros \(1\)$/)).toBeVisible();
  await expect(cartao(page, X)).toBeVisible();
  await situacao.selectOption('ineditas');
  await expect(cartao(page, X)).toHaveCount(0);
  await expect(page.getByText('Nenhuma inédita: Ana já fez todas estas.')).toBeVisible();

  // Theo nunca fez: a mesma atividade é inédita para ele (por criança, CA 3)
  await page.getByLabel('Para quem imprimir').selectOption({ label: 'Theo' });
  await expect(cartao(page, X).locator('.selo-situacao')).toHaveText('Inédita');
  await situacao.selectOption('feitas');
  await expect(cartao(page, X)).toHaveCount(0);

  // "Limpar filtros" volta a Todas
  await page.getByRole('button', { name: 'Limpar filtros' }).first().click();
  await expect(situacao).toHaveValue('todas');
});

test('sessão só planejada (sem registro) não conta como feita', async ({ page }) => {
  await semearComExemplo(page, HOJE, (copia) => {
    const c = comAnaTendoFeitoX(copia);
    return { ...c, sessoes: c.sessoes.map((s) => ({ ...s, registradaEm: undefined })) };
  });
  await abrirAtividades(page, 'silabas');
  await expect(cartao(page, X).locator('.selo-situacao')).toHaveText('Inédita');
});

test('sem criança cadastrada: Situação desabilitada, sem selo e sem marcar', async ({ page }) => {
  await semearComCopia(page, await copiaComCriancas(HOJE, [], []));
  await abrirAtividades(page, 'silabas');
  await abrirFiltros(page);
  await expect(page.getByRole('combobox', { name: 'Situação' })).toBeDisabled();
  await expect(page.getByText('Escolha uma criança para ver inéditas e já feitas.')).toBeVisible();
  await expect(cartao(page, X)).toBeVisible();
  await expect(cartao(page, X).locator('.selo-situacao')).toHaveCount(0);
  await expect(cartao(page, X).getByRole('button', { name: 'Marcar como feita' })).toBeDisabled();
  // os demais filtros seguem funcionando
  await page.getByLabel('Duração').selectOption('60');
  await expect(cartao(page, X)).toBeVisible();
});

test('marcar com data passada, duas datas, erro de data, desfazer e zero rede nova', async ({
  page,
}) => {
  const externas: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    const permitido = /^(localhost|127\.0\.0\.1)(:|$)|^fonts\.(googleapis|gstatic)\.com$/;
    if (u.protocol.startsWith('http') && !permitido.test(u.host)) externas.push(r.url());
  });
  await semearComExemplo(page, HOJE, comAnaTendoFeitoX);
  await abrirAtividades(page, 'feira');
  const card = cartao(page, Y);
  await expect(card.locator('.selo-situacao')).toHaveText('Inédita');

  // abre a folha: foco no campo de data, hoje como valor inicial
  const marcar = card.getByRole('button', { name: 'Marcar como feita' });
  expect((await marcar.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  await marcar.click();
  const dialogo = page.getByRole('dialog', { name: 'Marcar como feita' });
  const data = dialogo.getByLabel('Data em que foi feita');
  await expect(data).toBeFocused();
  await expect(data).toHaveValue('2026-12-08');

  // data futura e vazia: erro em alert, nada gravado, folha aberta
  await data.fill('2026-12-09');
  await dialogo.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialogo.getByRole('alert')).toHaveText('A data não pode ser no futuro.');
  await expect(data).toHaveAttribute('aria-invalid', 'true');
  await data.fill('');
  await dialogo.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialogo.getByRole('alert')).toHaveText('Escolha a data em que foi feita.');
  await expect(dialogo).toBeVisible();

  // data passada: grava, fecha e o foco volta ao botão do cartão
  await data.fill('2026-11-12');
  await dialogo.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialogo).toBeHidden();
  await expect(card.locator('.selo-situacao')).toHaveText('✓ Feita 1x, última em 12/11');
  await expect(card.getByRole('button', { name: 'Marcar como feita' })).toBeFocused();

  // segunda data: "Feita 2x, última em 20/11", e a folha lista as duas
  await card.getByRole('button', { name: 'Marcar como feita' }).click();
  await data.fill('2026-11-20');
  await dialogo.getByRole('button', { name: 'Salvar' }).click();
  await expect(card.locator('.selo-situacao')).toHaveText('✓ Feita 2x, última em 20/11');
  await card.getByRole('button', { name: 'Marcar como feita' }).click();
  await expect(dialogo.locator('.datas-feitas > li')).toHaveText([/20\/11\/2026/, /12\/11\/2026/]);

  // desfazer pede confirmação (sem confirm do navegador); "Manter" não muda nada
  page.on('dialog', () => {
    throw new Error('window.confirm não deve ser usado');
  });
  await dialogo.getByRole('button', { name: /Desfazer o registro de 20\/11\/2026/ }).click();
  await expect(dialogo.getByText('Apagar este registro de 20/11/2026?')).toBeVisible();
  await expect(dialogo.getByRole('button', { name: 'Manter' })).toBeFocused();
  await dialogo.getByRole('button', { name: 'Manter' }).click();
  await expect(dialogo.getByText('Apagar este registro')).toHaveCount(0);

  // Esc na confirmação só volta atrás
  await dialogo.getByRole('button', { name: /Desfazer o registro de 20\/11\/2026/ }).click();
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeVisible();
  await expect(dialogo.getByText('Apagar este registro')).toHaveCount(0);

  // "Apagar" remove só esse registro
  await dialogo.getByRole('button', { name: /Desfazer o registro de 20\/11\/2026/ }).click();
  await dialogo.getByRole('button', { name: 'Apagar' }).click();
  await expect(dialogo.getByRole('status')).toHaveText('Registro apagado');
  await expect(card.locator('.selo-situacao')).toHaveText('✓ Feita 1x, última em 12/11');
  await dialogo.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialogo).toBeHidden();

  // a sessão marcada aparece no histórico, no mês certo
  await page.goto('./#/sessoes');
  await expect(page.getByRole('heading', { name: 'Todas as sessões', level: 1 })).toBeVisible();
  await expect(page.locator('.sessoes-mes h2').filter({ hasText: /novembro/i })).toBeVisible();

  expect(externas).toEqual([]);
});

test('marcar sai de Inéditas e entra em Já feitas; o cartão sai da lista e o foco vai à contagem', async ({
  page,
}) => {
  await semearComExemplo(page, HOJE, comAnaTendoFeitoX);
  await abrirAtividades(page, 'feira');
  await abrirFiltros(page);
  await page.getByRole('combobox', { name: 'Situação' }).selectOption('ineditas');
  await expect(cartao(page, Y)).toBeVisible();

  await cartao(page, Y).getByRole('button', { name: 'Marcar como feita' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Marcar como feita' });
  await dialogo.getByLabel('Data em que foi feita').fill('2026-11-12');
  await dialogo.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialogo).toBeHidden();
  await expect(cartao(page, Y)).toHaveCount(0);
  await expect(page.locator('#contagem-atividades')).toBeFocused();

  await page.getByRole('combobox', { name: 'Situação' }).selectOption('feitas');
  await expect(cartao(page, Y)).toBeVisible();
});

test('Esc fecha a folha sem gravar', async ({ page }) => {
  await semearComExemplo(page, HOJE, comAnaTendoFeitoX);
  await abrirAtividades(page, 'feira');
  await cartao(page, Y).getByRole('button', { name: 'Marcar como feita' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(cartao(page, Y).locator('.selo-situacao')).toHaveText('Inédita');
  await expect(cartao(page, Y).getByRole('button', { name: 'Marcar como feita' })).toBeFocused();
});

for (const largura of [320, 360, 1024]) {
  test(`lista com selos e folha aberta sem rolagem lateral em ${largura}px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await semearComExemplo(page, HOJE, comAnaTendoFeitoX);
    await abrirAtividades(page, 'silabas');
    const sobra = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
    expect(await sobra()).toBeLessThanOrEqual(0);
    await cartao(page, X).getByRole('button', { name: 'Marcar como feita' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await sobra()).toBeLessThanOrEqual(0);
  });
}

// QA (20/12): o filtro "Para repetir" só tinha teste unitário. Feita há 3 meses ou mais entra; há menos, não.
function feitaEm(dia: Date) {
  return (copia: Backup): Backup => {
    const c = comAnaTendoFeitoX(copia);
    const quando = dia.toISOString();
    return {
      ...c,
      sessoes: c.sessoes.map((s) => ({ ...s, criadaEm: quando, registradaEm: quando })),
    };
  };
}

async function situacaoDaAna(page: Page) {
  await abrirAtividades(page, 'caca as silabas: comeca igual');
  await abrirFiltros(page);
  await page.getByLabel('Para quem imprimir').selectOption({ label: 'Ana' });
  return page.getByRole('combobox', { name: 'Situação' });
}

test('"Para repetir": feita há mais de 3 meses entra, pelo atalho do vazio de "Inéditas"', async ({
  page,
}) => {
  await semearComExemplo(page, HOJE, feitaEm(new Date(2026, 8, 1, 12)));
  const situacao = await situacaoDaAna(page);
  await situacao.selectOption('ineditas');
  await page.getByRole('button', { name: 'Ver para repetir' }).click();
  await expect(situacao).toHaveValue('repetir');
  await expect(cartao(page, X)).toBeVisible();
  await expect(cartao(page, X).locator('.selo-situacao')).toHaveText('✓ Feita 1x, última em 01/09');
});

test('"Para repetir": feita há menos de 3 meses não entra', async ({ page }) => {
  await semearComExemplo(page, HOJE, comAnaTendoFeitoX);
  const situacao = await situacaoDaAna(page);
  await situacao.selectOption('repetir');
  await expect(cartao(page, X)).toHaveCount(0);
  await situacao.selectOption('feitas');
  await expect(cartao(page, X)).toBeVisible();
});

// Dev B (20/12): a folha reaproveitava a data digitada na abertura anterior.
test('reabrir "Marcar como feita" volta para a data de hoje', async ({ page }) => {
  await semearComExemplo(page, HOJE, comAnaTendoFeitoX);
  await abrirAtividades(page, 'feira');
  const marcar = cartao(page, Y).getByRole('button', { name: 'Marcar como feita' });
  await marcar.click();
  const dialogo = page.getByRole('dialog', { name: 'Marcar como feita' });
  await dialogo.getByLabel('Data em que foi feita').fill('2026-11-20');
  await dialogo.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialogo).toBeHidden();
  await marcar.click();
  await expect(dialogo.getByLabel('Data em que foi feita')).toHaveValue('2026-12-08');
});

// Dev B (20/12): dois toques rápidos em Salvar gravavam duas sessões.
test('duplo clique em Salvar grava uma só vez', async ({ page }) => {
  await semearComExemplo(page, HOJE, comAnaTendoFeitoX);
  await abrirAtividades(page, 'feira');
  await cartao(page, Y).getByRole('button', { name: 'Marcar como feita' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Marcar como feita' });
  await dialogo.getByRole('button', { name: 'Salvar' }).dblclick();
  await expect(dialogo).toBeHidden();
  await expect(cartao(page, Y).locator('.selo-situacao')).toHaveText('✓ Feita 1x, última em 08/12');
});
