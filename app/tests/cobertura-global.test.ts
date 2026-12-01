import { describe, expect, it } from 'vitest';
import { carregarConteudoBruto } from '../src/conteudo';
import { marcosSemAtividade } from '../src/domain/cobertura';
import type { Atividade, Conteudo, Marco } from '../src/domain/tipos';

// Cobertura global (#121 A): todo marco aprovado tem pelo menos uma atividade publicada.
// Usa o conteúdo BRUTO para a regra valer já na revisão do conteúdo. Atividade que só revisa o
// marco (`revisa`) não conta, igual ao cobertura-lg-fon.
// Exceção: id do marco -> justificativa não vazia. Está vazia de propósito; uma exceção que já
// tem atividade também falha, para a lista não apodrecer.
const EXCECOES: Record<string, string> = {};

describe('cobertura global (conteúdo real)', () => {
  it('nenhum marco aprovado fica sem atividade publicada', () => {
    const r = marcosSemAtividade(carregarConteudoBruto(), EXCECOES);
    expect(r.semAtividade).toEqual([]);
  });
  it('toda exceção tem justificativa e continua necessária', () => {
    const r = marcosSemAtividade(carregarConteudoBruto(), EXCECOES);
    expect(r.excecoesInvalidas).toEqual([]);
  });
});

describe('marcosSemAtividade (dados sintéticos)', () => {
  const marco = (id: string, extra: Partial<Marco> = {}): Marco =>
    ({ id, linha: id.split('.').slice(0, 2).join('.'), ...extra }) as Marco;
  const atv = (id: string, marcos: string[], extra: Partial<Atividade> = {}): Atividade =>
    ({
      id,
      marcos,
      vertentes: ['Clássico'],
      idade: [4, 6],
      autoria: { status: 'publicado' },
      ...extra,
    }) as unknown as Atividade;
  const montar = (marcos: Marco[], atividades: Atividade[]): Conteudo =>
    ({ dominios: [], marcos, atividades, livros: [], acervo: [], referencias: [] }) as Conteudo;
  const aprovado = { revisao: { estado: 'aprovado' } } as Partial<Marco>;

  it('marco aprovado sem atividade acusa o código', () => {
    const c = montar([marco('LG.FON.01', aprovado)], []);
    expect(marcosSemAtividade(c, {}).semAtividade).toEqual(['LG.FON.01']);
  });
  it('marco sem campo revisao (conteúdo antigo) conta como aprovado', () => {
    const c = montar([marco('LG.FON.01')], []);
    expect(marcosSemAtividade(c, {}).semAtividade).toEqual(['LG.FON.01']);
  });
  it('marco em rascunho sem atividade não acusa', () => {
    const c = montar(
      [marco('LG.FON.01', { revisao: { estado: 'rascunho' } } as Partial<Marco>)],
      [],
    );
    expect(marcosSemAtividade(c, {}).semAtividade).toEqual([]);
  });
  it('atividade em rascunho (revisão ou autoria) não cobre', () => {
    const c = montar(
      [marco('LG.FON.01', aprovado)],
      [
        atv('a1', ['LG.FON.01'], { revisao: { estado: 'rascunho' } } as Partial<Atividade>),
        atv('a2', ['LG.FON.01'], { autoria: { status: 'rascunho' } } as Partial<Atividade>),
      ],
    );
    expect(marcosSemAtividade(c, {}).semAtividade).toEqual(['LG.FON.01']);
  });
  it('atividade que só revisa o marco não cobre', () => {
    const c = montar(
      [marco('LG.FON.01', aprovado)],
      [atv('a1', ['LG.FON.02'], { revisa: ['LG.FON.01'] })],
    );
    expect(marcosSemAtividade(c, {}).semAtividade).toEqual(['LG.FON.01']);
  });
  it('atividade publicada que cita o marco cobre', () => {
    const c = montar([marco('LG.FON.01', aprovado)], [atv('a1', ['LG.FON.01'])]);
    expect(marcosSemAtividade(c, {}).semAtividade).toEqual([]);
  });
  it('exceção justificada tira o marco da lista', () => {
    const c = montar([marco('LG.FON.01', aprovado)], []);
    const r = marcosSemAtividade(c, { 'LG.FON.01': 'Aguarda revisão da fonoaudióloga.' });
    expect(r.semAtividade).toEqual([]);
    expect(r.excecoesInvalidas).toEqual([]);
  });
  it('exceção sem justificativa falha', () => {
    const c = montar([marco('LG.FON.01', aprovado)], []);
    const r = marcosSemAtividade(c, { 'LG.FON.01': '  ' });
    expect(r.excecoesInvalidas.join('\n')).toContain('LG.FON.01');
  });
  it('exceção de marco que já tem atividade (ou não existe) falha', () => {
    const c = montar([marco('LG.FON.01', aprovado)], [atv('a1', ['LG.FON.01'])]);
    const r = marcosSemAtividade(c, { 'LG.FON.01': 'motivo', 'XX.YYY.99': 'motivo' });
    expect(r.excecoesInvalidas.join('\n')).toContain('LG.FON.01');
    expect(r.excecoesInvalidas.join('\n')).toContain('XX.YYY.99');
  });
});
