import { describe, expect, it } from 'vitest';
import { relatorioIdadeVertente, tabelaMarkdown } from '../src/domain/cobertura';
import type { Atividade, Conteudo, Marco } from '../src/domain/tipos';

const marco = (id: string, idadeTipica: number, extra: Partial<Marco> = {}): Marco =>
  ({ id, linha: 'LG.FON', idadeTipica, ...extra }) as Marco;
const atv = (
  id: string,
  vertentes: Atividade['vertentes'],
  idade: [number, number],
  extra: Partial<Atividade> = {},
): Atividade =>
  ({ id, marcos: [], vertentes, idade, autoria: { status: 'publicado' }, ...extra }) as Atividade;
const montar = (marcos: Marco[], atividades: Atividade[]): Conteudo =>
  ({ dominios: [], marcos, atividades, livros: [], acervo: [], referencias: [] }) as Conteudo;

describe('relatorioIdadeVertente (dados sintéticos)', () => {
  it('conta atividades pela faixa e pela vertente, e nomeia as lacunas', () => {
    const r = relatorioIdadeVertente(
      montar([], [atv('a1', ['Clássico', 'Waldorf'], [3, 4]), atv('a2', ['Clássico'], [4, 4])]),
    );
    expect(r.atividades[3]?.Clássico).toBe(1);
    expect(r.atividades[4]?.Clássico).toBe(2);
    expect(r.atividades[4]?.Waldorf).toBe(1);
    expect(r.atividades[5]?.Clássico).toBe(0);
    expect(r.lacunas).toContain('5 anos, Clássico');
    expect(r.lacunas).not.toContain('4 anos, Clássico');
    expect(Object.keys(r.atividades)).toEqual(['2', '3', '4', '5', '6', '7', '8']);
  });
  it('ignora atividade em rascunho e idade fora de 2 a 8', () => {
    const r = relatorioIdadeVertente(
      montar(
        [],
        [
          atv('a1', ['Clássico'], [4, 4], {
            autoria: { status: 'rascunho' },
          } as Partial<Atividade>),
          atv('a2', ['Clássico'], [4, 4], {
            revisao: { estado: 'rascunho' },
          } as Partial<Atividade>),
          atv('a3', ['Clássico'], [0, 1]),
          atv('a4', ['Clássico'], [9, 12]),
        ],
      ),
    );
    expect(Object.values(r.atividades).every((l) => l.Clássico === 0)).toBe(true);
  });
  it('conta marcos aprovados pela idade típica, sem rascunhos', () => {
    const r = relatorioIdadeVertente(
      montar(
        [
          marco('LG.FON.01', 3),
          marco('LG.FON.02', 3),
          marco('LG.FON.03', 3, { revisao: { estado: 'rascunho' } } as Partial<Marco>),
          marco('LG.FON.04', 9),
        ],
        [],
      ),
    );
    expect(r.marcos[3]).toBe(2);
    expect(r.marcos[2]).toBe(0);
  });
  it('tabelaMarkdown traz cabeçalho, linha por idade e lacunas', () => {
    const r = relatorioIdadeVertente(
      montar([marco('LG.FON.01', 3)], [atv('a1', ['Clássico'], [3, 3])]),
    );
    const md = tabelaMarkdown(r);
    expect(md).toContain('| Idade | Marcos | Montessori |');
    expect(md).toContain('| 3 anos | 1 |');
    expect(md).toContain('3 anos, Waldorf');
  });
});
