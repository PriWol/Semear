import { describe, expect, it } from 'vitest';
import {
  agruparPorMes,
  estadoDoRegistro,
  filtrarPorCrianca,
  rotuloMes,
} from '../src/domain/historico-sessoes';
import type { Sessao } from '../src/domain/tipos';

const sessao = (
  n: number,
  criadaEm: string,
  criancaId = 'c1',
  extra: Partial<Sessao> = {},
): Sessao => ({
  id: `s${n}`,
  codigo: `S-${String(1000 + n)}-A1`,
  criancaId,
  criadaEm,
  duracaoMin: 40,
  foco: 'equilibrado',
  atividadeIds: ['a'],
  livroId: null,
  ...extra,
});

/** 35 sessões em 4 meses, embaralhadas (meio-dia local evita fronteira de fuso). */
function trintaECinco(): Sessao[] {
  const meses = [
    [2026, 7],
    [2026, 8],
    [2026, 9],
    [2026, 10],
  ] as const;
  const lista: Sessao[] = [];
  for (let i = 0; i < 35; i++) {
    const [ano, mes] = meses[i % 4]!;
    const dia = 1 + (i % 25);
    lista.push(sessao(i, new Date(ano, mes, dia, 12).toISOString(), ['c1', 'c2', 'c3'][i % 3]));
  }
  return lista.sort((a, b) => a.codigo.localeCompare(b.codigo) * -1);
}

describe('agruparPorMes', () => {
  it('traz as 35 sessões, meses e itens do mais recente ao mais antigo, sem perder nem repetir', () => {
    const entrada = trintaECinco();
    const copia = JSON.stringify(entrada);
    const grupos = agruparPorMes(entrada);
    expect(JSON.stringify(entrada)).toBe(copia); // não muta
    expect(grupos.map((g) => g.chave)).toEqual(['2026-11', '2026-10', '2026-09', '2026-08']);
    const todas = grupos.flatMap((g) => g.sessoes);
    expect(todas).toHaveLength(35);
    expect(new Set(todas.map((s) => s.id)).size).toBe(35);
    for (const g of grupos) {
      const datas = g.sessoes.map((s) => s.criadaEm);
      expect(datas).toEqual([...datas].sort().reverse());
    }
  });

  it('uma sessão das 23h30 e outra da 0h10 do mês seguinte (hora local) ficam em meses diferentes', () => {
    const grupos = agruparPorMes([
      sessao(1, new Date(2026, 9, 31, 23, 30).toISOString()),
      sessao(2, new Date(2026, 10, 1, 0, 10).toISOString()),
    ]);
    expect(grupos.map((g) => g.chave)).toEqual(['2026-11', '2026-10']);
  });

  it('vira o ano (dezembro antes de janeiro) e aceita lista vazia', () => {
    const grupos = agruparPorMes([
      sessao(1, new Date(2026, 11, 20, 12).toISOString()),
      sessao(2, new Date(2027, 0, 5, 12).toISOString()),
    ]);
    expect(grupos.map((g) => g.rotulo)).toEqual(['janeiro de 2027', 'dezembro de 2026']);
    expect(agruparPorMes([])).toEqual([]);
  });

  it('empate de data se resolve pelo código', () => {
    const q = new Date(2026, 5, 1, 12).toISOString();
    const g = agruparPorMes([sessao(2, q), sessao(1, q)]);
    expect(g[0]!.sessoes.map((s) => s.id)).toEqual(['s1', 's2']);
  });
});

describe('filtrarPorCrianca', () => {
  const todas = trintaECinco();
  it('devolve só as da criança; id desconhecido dá lista vazia; null dá todas', () => {
    const c2 = filtrarPorCrianca(todas, 'c2');
    expect(c2.length).toBeGreaterThan(0);
    expect(c2.every((s) => s.criancaId === 'c2')).toBe(true);
    expect(filtrarPorCrianca(todas, 'nao-existe')).toEqual([]);
    expect(filtrarPorCrianca(todas, null)).toHaveLength(35);
    expect(filtrarPorCrianca(todas, '')).toHaveLength(35);
  });
  it('depois de filtrar, o mês sem sessões da criança some', () => {
    const lista = [
      sessao(1, new Date(2026, 9, 5, 12).toISOString(), 'c1'),
      sessao(2, new Date(2026, 10, 5, 12).toISOString(), 'c2'),
    ];
    expect(agruparPorMes(filtrarPorCrianca(lista, 'c1')).map((g) => g.chave)).toEqual(['2026-10']);
  });
});

describe('rotuloMes e estadoDoRegistro', () => {
  it('escreve os 12 meses em português', () => {
    const esperado = [
      'janeiro',
      'fevereiro',
      'março',
      'abril',
      'maio',
      'junho',
      'julho',
      'agosto',
      'setembro',
      'outubro',
      'novembro',
      'dezembro',
    ];
    esperado.forEach((nome, i) =>
      expect(rotuloMes(`2026-${String(i + 1).padStart(2, '0')}`)).toBe(`${nome} de 2026`),
    );
    expect(rotuloMes('lixo')).toBe('lixo');
  });
  it('sem registro falta registrar; com registro, registrada', () => {
    expect(estadoDoRegistro(sessao(1, '2026-10-01T10:00:00.000Z'))).toBe('falta');
    expect(estadoDoRegistro({ registradaEm: '2026-10-01T10:00:00.000Z' })).toBe('registrada');
  });
});
