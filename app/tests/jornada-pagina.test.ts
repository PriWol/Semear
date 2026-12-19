import { beforeEach, describe, expect, it } from 'vitest';
import { abrirRepositorio, type Repositorio } from '../src/dados/repositorio';
import type { Contexto } from '../src/ui/app';
import { paginaJornada } from '../src/pages/jornada';
import { AGORA, conteudoBase, crianca, familia, indiceBase } from './fabricas';
import { criarIndice } from '../src/domain/conteudo';

// #143 (TEL-2): a tela da jornada abre só a linha ativa; as outras mostram "Nome: X de Y".
let repo: Repositorio;
let n = 0;

const contexto = (idx = indiceBase()): Contexto => ({
  repo,
  idx,
  agora: () => AGORA,
  ir: () => undefined,
  atualizar: async () => undefined,
  avisar: () => undefined,
});

beforeEach(async () => {
  repo = await abrirRepositorio(`jornada-pagina-${++n}`);
  await repo.salvarFamilia(familia());
  await repo.salvarCrianca(crianca({ id: 'c1', nome: 'Ana', nascimento: '2021-03-15' }));
});

const renderizar = async (ctx = contexto(), params: Record<string, string> = {}) =>
  (await paginaJornada(ctx, { id: 'c1', ...params })).conteudo.valor;

const detalhes = (html: string) => [...html.matchAll(/<details\s+class="linha-detalhes"[^>]*>/g)];

describe('jornada: só a linha ativa vem aberta', () => {
  it('com uma só linha com marcos, ela vem aberta e há exatamente uma aberta', async () => {
    const html = await renderizar(contexto(), { d: 'LG' });
    const todas = detalhes(html);
    expect(todas.length).toBeGreaterThanOrEqual(1);
    expect(todas.filter((m) => /\sopen\b/.test(m[0])).length).toBe(1);
  });

  it('com duas linhas com marcos, só a que tem marco em desenvolvimento abre e a outra mostra o resumo', async () => {
    const idx = criarIndice(
      conteudoBase({
        dominios: conteudoBase().dominios.map((d) =>
          d.id === 'LG'
            ? {
                ...d,
                linhas: [
                  { id: 'LG.FON', nome: 'Fonológica', vertentes: null },
                  { id: 'LG.MEM', nome: 'Memorização', vertentes: null },
                ],
              }
            : d,
        ),
      }),
    );
    await repo.atualizarEstados('c1', {
      'LG.MEM.01': { estado: 'em-desenvolvimento', atualizadoEm: AGORA, origem: 'manual' },
    });
    const html = await renderizar(contexto(idx), { d: 'LG' });
    const todas = detalhes(html);
    expect(todas.length).toBe(2);
    const abertas = todas.filter((m) => /\sopen\b/.test(m[0]));
    expect(abertas.length).toBe(1);
    expect(abertas[0]![0]).toContain('data-linha="LG.MEM"');
    expect(html).toContain('Fonológica: 0 de 4 marcos consolidados');
  });

  it('o h2 do nome fica FORA do summary (navegação por títulos)', async () => {
    const html = await renderizar(contexto(), { d: 'LG' });
    expect(html).toMatch(/<h2>Fonológica<\/h2>/);
    expect(html).not.toMatch(/<summary[^>]*>(?:(?!<\/summary>)[\s\S])*<h2/);
  });

  it('nome de linha com HTML é escapado no resumo e no título', async () => {
    const idx = criarIndice(
      conteudoBase({
        dominios: conteudoBase().dominios.map((d) =>
          d.id === 'LG'
            ? {
                ...d,
                linhas: [{ id: 'LG.FON', nome: '<img src=x onerror=alert(1)>', vertentes: null }],
              }
            : d,
        ),
      }),
    );
    const html = await renderizar(contexto(idx), { d: 'LG' });
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;: 0 de 4 marcos consolidados');
  });

  it('linhas sem marcos continuam no bloco "em breve", sem resumo X de Y e sem sumir', async () => {
    const idx = criarIndice(
      conteudoBase({
        dominios: conteudoBase().dominios.map((d) =>
          d.id === 'LG'
            ? {
                ...d,
                linhas: [
                  { id: 'LG.FON', nome: 'Fonológica', vertentes: null },
                  { id: 'LG.VAZ', nome: 'Sem marcos', vertentes: null },
                ],
              }
            : d,
        ),
      }),
    );
    const html = await renderizar(contexto(idx), { d: 'LG' });
    expect(html).toContain('1 linha em breve');
    expect(html).toContain('Conteúdo desta linha em breve');
    expect(detalhes(html).length).toBe(1);
    expect(html).not.toContain('Sem marcos: ');
  });
});
