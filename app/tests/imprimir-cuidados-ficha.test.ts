// #141: página única sem "19–19", cuidados por atividade, aviso e título do marco na ficha (§5.7).
import { describe, expect, it } from 'vitest';
import { rotuloDePaginas, rotuloDoMaterial } from '../src/domain/material';
import { gerarPacote, type EntradaPacote } from '../src/pacote/gerar';
import { carregarConteudo } from '../src/conteudo';
import { criarIndice } from '../src/domain/conteudo';
import type { Atividade, Sessao } from '../src/domain/tipos';
import { AGORA, crianca, familia } from './fabricas';

const idx = criarIndice(carregarConteudo());
const base = idx.atividade('atv-caca-silabas')!;
const outra = idx.atividade('atv-feira-numeros')!;
const sessao: Sessao = {
  id: 's1',
  codigo: 'S-1014-A1',
  criancaId: 'c1',
  criadaEm: AGORA,
  duracaoMin: 40,
  foco: 'equilibrado',
  atividadeIds: [base.id, outra.id],
  livroId: null,
};
const com = (a: Atividade, cuidados: string | undefined, titulo = a.titulo): Atividade => ({
  ...a,
  titulo,
  cuidados,
});
const pacote = (atividades: Atividade[], extra: Partial<EntradaPacote> = {}) =>
  gerarPacote({
    sessao,
    familia: familia(),
    crianca: crianca(),
    idade: 5,
    letra: 'bastao',
    atividades,
    livro: null,
    marco: (id) => idx.marco(id),
    ...extra,
  });
const blocos = (doc: string) => doc.match(/<p class="caixa cuidados aviso-cuidado">/g) ?? [];

describe('rotuloDePaginas (IMP-3)', () => {
  it('página única não repete o número', () => {
    expect(rotuloDePaginas([19, 19])).toBe('p. 19');
    expect(rotuloDePaginas([42, 47])).toBe('p. 42–47');
  });
  it('rotuloDoMaterial usa a mesma regra, com e sem caderno', () => {
    const t = rotuloDoMaterial({ volume: 4, unidade: 5, paginas: [19, 19] });
    expect(t).toContain('(p. 19)');
    expect(t).not.toContain('19–19');
    const c = rotuloDoMaterial({ caderno: 'x', unidade: 1, paginas: [7, 7] });
    expect(c).toContain('(p. 7)');
  });
});

describe('cuidados por atividade (IMP-2)', () => {
  it('um bloco por atividade, na ordem, com Atenção, nome e texto', () => {
    const doc = pacote([com(base, 'Cuidado AAA', 'Atv A'), com(outra, 'Cuidado BBB', 'Atv B')]);
    expect(blocos(doc)).toHaveLength(2);
    expect(doc).not.toContain('Cuidados:</b>');
    expect(doc.indexOf('Cuidado AAA')).toBeLessThan(doc.indexOf('Cuidado BBB'));
    expect(doc).toMatch(/Atenção:<\/b> <b>Atv A:<\/b> Cuidado AAA/);
    expect(doc).toMatch(/Atenção:<\/b> <b>Atv B:<\/b> Cuidado BBB/);
  });
  it('cuidados idênticos de atividades diferentes aparecem duas vezes', () => {
    const doc = pacote([com(base, 'Igual XYZ', 'Atv A'), com(outra, 'Igual XYZ', 'Atv B')]);
    expect(doc.split('Igual XYZ')).toHaveLength(3);
  });
  it('vazio, só espaços ou ausente não gera bloco', () => {
    expect(blocos(pacote([com(base, ''), com(outra, '   ')]))).toHaveLength(0);
    const doc = pacote([com(base, undefined), com(outra, 'Só este')]);
    expect(blocos(doc)).toHaveLength(1);
  });
  it('escapa HTML do cuidado', () => {
    const doc = pacote([com(base, '<script>alert(1)</script>')]);
    expect(doc).not.toContain('<script>alert(1)');
    expect(doc).toContain('&lt;script&gt;');
  });
});

describe('ficha (IMP-4 e IMP-7)', () => {
  const doc = pacote([base, outra]);
  const ficha = doc.slice(doc.indexOf('Como foi a sessão?'));
  it('traz o aviso fixo antes do rodapé do educador', () => {
    const aviso = 'Registro de apoio da Caderneta. Não substitui o pediatra.';
    expect(ficha).toContain(aviso);
    expect(ficha.indexOf(aviso)).toBeLessThan(ficha.indexOf('Educador · ficha'));
  });
  it('mostra o título do marco em destaque e o código pequeno', () => {
    expect(ficha).toMatch(/<b>[^<]+<\/b> <small class="cod">[A-Z]{2}\.[A-Z]{3}\.\d+<\/small>/);
  });
  it('sem título (marco desconhecido), só o código; título é escapado', () => {
    const obs = [{ chave: 'LG.FON.03', marcoId: 'LG.FON.03', revisao: false }];
    const d1 = pacote([base], { marco: () => undefined, observacoes: obs });
    expect(d1).toMatch(/<small class="cod sem-titulo">[A-Z]{2}\.[A-Z]{3}\.\d+<\/small>/);
    expect(d1).not.toMatch(/<b><\/b>/);
    const m = idx.marco(
      /class="cod">([A-Z.0-9]+)</.exec(doc.slice(doc.indexOf('Como foi a sessão?')))![1]!,
    )!;
    const d2 = pacote([base], { marco: () => ({ ...m, titulo: '<i>x</i>' }), observacoes: obs });
    expect(d2).not.toContain('<b><i>x</i></b>');
  });
});
