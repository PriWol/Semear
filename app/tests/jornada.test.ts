import { describe, expect, it } from 'vitest';
import {
  avisosTrilhas,
  chaveMarco,
  escolherLinhaAtiva,
  idPista,
  linhasAbertas,
  linhasVisiveis,
  pistasDaCrianca,
  posicaoDaLinha,
  posicionarAqui,
  type PosicaoLinha,
} from '../src/domain/jornada';
import type { EstadoMarco, EstadosCrianca } from '../src/domain/tipos';
import { AGORA, crianca, familia, indiceBase } from './fabricas';

const idx = indiceBase();
const fon = { linha: idx.linha('LG.FON')! };

function estados(mapa: Record<string, EstadoMarco>): EstadosCrianca {
  return Object.fromEntries(
    Object.entries(mapa).map(([k, estado]) => [
      k,
      { estado, atualizadoEm: AGORA, origem: 'manual' },
    ]),
  );
}

describe('linhas visíveis', () => {
  it('mostra linhas extras só para as vertentes da família', () => {
    const lg = idx.dominio('LG')!;
    expect(linhasVisiveis(lg, familia()).map((l) => l.id)).toEqual(['LG.FON']);
    expect(linhasVisiveis(lg, familia({ inspiracoes: ['Clássico'] })).map((l) => l.id)).toEqual([
      'LG.FON',
      'LG.MEM',
    ]);
  });
});

describe('pistas da criança', () => {
  it('ignora domínios sem jornada e cria uma pista por idioma oferecido em Línguas (sem Latim, D17)', () => {
    const pistas = pistasDaCrianca(idx, familia(), crianca({ trilhas: ['en', 'fr', 'la'] }));
    expect(pistas.map(idPista)).toEqual(['LG.FON', 'MA.SEN', 'LI.VOC@en', 'LI.VOC@fr']);
  });
  it('sem trilhas, Línguas não aparece', () => {
    expect(pistasDaCrianca(idx, familia(), crianca()).map(idPista)).toEqual(['LG.FON', 'MA.SEN']);
  });
});

describe('posição na linha (§5.1)', () => {
  it('sem registros: a fronteira é o primeiro marco e é o único ativo', () => {
    const pos = posicaoDaLinha(idx, fon, {}, 5, 'Montessori');
    expect(pos.fronteira).toBe('LG.FON.01');
    expect(pos.ativos).toEqual(['LG.FON.01']);
    expect(pos.consolidados).toBe(0);
    expect(pos.total).toBe(4);
  });

  it('fronteira em desenvolvimento libera o marco seguinte (máx. 2 ativos)', () => {
    const pos = posicaoDaLinha(
      idx,
      fon,
      estados({ 'LG.FON.01': 'em-desenvolvimento' }),
      5,
      'Montessori',
    );
    expect(pos.ativos).toEqual(['LG.FON.01', 'LG.FON.02']);
  });

  it('a fronteira pula marcos consolidados, mesmo fora de ordem', () => {
    const pos = posicaoDaLinha(
      idx,
      fon,
      estados({ 'LG.FON.01': 'consolidado', 'LG.FON.03': 'consolidado' }),
      5,
      'Montessori',
    );
    expect(pos.fronteira).toBe('LG.FON.02');
    expect(pos.consolidados).toBe(2);
  });

  it('marco com pré-requisito pendente fica aguardando e não é ativo', () => {
    const e = estados({ 'LG.FON.01': 'consolidado', 'LG.FON.02': 'consolidado' });
    const pos = posicaoDaLinha(idx, fon, e, 5, 'Montessori');
    expect(pos.fronteira).toBe('LG.FON.03');
    expect(pos.marcos[2]!.aguardando).toEqual(['MA.SEN.01']);
    expect(pos.ativos).toEqual([]);

    const liberado = posicaoDaLinha(
      idx,
      fon,
      { ...e, ...estados({ 'MA.SEN.01': 'consolidado' }) },
      5,
      'Montessori',
    );
    expect(liberado.ativos).toEqual(['LG.FON.03']);
  });

  it('pré-requisito na mesma linha não bloqueia o segundo ativo (a ordem já garante a sequência)', () => {
    const e = estados({
      'LG.FON.01': 'consolidado',
      'LG.FON.02': 'consolidado',
      'LG.FON.03': 'em-desenvolvimento',
      'MA.SEN.01': 'consolidado',
    });
    const pos = posicaoDaLinha(idx, fon, e, 5, 'Montessori');
    expect(pos.ativos).toEqual(['LG.FON.03', 'LG.FON.04']);
    expect(pos.marcos[3]!.aguardando).toEqual([]);
  });

  it('o pai pode forçar um marco aguardando marcando-o em desenvolvimento (§5.1)', () => {
    const e = estados({
      'LG.FON.01': 'consolidado',
      'LG.FON.02': 'consolidado',
      'LG.FON.03': 'em-desenvolvimento',
    });
    const pos = posicaoDaLinha(idx, fon, e, 5, 'Montessori');
    expect(pos.marcos[2]!.aguardando).toEqual(['MA.SEN.01']);
    expect(pos.ativos[0]).toBe('LG.FON.03');
  });

  it('o marco seguinte com pré-requisito pendente não entra como segundo ativo', () => {
    const e = estados({ 'LG.FON.01': 'consolidado', 'LG.FON.02': 'em-desenvolvimento' });
    expect(posicaoDaLinha(idx, fon, e, 5, 'Montessori').ativos).toEqual(['LG.FON.02']);
  });

  it('linha completa não tem fronteira nem ativos', () => {
    const tudo = estados({
      'LG.FON.01': 'consolidado',
      'LG.FON.02': 'consolidado',
      'LG.FON.03': 'consolidado',
      'LG.FON.04': 'consolidado',
    });
    const pos = posicaoDaLinha(idx, fon, tudo, 5, 'Montessori');
    expect(pos.fronteira).toBeNull();
    expect(pos.ativos).toEqual([]);
  });

  it('avisa (sem bloquear) quando a vertente introduz o marco mais tarde (§5.3)', () => {
    const waldorf = posicaoDaLinha(idx, fon, {}, 5, 'Waldorf');
    expect(waldorf.marcos[2]!.avisoRitmo).toBe(7);
    expect(posicaoDaLinha(idx, fon, {}, 7.5, 'Waldorf').marcos[2]!.avisoRitmo).toBeNull();
    expect(posicaoDaLinha(idx, fon, {}, 5, 'Montessori').marcos[2]!.avisoRitmo).toBeNull();
  });

  it('em Línguas, o pré-requisito é lido no mesmo idioma', () => {
    const voc = idx.linha('LI.VOC')!;
    const e = estados({ [chaveMarco('LI.VOC.01', 'en')]: 'em-desenvolvimento' });
    const pos = posicaoDaLinha(idx, { linha: voc, idioma: 'en' }, e, 5, 'Montessori');
    expect(pos.ativos).toEqual(['LI.VOC.01', 'LI.VOC.02']);
  });

  it('no domínio de Línguas o estado é separado por idioma', () => {
    const voc = idx.linha('LI.VOC')!;
    const e = estados({ [chaveMarco('LI.VOC.01', 'en')]: 'consolidado' });
    expect(posicaoDaLinha(idx, { linha: voc, idioma: 'en' }, e, 5, 'Montessori').fronteira).toBe(
      'LI.VOC.02',
    );
    expect(posicaoDaLinha(idx, { linha: voc, idioma: 'fr' }, e, 5, 'Montessori').fronteira).toBe(
      'LI.VOC.01',
    );
  });
});

describe('posicionar aqui', () => {
  it('consolida os anteriores e deixa o escolhido em desenvolvimento', () => {
    const mudancas = posicionarAqui(idx, fon, 'LG.FON.03', {}, AGORA);
    expect(Object.fromEntries(Object.entries(mudancas).map(([k, v]) => [k, v.estado]))).toEqual({
      'LG.FON.01': 'consolidado',
      'LG.FON.02': 'consolidado',
      'LG.FON.03': 'em-desenvolvimento',
    });
    expect(mudancas['LG.FON.01']!.origem).toBe('posicionamento');
  });
  it('usa a chave com idioma em Línguas', () => {
    const mudancas = posicionarAqui(
      idx,
      { linha: idx.linha('LI.VOC')!, idioma: 'en' },
      'LI.VOC.02',
      {},
      AGORA,
    );
    expect(Object.keys(mudancas)).toEqual(['LI.VOC.01@en', 'LI.VOC.02@en']);
  });
  it('recusa marco de outra linha', () => {
    expect(() => posicionarAqui(idx, fon, 'MA.SEN.01', {}, AGORA)).toThrow(/não pertence/);
  });
  it('voltar para um marco anterior limpa os posteriores que tinham registro', () => {
    const antes = estados({
      'LG.FON.01': 'consolidado',
      'LG.FON.02': 'consolidado',
      'LG.FON.03': 'consolidado',
      'LG.FON.04': 'em-desenvolvimento',
    });
    const mudancas = posicionarAqui(idx, fon, 'LG.FON.02', antes, AGORA);
    expect(mudancas['LG.FON.02']!.estado).toBe('em-desenvolvimento');
    expect(mudancas['LG.FON.03']!.estado).toBe('nao-observado');
    expect(mudancas['LG.FON.04']!.estado).toBe('nao-observado');
    const pos = posicaoDaLinha(idx, fon, { ...antes, ...mudancas }, 5, 'Montessori');
    expect(pos.fronteira).toBe('LG.FON.02');
  });
});

describe('avisos das trilhas de língua', () => {
  it('avisa quando passa do máximo de trilhas ativas', () => {
    const avisos = avisosTrilhas(
      idx,
      { trilhas: ['en', 'fr', 'la'] },
      7,
      estados({ 'LG.FON.01': 'consolidado' }),
    );
    expect(avisos.some((a) => a.includes('Mais de 2'))).toBe(true);
  });
  it('avisa sobre latim antes dos 6 anos e antes da leitura em andamento', () => {
    const avisos = avisosTrilhas(idx, { trilhas: ['la'] }, 5, {});
    expect(avisos).toHaveLength(2);
    expect(
      avisosTrilhas(idx, { trilhas: ['la'] }, 6, estados({ 'LG.FON.01': 'em-desenvolvimento' })),
    ).toEqual([]);
  });
});

// #143 (TEL-2): só a linha ativa abre; as outras viram "Nome: X de Y".
describe('linha ativa da jornada', () => {
  const marcoSit = (estado: EstadoMarco, ativo = false) =>
    ({ estado, ativo }) as PosicaoLinha['marcos'][number];
  /** Posição mínima: só o que `escolherLinhaAtiva` lê (marcos, ativos e total). */
  const pos = (estadosDosMarcos: EstadoMarco[], ativos: string[] = []): PosicaoLinha => ({
    marcos: estadosDosMarcos.map((e) => marcoSit(e)),
    fronteira: null,
    ativos,
    consolidados: estadosDosMarcos.filter((e) => e === 'consolidado').length,
    total: estadosDosMarcos.length,
  });
  const linha = (id: string, p: PosicaoLinha) => ({ id, posicao: p });

  it('a linha com marco em desenvolvimento vence a primeira da ordem', () => {
    const r = escolherLinhaAtiva([
      linha('A', pos(['nao-observado'], ['a1'])),
      linha('B', pos(['nao-observado'], ['b1'])),
      linha('C', pos(['consolidado', 'em-desenvolvimento'], ['c2'])),
    ]);
    expect(r).toBe('C');
  });
  it('duas em desenvolvimento: vence a primeira na ordem do conteúdo', () => {
    const r = escolherLinhaAtiva([
      linha('A', pos(['nao-observado'], ['a1'])),
      linha('B', pos(['em-desenvolvimento'], ['b1'])),
      linha('C', pos(['em-desenvolvimento'], ['c1'])),
    ]);
    expect(r).toBe('B');
  });
  it('sem nenhuma em desenvolvimento, vence a primeira com marco ativo', () => {
    const r = escolherLinhaAtiva([
      linha('A', pos(['consolidado'], [])),
      linha('B', pos(['consolidado', 'nao-observado'], ['b2'])),
      linha('C', pos(['nao-observado'], ['c1'])),
    ]);
    expect(r).toBe('B');
  });
  it('tudo consolidado: vence a primeira com marcos', () => {
    const r = escolherLinhaAtiva([
      linha('A', pos(['consolidado'])),
      linha('B', pos(['consolidado', 'consolidado'])),
    ]);
    expect(r).toBe('A');
  });
  it('linha sem marcos (total 0) nunca é a ativa, mesmo sendo a primeira', () => {
    const r = escolherLinhaAtiva([
      linha('vazia', pos([])),
      linha('B', pos(['nao-observado'], ['b1'])),
    ]);
    expect(r).toBe('B');
  });
  it('lista vazia ou só com linhas sem marcos: nenhuma ativa', () => {
    expect(escolherLinhaAtiva([])).toBeNull();
    expect(escolherLinhaAtiva([linha('A', pos([])), linha('B', pos([]))])).toBeNull();
  });

  /** Posições reais do conteúdo de teste para uma idade e estados dados. */
  const linhasReais = (idade: number, e: EstadosCrianca) =>
    pistasDaCrianca(idx, familia(), crianca()).map((p) => ({
      id: idPista(p),
      posicao: posicaoDaLinha(idx, p, e, idade, 'Montessori'),
    }));

  it('criança de 2 anos, sem registro: devolve uma linha que existe (a primeira com marcos)', () => {
    const linhas = linhasReais(2, {});
    const r = escolherLinhaAtiva(linhas);
    expect(r).toBe('LG.FON');
    expect(linhas.map((l) => l.id)).toContain(r);
  });
  it('criança de 8 anos, quase tudo consolidado: vence a primeira com marco ativo', () => {
    const linhas = linhasReais(
      8,
      estados({
        'LG.FON.01': 'consolidado',
        'LG.FON.02': 'consolidado',
        'LG.FON.03': 'consolidado',
        'LG.FON.04': 'consolidado',
        'MA.SEN.01': 'consolidado',
      }),
    );
    expect(escolherLinhaAtiva(linhas)).toBe('MA.SEN');
  });
  it('criança de 8 anos com tudo consolidado: a primeira com marcos', () => {
    const tudo = estados(
      Object.fromEntries(
        ['LG.FON.01', 'LG.FON.02', 'LG.FON.03', 'LG.FON.04', 'MA.SEN.01', 'MA.SEN.02'].map((m) => [
          m,
          'consolidado' as const,
        ]),
      ),
    );
    expect(escolherLinhaAtiva(linhasReais(8, tudo))).toBe('LG.FON');
  });
});

describe('linhas abertas na jornada', () => {
  const visiveis = ['A', 'B', 'C'];
  it('primeira abertura (nada guardado): só a ativa', () => {
    expect([...linhasAbertas('B', null, visiveis)]).toEqual(['B']);
  });
  it('sem linha ativa e nada guardado: nenhuma aberta', () => {
    expect(linhasAbertas(null, null, visiveis).size).toBe(0);
  });
  it('depois do redesenho vale exatamente o que a pessoa deixou aberto, filtrado pelos ids que existem', () => {
    const r = linhasAbertas('B', new Set(['B', 'C', 'sumiu']), visiveis);
    expect([...r].sort()).toEqual(['B', 'C']);
  });
  it('a pessoa fechou a ativa: ela NÃO reabre', () => {
    const r = linhasAbertas('B', new Set(['C']), visiveis);
    expect(r.has('B')).toBe(false);
    expect([...r]).toEqual(['C']);
  });
  it('conjunto guardado vazio (a pessoa fechou tudo) segue vazio, sem recalcular a ativa', () => {
    expect(linhasAbertas('B', new Set(), visiveis).size).toBe(0);
  });
});
