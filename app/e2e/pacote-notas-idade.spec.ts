import { expect, test } from '@playwright/test';
import { createServer } from 'vite';
import type { EntradaPacote } from '../src/pacote/gerar';
import type { Atividade, Sessao } from '../src/domain/tipos';
import { AGORA, atividade, crianca, familia } from '../tests/fabricas';

// #166 (Estória A, S2-5): a nota de idade aparece no roteiro impresso só nas atividades fora da faixa,
// e não faz a nota ser cortada entre folhas. Atividades semeadas (não dependem do conteúdo real).

test.skip(({ browserName }) => browserName !== 'chromium', 'emulação de impressão só no Chromium');

const AJ = { dificil: 'Use só duas peças.', facil: 'Acrescente uma regra nova.' };
const atividades: Atividade[] = [
  atividade('dentro', [], { titulo: 'Dentro da faixa', idade: [4, 8], ajustes: AJ }),
  atividade('um-ano', [], { titulo: 'Um ano acima', idade: [6, 8], ajustes: AJ }),
  atividade('dois-anos', [], { titulo: 'Dois anos acima', idade: [7, 8] }),
];

async function gerarHtml(): Promise<string> {
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });
  try {
    const { gerarPacote } = (await vite.ssrLoadModule('/src/pacote/gerar.ts')) as {
      gerarPacote: (e: EntradaPacote) => string;
    };
    const sessao: Sessao = {
      id: 's1',
      codigo: 'S-1014-A1',
      criancaId: 'c1',
      criadaEm: AGORA,
      duracaoMin: 60,
      foco: 'equilibrado',
      atividadeIds: atividades.map((a) => a.id),
      livroId: null,
    };
    return gerarPacote({
      sessao,
      familia: familia(),
      crianca: crianca(),
      idade: 5,
      letra: 'script',
      atividades,
      livro: null,
      marco: () => undefined,
    });
  } finally {
    await vite.close();
  }
}

for (const largura of [390, 1280]) {
  test(`E1 (${largura}px): a nota só aparece nas atividades fora da faixa`, async ({ browser }) => {
    const pagina = await (
      await browser.newContext({ viewport: { width: largura, height: 800 } })
    ).newPage();
    await pagina.setContent(await gerarHtml());
    const blocos = pagina.locator('.pagina.educador > div:has(h1)');
    await expect(blocos).toHaveCount(3);
    await expect(blocos.nth(0).locator('.aviso-idade')).toHaveCount(0);
    await expect(blocos.nth(1).locator('.aviso-idade')).toContainText(
      'Versão mais simples: Use só duas peças.',
    );
    await expect(blocos.nth(2).locator('.aviso-idade')).toContainText(
      'Pouco comum para esta idade',
    );
  });
}

test('E2: na impressão a nota nunca é partida entre folhas A4', async ({ browser }) => {
  const pagina = await (await browser.newContext()).newPage();
  await pagina.setContent(await gerarHtml());
  await pagina.emulateMedia({ media: 'print' });
  const regra = await pagina.evaluate(() => {
    const el = document.querySelector('.educador .aviso-idade');
    return el ? getComputedStyle(el).breakInside : null;
  });
  expect(regra).toBe('avoid');
});
