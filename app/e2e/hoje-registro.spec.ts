import { escolherAtividade } from './proposta';
import { expect, test, type Page } from '@playwright/test';
import { copiaComCriancas, semearComCopia, semearComExemplo } from './dados-exemplo';
import { abrirTodasAsLinhas, marcoNaJornada } from './jornada';

// Estórias #142 e #143: "Hoje com X" no Início (D19), "Tudo foi bem" (D10), resumo e Desfazer (D20),
// próximo passo depois de cadastrar (D21), linhas "em breve" recolhidas e caixas próprias no lugar do confirm().

const HOSTS_PERMITIDOS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

const cartaoDeHoje = (page: Page) => page.locator('.crianca-cartao.hoje');

/** Gera uma sessão da Ana (a criança de hoje no exemplo) só com consciência fonológica. */
async function gerarSessaoDaAna(page: Page): Promise<string> {
  await cartaoDeHoje(page)
    .getByRole('link', { name: /^Mudar a sessão de Ana/ })
    .click();
  await page.getByRole('radio', { name: /Escolher linhas/ }).check();
  await page.getByRole('checkbox', { name: /Consciência fonológica/ }).check();
  await page.getByRole('button', { name: 'Sugerir atividades' }).click();
  await escolherAtividade(page, 'Caça às sílabas');
  await page.getByRole('button', { name: 'Gerar pacote' }).click();
  const titulo = page.getByRole('heading', { name: /Sessão S-/ });
  await expect(titulo).toBeVisible();
  return ((await titulo.innerText()).match(/S-\d{4}-[A-Z]\d+/) ?? [''])[0]!;
}

const grupoDoMarco = (page: Page, marco: string) =>
  // O código do marco fica só no title da legend (TEL-8); o nome acessível é o título.
  page.locator('fieldset.reg-marco').filter({ has: page.locator(`legend[title^="${marco}"]`) });

test.describe('Início: "Hoje com X" (D19)', () => {
  test('prepara e abre a sessão em 2 toques, com a prévia antes de imprimir', async ({ page }) => {
    await semearComExemplo(page);
    const hoje = cartaoDeHoje(page);
    await expect(hoje.getByRole('heading', { name: 'Hoje com Ana' })).toBeVisible();
    // A sugestão já vem pronta e nada foi guardado: as 3 sessões do exemplo continuam 3.
    await expect(hoje.locator('.hoje-sugestao li').first()).toBeVisible();
    await expect(page.locator('.lista-sessoes li')).toHaveCount(3);
    // "Registrar" continua à vista no mesmo cartão; as outras crianças ficam abaixo.
    await expect(hoje.getByRole('link', { name: 'Registrar sessão de Ana' })).toBeVisible();
    await expect(page.locator('.crianca-cartao').nth(1)).toContainText('Theo');

    // Toque 1: já cai na página da sessão, com a prévia. Toque 2 (imprimir) fica à vista.
    await hoje.getByRole('button', { name: 'Preparar sessão de hoje' }).click();
    await expect(page.getByRole('heading', { name: /Sessão S-/ })).toBeVisible();
    await expect(page.locator('#previa')).toBeVisible();
    await expect(page.getByRole('button', { name: /Imprimir/ })).toBeVisible();

    await page.getByRole('link', { name: 'Início' }).click();
    await expect(page.locator('.lista-sessoes li')).toHaveCount(4);
  });

  test('a criança de hoje é a da sessão mais recente, não a mais velha', async ({ page }) => {
    await semearComExemplo(page);
    await expect(cartaoDeHoje(page)).toContainText('Ana'); // a sessão mais recente do exemplo é da Ana
    // O Theo (mais velho) ganha uma sessão nova: passa a ser a criança de hoje.
    await page.getByRole('link', { name: 'Preparar sessão de Theo' }).click();
    await page.getByRole('button', { name: 'Sugerir atividades' }).click();
    await page.getByRole('button', { name: 'Gerar pacote' }).click();
    await expect(page.getByRole('heading', { name: /Sessão S-/ })).toBeVisible();
    await page.getByRole('link', { name: 'Início' }).click();
    await expect(cartaoDeHoje(page).getByRole('heading', { name: 'Hoje com Theo' })).toBeVisible();
    await expect(page.locator('.crianca-cartao').nth(1)).toContainText('Ana');
  });
});

test.describe('Registro rápido: "Tudo foi bem" (D10)', () => {
  test('só preenche "Em desenvolvimento" como sugestão: não salva sozinho e respeita o que já foi marcado', async ({
    page,
  }) => {
    await semearComExemplo(page);
    const codigo = await gerarSessaoDaAna(page);
    await page.getByRole('link', { name: 'Registrar', exact: true }).click();
    await expect(page.locator('#contador-marcos')).toContainText('0 de 2 marcos marcados');

    // Uma resposta da pessoa vale mais que a sugestão.
    await grupoDoMarco(page, 'LG.FON.04').getByLabel('Consolidado', { exact: true }).check();
    await page.getByRole('button', { name: 'Tudo foi bem' }).click();
    await expect(page.locator('#contador-marcos')).toContainText('2 de 2 marcos marcados');
    await expect(
      grupoDoMarco(page, 'LG.FON.04').getByLabel('Consolidado', { exact: true }),
    ).toBeChecked();
    await expect(grupoDoMarco(page, 'LG.FON.03').getByLabel('Em desenvolvimento')).toBeChecked();
    // Nunca "Consolidado" em silêncio: só o que a pessoa marcou.
    await expect(page.locator('fieldset.reg-marco input[value=consolidado]:checked')).toHaveCount(
      1,
    );
    await expect(page.locator('#ajuda-tudo-bem')).toContainText('Preenchi');

    // Nada foi salvo: sair sem "Salvar" deixa a sessão por registrar.
    await page.getByRole('link', { name: 'Cancelar' }).click();
    await expect(page.locator('.lista-sessoes li', { hasText: codigo })).not.toContainText(
      'Registrada ✓',
    );
  });

  test('sem nenhuma resposta, preenche todos e ainda dá para mudar cada um antes de salvar', async ({
    page,
  }) => {
    await semearComExemplo(page);
    await gerarSessaoDaAna(page);
    await page.getByRole('link', { name: 'Registrar', exact: true }).click();
    await page.getByRole('button', { name: 'Tudo foi bem' }).click();
    await expect(
      page.locator('fieldset.reg-marco input[value=em-desenvolvimento]:checked'),
    ).toHaveCount(2);
    await grupoDoMarco(page, 'LG.FON.03').getByLabel('Não observado', { exact: true }).check();
    await expect(page.locator('#contador-marcos')).toContainText('2 de 2 marcos marcados');
    await page.getByRole('button', { name: 'Salvar registro' }).click();
    await expect(page.getByRole('heading', { name: 'Sessão registrada' })).toBeVisible();
    await expect(page.locator('#resumo-observados')).toHaveText('2 marcos observados');
  });
});

test.describe('Resumo depois de registrar e Desfazer (D20)', () => {
  test('mostra "observados" (nunca "avançou"), não muda o estado e oferece Ver jornada e a próxima sessão', async ({
    page,
  }) => {
    await semearComExemplo(page);
    await gerarSessaoDaAna(page);
    await page.getByRole('link', { name: 'Registrar', exact: true }).click();
    await grupoDoMarco(page, 'LG.FON.04').getByLabel('Consolidado', { exact: true }).check();
    await page.getByRole('button', { name: 'Salvar registro' }).click();

    const resumo = page.locator('.resumo-registro');
    await expect(resumo.getByRole('heading', { name: 'Sessão registrada' })).toBeVisible();
    await expect(page.locator('#resumo-observados')).toHaveText('1 marco observado');
    await expect(resumo).not.toContainText(/avan/i);
    await expect(resumo).toContainText('O estado dos marcos na jornada não mudou');
    await expect(resumo.getByRole('link', { name: 'Preparar a próxima sessão' })).toBeVisible();

    await resumo.getByRole('link', { name: 'Ver jornada' }).click();
    await expect(
      (await marcoNaJornada(page, 'LG.FON.04')).getByRole('button', {
        name: /Em desenvolvimento/,
      }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  test('Desfazer dentro da janela devolve a sessão a "por registrar" e some o registro', async ({
    page,
  }) => {
    await semearComExemplo(page);
    const codigo = await gerarSessaoDaAna(page);
    await page.getByRole('link', { name: 'Registrar', exact: true }).click();
    await grupoDoMarco(page, 'LG.FON.04').getByLabel('Consolidado', { exact: true }).check();
    await page.getByRole('button', { name: 'Salvar registro' }).click();
    await expect(page.getByRole('heading', { name: 'Sessão registrada' })).toBeVisible();

    await page.getByRole('button', { name: /Desfazer este registro/ }).click();
    // Volta à ficha, sem nada marcado, e a sessão continua sem registro.
    await expect(page.getByRole('heading', { name: 'Como foi a sessão?' })).toBeVisible();
    await expect(page.locator('fieldset.reg-marco input[type=radio]:checked')).toHaveCount(0);
    await expect(page.locator('.reg-aviso')).toHaveCount(0);
    await page.getByRole('link', { name: 'Cancelar' }).click();
    await expect(page.locator('.lista-sessoes li', { hasText: codigo })).not.toContainText(
      'Registrada ✓',
    );
  });

  test('passados 10 s o Desfazer some e o registro vale', async ({ page }) => {
    await page.clock.install();
    await semearComExemplo(page);
    const codigo = await gerarSessaoDaAna(page);
    await page.getByRole('link', { name: 'Registrar', exact: true }).click();
    await grupoDoMarco(page, 'LG.FON.04').getByLabel('Consolidado', { exact: true }).check();
    await page.getByRole('button', { name: 'Salvar registro' }).click();
    await expect(page.getByRole('button', { name: /Desfazer este registro/ })).toBeVisible();
    await page.getByRole('button', { name: /Desfazer este registro/ }).focus();
    await page.clock.fastForward(11_000);
    await expect(page.getByRole('button', { name: /Desfazer este registro/ })).toHaveCount(0);
    // quem estava no botão não perde o foco: vai para o título, e o fim do prazo é anunciado
    await expect(page.locator('#titulo-resumo')).toBeFocused();
    await expect(page.locator('#aviso-texto')).toContainText('O prazo para desfazer terminou');
    await page.getByRole('link', { name: 'Voltar ao início' }).click();
    await expect(page.locator('.lista-sessoes li', { hasText: codigo })).toContainText(
      'Registrada ✓',
    );
  });
});

test.describe('Cadastro: próximo passo (D21)', () => {
  async function cadastrarBia(page: Page) {
    await semearComExemplo(page);
    await page.goto('./#/crianca/nova');
    await page.getByLabel('Nome').fill('Bia');
    await page.getByLabel('Data de nascimento').fill(`${new Date().getFullYear() - 5}-03-15`);
    await page.getByRole('button', { name: 'Salvar' }).click();
  }

  test('depois de salvar, "Pronto, Bia está cadastrada" com três caminhos', async ({ page }) => {
    await cadastrarBia(page);
    await expect(page.getByRole('heading', { name: 'Pronto, Bia está cadastrada' })).toBeVisible();
    const alturas = await page.evaluate(() => document.documentElement.scrollHeight);
    expect(alturas).toBeLessThan(1400); // curta: nada de jornada de 9.700 px
    await expect(page.getByRole('link', { name: 'Preparar a primeira sessão' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Onde Bia está hoje (10 min)' })).toHaveAttribute(
      'href',
      /#\/sondagem\//,
    );
    await expect(page.getByRole('link', { name: 'Ver jornada' })).toHaveAttribute(
      'href',
      /#\/jornada\//,
    );
    await page.getByRole('link', { name: 'Preparar a primeira sessão' }).click();
    await expect(page.getByRole('heading', { name: 'Preparar sessão' })).toBeVisible();
    await expect(page.locator('select[name=crianca]')).toHaveValue(/.+/);
    await expect(page.locator('select[name=crianca] option:checked')).toHaveText('Bia');
  });

  test('"Onde Bia está hoje" leva à sondagem', async ({ page }) => {
    await cadastrarBia(page);
    await page.getByRole('link', { name: 'Onde Bia está hoje (10 min)' }).click();
    await expect(page.getByRole('heading', { name: /Sondagem/ })).toBeVisible();
  });
});

test('jornada: as linhas "em breve" ficam recolhidas, com a contagem, e não são apagadas', async ({
  page,
}) => {
  await semearComExemplo(page);
  await page.goto('./#/jornada/exemplo-ana');
  const bloco = page.locator('details.linhas-em-breve');
  await expect(bloco).toHaveCount(1);
  await expect(bloco.locator('summary')).toHaveText(/^\s*\d+ linhas? em breve\s*$/);
  await expect(bloco).not.toHaveAttribute('open', '');
  const emBreve = bloco.locator('section.linha');
  expect(await emBreve.count()).toBeGreaterThan(0);
  await expect(emBreve.first()).toBeHidden();
  // Fora do bloco só ficam linhas com marcos.
  await expect(page.locator('section.linha:not(details.linhas-em-breve *)').first()).toBeVisible();
  await expect(
    page.locator('section.linha:not(details.linhas-em-breve *)', {
      hasText: 'em breve',
    }),
  ).toHaveCount(0);
  await bloco.locator('summary').click();
  await expect(emBreve.first()).toBeVisible();
  await expect(emBreve.first()).toContainText('Conteúdo desta linha em breve');
});

test('Remover criança: caixa própria com "Guardar uma cópia antes", sem confirm() nativo', async ({
  page,
}) => {
  const nativos: string[] = [];
  page.on('dialog', (d) => {
    nativos.push(d.message());
    void d.dismiss();
  });
  await semearComExemplo(page);
  await page.getByRole('link', { name: 'Editar Theo', exact: true }).click();
  await page.getByRole('button', { name: 'Remover criança' }).click();
  const caixa = page.getByRole('dialog', { name: 'Remover Theo?' });
  await expect(caixa).toBeVisible();
  await expect(caixa).toContainText('Isso não pode ser desfeito');

  // Guardar a cópia mantém a caixa aberta.
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    caixa.getByRole('button', { name: 'Guardar uma cópia antes' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^semear-backup-\d{4}-\d{2}-\d{2}\.json$/);
  await expect(caixa).toContainText('Cópia guardada');

  // "Manter" não remove nada.
  await caixa.getByRole('button', { name: 'Manter Theo' }).click();
  await expect(caixa).toHaveCount(0);
  await page.goto('./#/');
  await expect(page.locator('.crianca-cartao')).toHaveCount(2);

  // Remover de verdade.
  await page.getByRole('link', { name: 'Editar Theo', exact: true }).click();
  await page.getByRole('button', { name: 'Remover criança' }).click();
  await page
    .getByRole('dialog', { name: 'Remover Theo?' })
    .getByRole('button', { name: 'Remover Theo' })
    .click();
  await expect(page.getByRole('heading', { name: 'Olá, Marina!' })).toBeVisible();
  await expect(page.locator('.crianca-cartao')).toHaveCount(1);
  expect(nativos).toEqual([]);
});

for (const largura of [320, 390]) {
  test(`${largura} px: Início, registro, resumo e próximo passo sem rolagem lateral e sem rede externa`, async ({
    page,
  }) => {
    const externos: string[] = [];
    page.on('request', (r) => {
      const url = new URL(r.url());
      const interno =
        url.origin === 'http://localhost:4173' || ['data:', 'blob:'].includes(url.protocol);
      if (!interno && !HOSTS_PERMITIDOS.includes(url.hostname)) externos.push(r.url());
    });
    await page.setViewportSize({ width: largura, height: 800 });
    const semRolagem = async (tela: string) => {
      const [rolagem, visivel] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ]);
      expect(rolagem, `${tela} em ${largura} px`).toBeLessThanOrEqual(visivel!);
    };

    await semearComExemplo(page);
    await semRolagem('Início');
    await gerarSessaoDaAna(page);
    await page.getByRole('link', { name: 'Registrar', exact: true }).click();
    await page.getByRole('button', { name: 'Tudo foi bem' }).click();
    await semRolagem('Registro');
    await page.getByRole('button', { name: 'Salvar registro' }).click();
    await expect(page.getByRole('heading', { name: 'Sessão registrada' })).toBeVisible();
    await semRolagem('Resumo');

    await page.goto('./#/crianca/nova');
    await page.getByLabel('Nome').fill('Bia');
    await page.getByLabel('Data de nascimento').fill(`${new Date().getFullYear() - 5}-03-15`);
    await page.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByRole('heading', { name: 'Pronto, Bia está cadastrada' })).toBeVisible();
    await semRolagem('Próximo passo');
    await page.getByRole('link', { name: 'Ver jornada' }).click();
    await semRolagem('Jornada');
    expect(externos).toEqual([]);
  });
}

// Estória #174: caminhos do Desfazer e do "Hoje com X" que ficaram sem teste depois da #165.
test.describe('Desfazer: bordas (#174)', () => {
  const botaoDesfazer = (page: Page) =>
    page.getByRole('button', { name: /Desfazer este registro/ });
  const avisoDeFalha = (page: Page) =>
    page.locator('#aviso-texto', { hasText: 'Não foi possível desfazer' });

  /** Gera a sessão da Ana, marca LG.FON.04 e salva; termina no resumo. */
  async function registrarAna(page: Page, resposta = 'Consolidado'): Promise<string> {
    const codigo = await gerarSessaoDaAna(page);
    await page.getByRole('link', { name: 'Registrar', exact: true }).click();
    await grupoDoMarco(page, 'LG.FON.04').getByLabel(resposta, { exact: true }).check();
    await page.getByRole('button', { name: 'Salvar registro' }).click();
    await expect(page.getByRole('heading', { name: 'Sessão registrada' })).toBeVisible();
    return codigo;
  }

  /** Marcos que a jornada da Ana mostra como marcados (aria-pressed), por marco. */
  async function estadosNaJornada(page: Page): Promise<string[]> {
    await page.goto('./#/jornada/exemplo-ana');
    await marcoNaJornada(page, 'LG.FON.04');
    await abrirTodasAsLinhas(page);
    return page.locator('li.marco').evaluateAll((itens) =>
      itens.map((li) => {
        const marcados = [...li.querySelectorAll('button[aria-pressed="true"]')];
        return `${li.getAttribute('data-marco')}: ${marcados.map((b) => b.textContent?.trim()).join(',')}`;
      }),
    );
  }

  test('clique tardio: o toque depois dos 10 s é recusado mesmo com o botão ainda na tela', async ({
    page,
  }) => {
    await page.clock.install();
    await semearComExemplo(page);
    const codigo = await registrarAna(page);
    await expect(botaoDesfazer(page)).toBeVisible();
    // Congela os temporizadores (a contagem não tira o botão) e só então adianta a data do aparelho.
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.clock.setSystemTime(new Date(Date.now() + 11_000));
    await expect(botaoDesfazer(page)).toBeVisible();
    await botaoDesfazer(page).click();
    await expect(avisoDeFalha(page)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Sessão registrada' })).toBeVisible();
    await expect(page.locator('#resumo-observados')).toHaveText('1 marco observado');
    await page.getByRole('link', { name: 'Voltar ao início' }).click();
    await expect(page.locator('.lista-sessoes li', { hasText: codigo })).toContainText(
      'Registrada ✓',
    );
  });

  test('o repositório recusa quando outra aba registrou de novo: nada é apagado', async ({
    page,
    context,
  }) => {
    await semearComExemplo(page);
    const codigo = await registrarAna(page);
    const urlDoResumo = page.url();

    // Aba B: a mesma sessão é registrada de novo (muda registradaEm) enquanto a aba A segue no resumo.
    const abaB = await context.newPage();
    await abaB.goto(urlDoResumo.replace('/registrada', '/registrar'));
    await grupoDoMarco(abaB, 'LG.FON.04').getByLabel('Em desenvolvimento').check();
    await abaB.getByRole('button', { name: 'Salvar alterações' }).click();
    await abaB.getByRole('button', { name: 'Substituir o registro' }).click();
    await expect(abaB.getByRole('heading', { name: 'Sessão registrada' })).toBeVisible();
    await abaB.close();

    await expect(botaoDesfazer(page)).toBeVisible(); // ainda dentro dos 10 s
    await botaoDesfazer(page).click();
    await expect(avisoDeFalha(page)).toBeVisible();
    await expect(page.locator('#aviso-texto')).not.toContainText('Registro desfeito');
    await expect(page.getByRole('heading', { name: 'Sessão registrada' })).toBeVisible();
    await page.getByRole('link', { name: 'Voltar ao início' }).click();
    await expect(page.locator('.lista-sessoes li', { hasText: codigo })).toContainText(
      'Registrada ✓',
    );
  });

  test('substituir o registro e desfazer devolve a ficha ao 1º registro, sem mudar o estado do marco', async ({
    page,
  }) => {
    await semearComExemplo(page);
    const antes = await estadosNaJornada(page);
    await page.goto('./');
    const codigo = await registrarAna(page, 'Em desenvolvimento');
    const urlDoResumo = page.url();

    // 2º registro: troca a resposta e confirma "Substituir o registro".
    await page.goto(urlDoResumo.replace('/registrada', '/registrar'));
    await grupoDoMarco(page, 'LG.FON.04').getByLabel('Consolidado', { exact: true }).check();
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await page.getByRole('button', { name: 'Substituir o registro' }).click();
    await expect(page.getByRole('heading', { name: 'Sessão registrada' })).toBeVisible();

    await botaoDesfazer(page).click();
    // Volta à ficha com a resposta do 1º registro marcada, e a sessão segue "Registrada ✓".
    await expect(page.getByRole('heading', { name: 'Como foi a sessão?' })).toBeVisible();
    await expect(grupoDoMarco(page, 'LG.FON.04').getByLabel('Em desenvolvimento')).toBeChecked();
    await page.getByRole('link', { name: 'Cancelar' }).click();
    await expect(page.locator('.lista-sessoes li', { hasText: codigo })).toContainText(
      'Registrada ✓',
    );
    // Registrar, substituir e desfazer nunca mexem no estado do marco (ADR 0030).
    expect(await estadosNaJornada(page)).toEqual(antes);
  });

  test('recarregar o resumo: a página abre, sem Desfazer, e o registro vale', async ({ page }) => {
    const erros: string[] = [];
    page.on('pageerror', (e) => erros.push(e.message));
    await semearComExemplo(page);
    const antes = await estadosNaJornada(page);
    await page.goto('./');
    const codigo = await registrarAna(page);
    await expect(botaoDesfazer(page)).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Sessão registrada' })).toBeVisible();
    await expect(page.locator('#resumo-observados')).toHaveText('1 marco observado');
    await expect(botaoDesfazer(page)).toHaveCount(0);
    await page.getByRole('link', { name: 'Voltar ao início' }).click();
    await expect(page.locator('.lista-sessoes li', { hasText: codigo })).toContainText(
      'Registrada ✓',
    );
    expect(await estadosNaJornada(page)).toEqual(antes);
    expect(erros).toEqual([]);
  });
});

test.describe('"Hoje com X": sem sessões e nas pontas da faixa (#174)', () => {
  const nascimentoHa = (anos: number) => `${new Date().getFullYear() - anos}-01-01`;
  const filha = (id: string, nome: string, anos: number) => ({
    id,
    nome,
    nascimento: nascimentoHa(anos),
    letra: null,
    trilhas: [],
  });

  test('sem nenhuma sessão, a primeira criança é a de hoje e o botão já a prepara', async ({
    page,
  }) => {
    const agora = new Date();
    await semearComCopia(page, await copiaComCriancas(agora, [filha('so-uma', 'Lia', 5)], []));
    const hoje = cartaoDeHoje(page);
    await expect(hoje.getByRole('heading', { name: 'Hoje com Lia' })).toBeVisible();
    await expect(page.locator('.lista-sessoes li')).toHaveCount(0);
    await hoje.getByRole('button', { name: 'Preparar sessão de hoje' }).click();
    await expect(page.getByRole('heading', { name: /Sessão S-/ })).toBeVisible();
    await expect(page.locator('#previa')).toBeVisible();
  });

  for (const idade of [2, 8]) {
    for (const largura of [320, 390]) {
      test(`criança de ${idade} anos em ${largura} px: sugestão da idade e sem rolagem lateral`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: largura, height: 800 });
        const agora = new Date();
        const sessao = {
          id: 's-ponta',
          codigo: 'S-0101-A1',
          criancaId: 'ponta',
          criadaEm: agora.toISOString(),
          duracaoMin: 40,
          foco: 'equilibrado' as const,
          atividadeIds: [],
          livroId: null,
        };
        await semearComCopia(
          page,
          await copiaComCriancas(agora, [filha('ponta', 'Zeca', idade)], [sessao]),
        );
        const hoje = cartaoDeHoje(page);
        await expect(hoje.getByRole('heading', { name: 'Hoje com Zeca' })).toBeVisible();
        await expect(hoje).toContainText(`${idade} anos`);
        // Com conteúdo para a faixa, a sugestão vem pronta; sem ele, sobra só "Preparar sessão" (sem lista vazia).
        const sugestoes = await hoje.locator('.hoje-sugestao li').count();
        if (sugestoes > 0) {
          await expect(hoje.getByRole('button', { name: 'Preparar sessão de hoje' })).toBeVisible();
        } else {
          await expect(hoje.locator('.hoje-sugestao')).toHaveCount(0);
          await expect(hoje.getByRole('link', { name: 'Preparar sessão de Zeca' })).toBeVisible();
        }
        const [rolagem, visivel] = await page.evaluate(() => [
          document.documentElement.scrollWidth,
          document.documentElement.clientWidth,
        ]);
        expect(rolagem).toBeLessThanOrEqual(visivel!);
      });
    }
  }
});
