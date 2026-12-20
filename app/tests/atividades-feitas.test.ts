import { describe, expect, it } from 'vitest';
import {
  MENSAGEM_DATA_FEITA,
  MESES_PARA_REPETIR,
  atividadesFeitas,
  dicaDeFeita,
  filtrarPorFeitas,
  mesesDesdeUltima,
  problemaDeDataFeita,
  resumoDeFeitas,
  situacao,
  textoSelo,
} from '../src/domain/atividades-feitas';
import { montarSessaoFeita } from '../src/domain/sessao';
import { dataLocalISO } from '../src/domain/datas';
import type { Sessao } from '../src/domain/tipos';
import { atividade } from './fabricas';

// "Agora" fixo e dados fictícios (Ana, Theo): nada aqui lê o relógio.
const HOJE = new Date(2026, 11, 8, 10); // 08/12/2026, local
const meioDia = (d: string) => new Date(`${d}T12:00:00`).toISOString();

function sessao(extra: Partial<Sessao> & { id: string; data: string }): Sessao {
  const { data, ...resto } = extra;
  return {
    codigo: `S-${resto.id}`,
    criancaId: 'ana',
    criadaEm: meioDia(data),
    duracaoMin: 20,
    foco: 'equilibrado',
    atividadeIds: ['x'],
    livroId: null,
    tipo: 'avulsa',
    registradaEm: '2026-12-01T10:00:00.000Z',
    ...resto,
  } as Sessao;
}

describe('resumoDeFeitas e selo', () => {
  it('conta sessão registrada e escreve o selo', () => {
    const r = resumoDeFeitas([sessao({ id: 's1', data: '2026-11-12' })], 'ana').get('x');
    expect(r?.vezes).toBe(1);
    expect(r?.ultima).toBe('2026-11-12');
    expect(textoSelo(r)).toBe('Feita 1x, última em 12/11');
    expect(situacao(r)).toBe('feita');
  });

  it('sessão planejada ou impressa (sem registradaEm) não conta', () => {
    const planejada = sessao({ id: 's1', data: '2026-11-12', registradaEm: undefined });
    const mapa = resumoDeFeitas([planejada], 'ana');
    expect(mapa.get('x')).toBeUndefined();
    expect(situacao(mapa.get('x'))).toBe('inedita');
    expect(textoSelo(mapa.get('x'))).toBe('Inédita');
  });

  it('sessão registrada só com outra atividade não conta X', () => {
    const mapa = resumoDeFeitas(
      [sessao({ id: 's1', data: '2026-11-12', atividadeIds: ['y'] })],
      'ana',
    );
    expect(mapa.has('x')).toBe(false);
    expect(mapa.has('y')).toBe(true);
  });

  it('é por criança: sessões de outra criança são ignoradas', () => {
    const sessoes = [sessao({ id: 's1', data: '2026-11-12' })];
    expect(resumoDeFeitas(sessoes, 'theo').size).toBe(0);
    expect([...atividadesFeitas(sessoes, 'ana')]).toEqual(['x']);
  });

  it('duas datas: 2 vezes, última é a mais recente, registros do mais recente ao mais antigo', () => {
    const r = resumoDeFeitas(
      [sessao({ id: 's1', data: '2026-11-12' }), sessao({ id: 's2', data: '2026-11-20' })],
      'ana',
    ).get('x');
    expect(textoSelo(r)).toBe('Feita 2x, última em 20/11');
    expect(r?.registros.map((g) => g.data)).toEqual(['2026-11-20', '2026-11-12']);
  });

  it('só a avulsa de uma atividade é desfazível', () => {
    const r = resumoDeFeitas(
      [
        sessao({ id: 'a', data: '2026-11-12' }),
        sessao({ id: 'b', data: '2026-11-13', atividadeIds: ['x', 'y'] }),
        sessao({ id: 'c', data: '2026-11-14', tipo: undefined }),
      ],
      'ana',
    ).get('x');
    expect(Object.fromEntries(r!.registros.map((g) => [g.sessaoId, g.desfazivel]))).toEqual({
      a: true,
      b: false,
      c: false,
    });
  });

  it('avulsa antiga com eventos de marco não é desfazível (apagar levaria a observação junto)', () => {
    const r = resumoDeFeitas(
      [sessao({ id: 'a', data: '2026-11-12' }), sessao({ id: 'b', data: '2026-11-13' })],
      'ana',
      new Set(['b']),
    ).get('x');
    expect(Object.fromEntries(r!.registros.map((g) => [g.sessaoId, g.desfazivel]))).toEqual({
      a: true,
      b: false,
    });
  });

  it('avulsa com anotações, duração real ou engajamento não é desfazível (Desfazer apagaria o registro)', () => {
    const r = resumoDeFeitas(
      [
        sessao({ id: 'seca', data: '2026-11-10' }),
        sessao({ id: 'branco', data: '2026-11-11', anotacoes: '   ' }),
        sessao({ id: 'nota', data: '2026-11-12', anotacoes: 'Pediu para repetir.' }),
        sessao({ id: 'tempo', data: '2026-11-13', duracaoReal: 15 }),
        sessao({ id: 'humor', data: '2026-11-14', engajamento: 'bom' }),
      ],
      'ana',
    ).get('x');
    expect(Object.fromEntries(r!.registros.map((g) => [g.sessaoId, g.desfazivel]))).toEqual({
      seca: true,
      branco: true,
      nota: false,
      tempo: false,
      humor: false,
    });
  });

  it('dado importado estranho não quebra: data inválida é ignorada', () => {
    const ruim = sessao({ id: 's1', data: '2026-11-12', criadaEm: 'lixo' });
    expect(resumoDeFeitas([ruim], 'ana').size).toBe(0);
  });
});

describe('filtrarPorFeitas e "Para repetir"', () => {
  const lista = [atividade('x', []), atividade('y', [])];
  const hoje = '2026-12-08';
  const resumos = resumoDeFeitas([sessao({ id: 's1', data: '2026-11-12' })], 'ana');

  it('feitas inclui X e ineditas exclui X', () => {
    expect(filtrarPorFeitas(lista, resumos, 'feitas', hoje).map((a) => a.id)).toEqual(['x']);
    expect(filtrarPorFeitas(lista, resumos, 'ineditas', hoje).map((a) => a.id)).toEqual(['y']);
    expect(filtrarPorFeitas(lista, resumos, 'todas', hoje)).toHaveLength(2);
  });

  it('mesesDesdeUltima: o limite é >= MESES_PARA_REPETIR', () => {
    expect(MESES_PARA_REPETIR).toBeGreaterThan(0);
    expect(mesesDesdeUltima('2026-09-08', '2026-12-08')).toBe(3);
    expect(mesesDesdeUltima('2026-09-09', '2026-12-08')).toBe(2);
    expect(mesesDesdeUltima('2026-11-12', '2026-12-08')).toBe(0);
  });

  it('repetir: feita há 3 meses entra, há 2 meses e 29 dias não, inédita nunca', () => {
    const a = resumoDeFeitas([sessao({ id: 's', data: '2026-09-08' })], 'ana');
    const b = resumoDeFeitas([sessao({ id: 's', data: '2026-09-09' })], 'ana');
    expect(filtrarPorFeitas(lista, a, 'repetir', hoje).map((v) => v.id)).toEqual(['x']);
    expect(filtrarPorFeitas(lista, b, 'repetir', hoje)).toEqual([]);
    expect(filtrarPorFeitas(lista, new Map(), 'repetir', hoje)).toEqual([]);
  });
});

describe('dicaDeFeita (Preparar sessão)', () => {
  const resumo = (ultima: string | null) => ({ vezes: ultima ? 1 : 0, ultima, registros: [] });

  it('inédita ou feita há menos de 1 mês: sem dica', () => {
    expect(dicaDeFeita(undefined, '2026-12-08')).toEqual([]);
    expect(dicaDeFeita(resumo(null), '2026-12-08')).toEqual([]);
    expect(dicaDeFeita(resumo('2026-11-12'), '2026-12-08')).toEqual([]);
  });

  it('1 mês no singular, 2 ou mais no plural', () => {
    expect(dicaDeFeita(resumo('2026-11-08'), '2026-12-08')).toEqual(['feita há 1 mês']);
    expect(dicaDeFeita(resumo('2026-09-08'), '2026-12-08')).toEqual(['feita há 3 meses']);
  });

  it('virada de ano e fim de mês contam meses inteiros pelo dia', () => {
    expect(dicaDeFeita(resumo('2025-12-20'), '2026-01-20')).toEqual(['feita há 1 mês']);
    expect(dicaDeFeita(resumo('2025-12-20'), '2026-01-19')).toEqual([]);
    // 31/05 a 30/06: o dia 31 ainda não chegou, então 0 meses (comportamento fixado, sem dica)
    expect(dicaDeFeita(resumo('2026-05-31'), '2026-06-30')).toEqual([]);
  });

  it('data da última no futuro (relógio do aparelho atrasado) não gera dica', () => {
    expect(dicaDeFeita(resumo('2027-03-01'), '2026-12-08')).toEqual([]);
  });
});

describe('problemaDeDataFeita', () => {
  it.each([
    ['', 'vazia'],
    ['31/02/2026', 'formato'],
    ['2026-02-30', 'formato'],
    ['2026-12-09', 'futura'],
    ['2026-12-08', null],
    ['2026-11-12', null],
  ])('%s -> %s', (texto, esperado) => {
    expect(problemaDeDataFeita(texto, HOJE)).toBe(esperado);
  });

  it('toda mensagem existe', () => {
    for (const m of Object.values(MENSAGEM_DATA_FEITA)) expect(m.length).toBeGreaterThan(0);
  });
});

describe('montarSessaoFeita', () => {
  const a = atividade('x', [], { duracaoMin: 25 });
  const entrada = {
    id: 'novo',
    crianca: { id: 'ana', nome: 'Ana' },
    atividade: a,
    data: '2026-11-12',
    agora: '2026-12-08T13:00:00.000Z',
    codigosExistentes: ['S-1112-A1'],
  };

  it('avulsa registrada, no dia escolhido às 12:00 locais, sem livro e com código único', () => {
    const s = montarSessaoFeita(entrada);
    expect(s).toMatchObject({
      tipo: 'avulsa',
      atividadeIds: ['x'],
      criancaId: 'ana',
      duracaoMin: 25,
      registradaEm: entrada.agora,
      livroId: null,
      codigo: 'S-1112-A2',
    });
    expect(dataLocalISO(new Date(s.criadaEm))).toBe('2026-11-12');
    expect(new Date(s.criadaEm).getHours()).toBe(12);
  });

  it('a sessão montada conta como feita nessa data', () => {
    const r = resumoDeFeitas([montarSessaoFeita(entrada)], 'ana').get('x');
    expect(r?.ultima).toBe('2026-11-12');
  });
});
