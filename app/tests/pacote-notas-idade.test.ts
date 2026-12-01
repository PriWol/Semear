import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gerarPacote, type EntradaPacote } from '../src/pacote/gerar';
import { gerarSemana } from '../src/pacote/semana';
import { adequacaoDeIdade } from '../src/domain/idade-sugestao';
import type { Atividade, Sessao } from '../src/domain/tipos';
import { materiaisDaSemana, type PlanoSemana } from '../src/domain/semana';
import { criarIndice } from '../src/domain/conteudo';
import { AGORA, atividade, conteudoBase, crianca, familia, marco } from './fabricas';

// S2-5: o pacote impresso traz as mesmas notas de idade da tela da sessão (#166, Estória A).
const idxVazio = criarIndice(conteudoBase({ marcos: [marco('LG.FON.01', 1)] }));
const sessao: Sessao = {
  id: 's1',
  codigo: 'S-1014-A1',
  criancaId: 'c1',
  criadaEm: AGORA,
  duracaoMin: 30,
  foco: 'equilibrado',
  atividadeIds: ['a1'],
  livroId: null,
};

function entrada(atividades: Atividade[], idade: number): EntradaPacote {
  return {
    sessao: { ...sessao, atividadeIds: atividades.map((a) => a.id) },
    familia: familia(),
    crianca: crianca(),
    idade,
    letra: 'script',
    atividades,
    livro: null,
    marco: (id) => idxVazio.marco(id),
  };
}
const doc = (a: Atividade, idade: number) => gerarPacote(entrada([a], idade));
const comFaixa = (idade: [number, number], extra: Partial<Atividade> = {}) =>
  atividade('a1', ['LG.FON.01'], { idade, ...extra });
const AJ = { dificil: 'Use só duas peças.', facil: 'Acrescente uma regra nova.' };

describe('notas de idade no roteiro do pacote (S2-5)', () => {
  it('U1: 1 ano acima com ajustes.dificil traz "Versão mais simples:" e o texto', () => {
    const d = doc(comFaixa([6, 8], { ajustes: AJ }), 5);
    expect(d).toContain('class="aviso-idade"');
    expect(d).toContain('Versão mais simples: Use só duas peças.');
  });

  it('U2: 1 ano abaixo com ajustes.facil traz "Versão mais exigente:"', () => {
    const d = doc(comFaixa([4, 6], { ajustes: AJ }), 7);
    expect(d).toContain('Versão mais exigente: Acrescente uma regra nova.');
  });

  it('U3: 1 ano fora sem o ajuste do lado certo só avisa "pouco comum", sem texto vazio', () => {
    const d = doc(comFaixa([6, 8], { ajustes: { facil: 'x fácil' } }), 5);
    expect(d).toContain('Pouco comum para esta idade');
    expect(d).not.toContain('Versão mais simples');
    expect(d).not.toMatch(/undefined|null/);
  });

  it('U4: bordas 2 e 8 não dão erro e geram nota', () => {
    expect(doc(comFaixa([3, 5], { ajustes: AJ }), 2)).toContain('Versão mais simples');
    expect(doc(comFaixa([4, 7], { ajustes: AJ }), 8)).toContain('Versão mais exigente');
  });

  it('I1: o texto é o mesmo de adequacaoDeIdade().notas (fonte única com a tela)', () => {
    const a = comFaixa([6, 8], { ajustes: AJ });
    const d = doc(a, 5);
    for (const nota of adequacaoDeIdade(a, 5).notas) expect(d).toContain(nota);
  });

  it('U5/U6: 2 anos fora (acima ou abaixo) traz "Pouco comum para esta idade"', () => {
    expect(doc(comFaixa([7, 8]), 5)).toContain('Pouco comum para esta idade');
    expect(doc(comFaixa([3, 4]), 6.5)).toContain('Pouco comum para esta idade');
  });

  it('U8: duas notas ficam em dois parágrafos separados', () => {
    const d = doc(comFaixa([7, 8], { ajustes: AJ }), 5);
    expect(d.match(/<p class="aviso-idade">/g)).toHaveLength(2);
  });

  it('U9/U11: dentro da faixa (inclusive nas bordas) não há nota', () => {
    expect(doc(comFaixa([3, 8], { ajustes: AJ }), 5)).not.toContain('<p class="aviso-idade">');
    expect(doc(comFaixa([2, 4]), 2)).not.toContain('<p class="aviso-idade">');
    expect(doc(comFaixa([6, 8]), 8)).not.toContain('<p class="aviso-idade">');
  });

  it('U10: dentro da faixa o corpo do documento não carrega nenhum vestígio da nota', () => {
    const d = doc(comFaixa([3, 8], { ajustes: AJ }), 5);
    const corpo = d.slice(d.indexOf('<main'));
    expect(corpo).not.toContain('aviso-idade');
    expect(corpo).not.toContain('Pouco comum');
  });

  it('U12: a folha da criança não recebe nota', () => {
    const d = doc(comFaixa([7, 8], { ajustes: AJ }), 5);
    const folhas = d.slice(d.indexOf('class="pagina crianca"'));
    expect(folhas.split('class="pagina educador"')[0]).not.toContain('Pouco comum');
    // O corpo do documento (fora do <style>) só tem a nota dentro do roteiro do educador.
    const corpo = d.slice(d.indexOf('<main'));
    const iRoteiro = corpo.indexOf('class="pagina educador"');
    expect(corpo.indexOf('Pouco comum')).toBeGreaterThan(iRoteiro);
  });

  it('U14: o texto do ajuste é escapado (nada vira tag)', () => {
    const mal = '<img src=x onerror=alert(1)> & "aspas" <script>x()</script>';
    const d = doc(comFaixa([6, 8], { ajustes: { dificil: mal } }), 5);
    expect(d).not.toContain('<img src=x');
    expect(d).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(d).toContain('&amp;');
    expect(d).not.toContain('<script>x()');
  });

  it('U15: ajuste longo não desbalanceia as tags do roteiro', () => {
    const d = doc(comFaixa([6, 8], { ajustes: { dificil: 'palavra '.repeat(60) } }), 5);
    const corpo = d.slice(d.indexOf('<main'));
    expect(corpo.match(/<p[ >]/g)?.length).toBe(corpo.match(/<\/p>/g)?.length);
    expect(corpo.match(/<div[ >]/g)?.length).toBe(corpo.match(/<\/div>/g)?.length);
  });

  it('U17: ajustes ausente, null ou vazio não quebra o pacote (tipos errados já são barrados na validação do conteúdo)', () => {
    for (const ajustes of [undefined, null, {}] as unknown[]) {
      const a = comFaixa([6, 8], { ajustes } as Partial<Atividade>);
      const d = doc(a, 5);
      expect(d).toContain('Pouco comum para esta idade');
      expect(d).not.toMatch(/undefined|\[object/);
    }
  });

  it('U18: idade inválida (NaN) gera o pacote sem exceção e sem nota', () => {
    const d = doc(comFaixa([6, 8], { ajustes: AJ }), Number.NaN);
    expect(d.startsWith('<!doctype html>')).toBe(true);
    expect(d).not.toContain('<p class="aviso-idade">');
  });

  it('U13: o plano semanal herda a nota (e não a traz dentro da faixa)', () => {
    const plano = (idade: number) => {
      const a = comFaixa([6, 8], { ajustes: AJ });
      const dia = {
        dia: 'seg' as const,
        data: '2026-11-09',
        duracaoMin: 30,
        atividadeIds: ['a1'],
        livroId: null,
        feito: false,
      };
      const p: PlanoSemana = {
        id: 'p',
        criancaId: 'c1',
        inicio: '2026-11-09',
        criadoEm: '2026-11-09T12:00:00.000Z',
        rotina: { dias: ['seg'], duracaoMin: 30 },
        dias: [dia],
      };
      return gerarSemana({
        crianca: crianca(),
        plano: p,
        dias: [{ dia, entrada: entrada([a], idade) }],
        materiais: materiaisDaSemana(idxVazio, p),
        modo: 'tudo',
      });
    };
    expect(plano(5)).toContain('<p class="aviso-idade">');
    expect(plano(7)).not.toContain('<p class="aviso-idade">');
  });
});

describe('CSS de .aviso-idade (U16)', () => {
  const css = readFileSync(new URL('../src/pacote/pacote.css', import.meta.url), 'utf8').replace(
    /\/\*[\s\S]*?\*\//g,
    '',
  );
  const regra = /\.educador \.aviso-idade \{([^}]*)\}/.exec(css)?.[1] ?? '';

  it('existe, não parte a nota entre folhas e não tem altura fixa', () => {
    expect(regra).toContain('break-inside: avoid');
    expect(regra).not.toMatch(/(^|[\s;])(min-|max-)?height\s*:/);
  });

  it('não usa cor solta, só as variáveis do pacote', () => {
    expect(regra).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\b(rgb|rgba|hsl|hsla)\(/);
  });
});
