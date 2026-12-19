import { expect, type Locator, type Page } from '@playwright/test';

// #143 (TEL-2): na jornada só a linha ativa vem aberta; as demais mostram "Nome: X de Y". Os specs que mexem num
// marco passam por estes helpers, que abrem a linha do marco só quando ela está recolhida (na tela antiga, em que
// toda linha é um cartão aberto, não há o que abrir e o helper devolve o marco como está).

/** Abre a linha (`details.linha-detalhes`) que contém o locator, se estiver recolhida. Não fecha uma linha já aberta. */
async function abrirLinhaDe(page: Page, itemNaLinha: Locator): Promise<void> {
  const linha = page.locator('details.linha-detalhes', { has: itemNaLinha });
  if ((await linha.count()) === 0) return;
  const aberta = await linha.evaluate((el) => (el as HTMLDetailsElement).open);
  if (!aberta) await linha.locator('> summary').click();
  await expect(linha).toHaveAttribute('open', '');
}

/** O `li.marco` da jornada com a linha dele aberta. Espera o marco existir antes de abrir. */
export async function marcoNaJornada(page: Page, id: string): Promise<Locator> {
  const marco = page.locator(`li.marco[data-marco="${id}"]`);
  await expect(marco).toHaveCount(1);
  await abrirLinhaDe(page, marco);
  return marco;
}

/** Abre todas as linhas recolhidas do domínio na tela (para specs que comparam todos os marcos). */
export async function abrirTodasAsLinhas(page: Page): Promise<void> {
  await expect(page.locator('li.marco, details.linha-detalhes').first()).toBeAttached();
  const fechadas = page.locator('details.linha-detalhes:not([open]) > summary');
  while ((await fechadas.count()) > 0) await fechadas.first().click();
}
