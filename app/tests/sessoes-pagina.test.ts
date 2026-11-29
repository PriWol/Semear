import { beforeEach, describe, expect, it } from 'vitest';
import { abrirRepositorio, type Repositorio } from '../src/dados/repositorio';
import type { Contexto } from '../src/ui/app';
import { paginaSessoes } from '../src/pages/sessoes';
import { ROTULO_FALTA_REGISTRAR, ROTULO_FEITA } from '../src/ui/rotulos';
import type { Sessao } from '../src/domain/tipos';
import { AGORA, crianca, familia, indiceBase } from './fabricas';

const idx = indiceBase();
let repo: Repositorio;
let n = 0;

const sessao = (
  id: string,
  dia: number,
  criancaId: string,
  extra: Partial<Sessao> = {},
): Sessao => ({
  id,
  codigo: `S-10${String(dia).padStart(2, '0')}-A1`,
  criancaId,
  criadaEm: new Date(2026, 9, dia, 12).toISOString(),
  duracaoMin: 40,
  foco: 'equilibrado',
  atividadeIds: ['atv-fon-1'],
  livroId: null,
  ...extra,
});

const ctx = (): Contexto => ({
  repo,
  idx,
  agora: () => AGORA,
  ir: () => undefined,
  atualizar: async () => undefined,
  avisar: () => undefined,
});

beforeEach(async () => {
  repo = await abrirRepositorio(`sessoes-${++n}`);
  await repo.salvarFamilia(familia());
  await repo.salvarCrianca(crianca({ id: 'c1', nome: 'Ana' }));
  await repo.salvarCrianca(crianca({ id: 'c2', nome: 'Theo' }));
});

describe('tela "Todas as sessões" (#142)', () => {
  it('agrupa por mês, mostra os dois selos com texto e o Excluir fora do link', async () => {
    await repo.salvarSessao(sessao('s1', 5, 'c1', { registradaEm: AGORA }));
    await repo.salvarSessao(sessao('s2', 6, 'c2'));
    const h = (await paginaSessoes(ctx(), {})).conteudo.valor;
    expect(h).toContain('<h1');
    expect(h).toContain('outubro de 2026');
    expect(h).toContain('2 sessões');
    expect(h).toContain(`<span class="selo-feita">${ROTULO_FEITA}</span>`);
    expect(h).toContain(ROTULO_FALTA_REGISTRAR);
    expect(h).toContain('href="#/sessao/s1/registrar"');
    expect(h).toContain('aria-label="Excluir a sessão S-1005-A1"');
    expect(h).not.toMatch(/<a [^>]*>(?:(?!<\/a>)[^])*<button/); // botão nunca dentro de link
  });

  it('?crianca=ID abre filtrado; id desconhecido volta a todas', async () => {
    await repo.salvarSessao(sessao('s1', 5, 'c1'));
    await repo.salvarSessao(sessao('s2', 6, 'c2'));
    const filtrada = (await paginaSessoes(ctx(), { crianca: 'c2' })).conteudo.valor;
    expect(filtrada).toContain('1 sessão<');
    expect(filtrada).toContain('S-1006-A1');
    expect(filtrada).not.toContain('S-1005-A1');
    const todas = (await paginaSessoes(ctx(), { crianca: 'xx' })).conteudo.valor;
    expect(todas).toContain('2 sessões');
  });

  it('criança sem sessões mostra mensagem e caminho para preparar uma', async () => {
    await repo.salvarSessao(sessao('s1', 5, 'c1'));
    const h = (await paginaSessoes(ctx(), { crianca: 'c2' })).conteudo.valor;
    expect(h).toContain('Theo ainda não tem sessões.');
    expect(h).toContain('href="#/sessao/nova?crianca=c2"');
  });

  it('sem nenhuma sessão, mensagem vazia com "Preparar sessão"', async () => {
    const h = (await paginaSessoes(ctx(), {})).conteudo.valor;
    expect(h).toContain('Nenhuma sessão ainda.');
    expect(h).toContain('href="#/sessao/nova"');
    expect(h).not.toContain('filtro-crianca');
  });

  it('escapa nome da criança (nada de HTML cru)', async () => {
    await repo.salvarCrianca(crianca({ id: 'c3', nome: '<img src=x onerror=alert(1)>' }));
    await repo.salvarSessao(sessao('s1', 5, 'c3'));
    const h = (await paginaSessoes(ctx(), {})).conteudo.valor;
    expect(h).not.toContain('<img');
    expect(h).toContain('&lt;img src=x');
  });
});

describe('rótulos de registro (#142)', () => {
  it('"Registrada ✓" é definido num só lugar e "Feita ✓" não sobra no código', async () => {
    expect(ROTULO_FEITA).toBe('Registrada ✓');
    expect(ROTULO_FALTA_REGISTRAR).toBe('Falta registrar');
    const arquivos = import.meta.glob('../src/**/*.ts', {
      query: '?raw',
      import: 'default',
      eager: true,
    });
    for (const [caminho, texto] of Object.entries(arquivos)) {
      expect(texto as string, caminho).not.toMatch(/Feita ✓|Para registrar/);
    }
  });
});
