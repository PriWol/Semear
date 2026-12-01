import { describe, expect, it } from 'vitest';
import { marcosVisiveis, revisaVisivel, validarConteudo } from '../src/domain/conteudo';
import { carregarConteudo, carregarConteudoBruto } from '../src/conteudo';
import type { Atividade, Marco, OrientacaoPais, Referencia } from '../src/domain/tipos';
import { CADERNOS } from '../src/tesouro';
import { atividade, conteudoBase, indiceBase, marco } from './fabricas';

const IDS_CADERNOS = CADERNOS.map((c) => c.id);

function marcosPorLinha() {
  const porLinha = new Map<string, Marco[]>();
  for (const m of carregarConteudo().marcos) {
    porLinha.set(m.linha, [...(porLinha.get(m.linha) ?? []), m]);
  }
  for (const marcos of porLinha.values()) marcos.sort((x, y) => x.ordem - y.ordem);
  return porLinha;
}

describe('conteúdo real (app/content)', () => {
  // Este teste é a "porta de qualidade" do conteúdo (ADR 0005): erros quebram o CI.
  it('não tem erros de validação', () => {
    // O bruto inclui os rascunhos: eles também precisam passar na validação.
    const { erros } = validarConteudo(carregarConteudoBruto(), IDS_CADERNOS);
    expect(erros).toEqual([]);
  });
  // O motor de jornada segue só a `ordem` dentro da linha (domain/jornada.ts), então uma ordem
  // que contradiz a idade típica ou os pré-requisitos trava a sugestão de sessões da criança.
  it('mantém a idade típica sem diminuir ao longo da ordem de cada linha', () => {
    const fora: string[] = [];
    for (const marcos of marcosPorLinha().values()) {
      let anterior = 0;
      for (const m of marcos) {
        if (m.idadeTipica < anterior) fora.push(m.id);
        anterior = m.idadeTipica;
      }
    }
    expect(fora).toEqual([]);
  });
  it('põe todo pré-requisito da mesma linha antes do marco na ordem', () => {
    const fora: string[] = [];
    for (const marcos of marcosPorLinha().values()) {
      const ordemDe = new Map(marcos.map((m) => [m.id, m.ordem]));
      for (const m of marcos) {
        for (const pre of m.preRequisitos) {
          const ordemPre = ordemDe.get(pre);
          if (ordemPre !== undefined && ordemPre >= m.ordem) fora.push(`${m.id} <- ${pre}`);
        }
      }
    }
    expect(fora).toEqual([]);
  });
  it('linhas de Matemática novas têm marcos, pré-requisitos que existem e ordem que acompanha a idade', () => {
    const { marcos } = carregarConteudo();
    const ids = new Set(marcos.map((m) => m.id));
    for (const id of ['MA.OPE', 'MA.SND', 'MA.GEO', 'MA.MED']) {
      const linha = marcos.filter((m) => m.linha === id).sort((a, b) => a.ordem - b.ordem);
      expect(linha.length, id).toBeGreaterThanOrEqual(8);
      // a ordem vai de 1 a N, sem buracos (a validação só acusa repetição)
      expect(
        linha.map((m) => m.ordem),
        id,
      ).toEqual(linha.map((_, i) => i + 1));
      linha.forEach((m, i) => {
        for (const p of m.preRequisitos) expect(ids.has(p), `${m.id} → ${p}`).toBe(true);
        const anterior = linha[i - 1];
        if (anterior) expect(m.idadeTipica, m.id).toBeGreaterThanOrEqual(anterior.idadeTipica);
      });
    }
  });
  it('nenhum texto aponta para o "aviso acima" (ele só aparece em certas condições)', () => {
    // O aviso de ritmo só aparece para a vertente principal e antes da idade de introdução.
    // O texto deve trazer a idade por {idade}, e não depender do aviso estar na tela.
    for (const m of carregarConteudo().marcos) {
      const textos = Object.values(m.orientacaoPais.porVertente ?? {}).map((t) => t.comoParticipar);
      for (const t of textos) expect(t, m.id).not.toMatch(/aviso acima/i);
    }
  });
  it('LG.ESC acompanha as hipóteses de escrita: pré-requisitos existem, ordem 1..N e idade não decresce', () => {
    const { marcos } = carregarConteudo();
    const ids = new Set(marcos.map((m) => m.id));
    const linha = marcos.filter((m) => m.linha === 'LG.ESC').sort((a, b) => a.ordem - b.ordem);
    expect(linha.length).toBeGreaterThanOrEqual(8);
    expect(linha.map((m) => m.ordem)).toEqual(linha.map((_, i) => i + 1));
    linha.forEach((m, i) => {
      for (const p of m.preRequisitos) expect(ids.has(p), `${m.id} → ${p}`).toBe(true);
      const anterior = linha[i - 1];
      if (anterior) expect(m.idadeTipica, m.id).toBeGreaterThanOrEqual(anterior.idadeTipica);
    });
  });
  it('tem as atividades de exemplo publicadas', () => {
    const ids = carregarConteudo().atividades.map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining(['atv-caca-silabas', 'atv-feira-numeros']));
  });
});

describe('validarConteudo', () => {
  it('conteúdo de teste é válido', () => {
    expect(validarConteudo(conteudoBase()).erros).toEqual([]);
  });

  it('acusa ids repetidos', () => {
    const c = conteudoBase();
    c.marcos.push(marco('LG.FON.01', 9));
    expect(validarConteudo(c).erros).toContain('Marco com id repetido: LG.FON.01');
  });

  it('acusa ordem repetida na mesma linha', () => {
    const c = conteudoBase();
    c.marcos.push(marco('LG.FON.09', 1));
    expect(validarConteudo(c).erros.some((e) => e.includes('ordem 1 repetida'))).toBe(true);
  });

  it('acusa marco em linha inexistente', () => {
    const c = conteudoBase();
    c.marcos.push(marco('XX.YYY.01', 1));
    expect(validarConteudo(c).erros).toContain('Marco XX.YYY.01: linha XX.YYY não existe');
  });

  it('pré-requisito ainda não escrito é só aviso', () => {
    const c = conteudoBase();
    c.marcos.push(marco('LG.FON.05', 5, { preRequisitos: ['LG.LET.03'] }));
    const r = validarConteudo(c);
    expect(r.erros).toEqual([]);
    expect(r.avisos).toContain('Marco LG.FON.05: pré-requisito LG.LET.03 ainda não existe');
  });

  it('acusa atividade com marco inexistente', () => {
    const c = conteudoBase();
    c.atividades.push(atividade('atv-x', ['LG.FON.99']));
    expect(validarConteudo(c).erros).toContain('Atividade atv-x: marco LG.FON.99 não existe');
  });

  it('acusa folha de contar cuja resposta não está nas opções', () => {
    const c = conteudoBase();
    c.atividades.push(
      atividade('atv-y', ['MA.SEN.01'], {
        folhas: [
          {
            tipo: 'contar',
            titulo: 'Conte',
            itens: [{ emoji: '🍊', quantidade: 5, opcoes: [3, 4, 6] }],
          },
        ],
      }),
    );
    expect(validarConteudo(c).erros.some((e) => e.includes('não incluem a resposta 5'))).toBe(true);
  });

  it('acusa quadro de dez acima de 20', () => {
    const c = conteudoBase();
    c.atividades.push(
      atividade('atv-z', ['MA.SEN.01'], {
        folhas: [{ tipo: 'quadro-dez', titulo: 'Q', numeros: [25] }],
      }),
    );
    expect(validarConteudo(c).erros.some((e) => e.includes('de 0 a 20'))).toBe(true);
  });

  it('rascunhos geram aviso, não erro', () => {
    const c = conteudoBase();
    c.atividades.push(
      atividade('atv-r', ['MA.SEN.01'], { autoria: { origem: 'ia', status: 'rascunho' } }),
    );
    const r = validarConteudo(c);
    expect(r.erros).toEqual([]);
    expect(r.avisos.some((a) => a.includes('atv-r'))).toBe(true);
  });

  it('atividade sem marco só vale como complementar de domínio sem jornada, com categoria válida', () => {
    const ok = atividade('c-ok', [], { dominio: 'AR', categoria: 'Canto' });
    expect(validarConteudo(conteudoBase({ atividades: [ok] })).erros).toEqual([]);
    const casos = [
      atividade('c1', []),
      atividade('c2', [], { dominio: 'XX', categoria: 'Canto' }),
      atividade('c3', [], { dominio: 'LG', categoria: 'Canto' }),
      atividade('c4', [], { dominio: 'AR', categoria: 'Inexistente' }),
    ];
    for (const a of casos) {
      expect(validarConteudo(conteudoBase({ atividades: [a] })).erros, a.id).toHaveLength(1);
    }
  });

  it('acusa material impresso com páginas invertidas ou volume inválido', () => {
    const base = { dominio: 'AR', categoria: 'Canto' };
    const ruim = [
      { volume: 4, unidade: 1, paginas: [9, 6] as [number, number] },
      { volume: 0, unidade: 1, paginas: [1, 2] as [number, number] },
    ];
    const malformados = [
      { volume: 4, unidade: 1 },
      { volume: 4, unidade: 1, paginas: [1.5, 3] },
    ];
    for (const m of [...ruim, ...(malformados as unknown as (typeof ruim)[number][])]) {
      const a = atividade('m', [], { ...base, materialImpresso: m });
      expect(validarConteudo(conteudoBase({ atividades: [a] })).erros).toHaveLength(1);
    }
  });
});

describe('validarConteudo: material impresso de caderno (#118)', () => {
  const base = { dominio: 'AR', categoria: 'Canto' };
  const erros = (m: unknown) =>
    validarConteudo(
      conteudoBase({
        atividades: [
          atividade('m', [], { ...base, materialImpresso: m as Atividade['materialImpresso'] }),
        ],
      }),
      ['atividades-2-anos'],
    ).erros;

  it('aceita caderno conhecido com unidade e páginas válidas', () => {
    expect(erros({ caderno: 'atividades-2-anos', unidade: 8, paginas: [30, 35] })).toEqual([]);
  });
  it('recusa caderno inexistente, volume junto com caderno, nenhum dos dois e dados ruins', () => {
    const ruins = [
      { caderno: 'nao-existe', unidade: 1, paginas: [1, 2] },
      { caderno: 'atividades-2-anos', volume: 4, unidade: 1, paginas: [1, 2] },
      { unidade: 1, paginas: [1, 2] },
      { caderno: '', unidade: 1, paginas: [1, 2] },
      { caderno: 7, unidade: 1, paginas: [1, 2] },
      { caderno: 'atividades-2-anos', unidade: 0, paginas: [1, 2] },
      { caderno: 'atividades-2-anos', unidade: 1, paginas: [5, 2] },
      { caderno: 'atividades-2-anos', unidade: 1, paginas: [1.5, 2] },
    ];
    for (const m of ruins) expect(erros(m), JSON.stringify(m)).toHaveLength(1);
  });
  it('sem a lista de cadernos conhecidos, recusa qualquer caderno (falha segura)', () => {
    const a = atividade('m', [], {
      ...base,
      materialImpresso: { caderno: 'atividades-2-anos', unidade: 1, paginas: [1, 2] },
    });
    expect(validarConteudo(conteudoBase({ atividades: [a] })).erros).toHaveLength(1);
  });
});

describe('validarConteudo: orientação para os pais e referências', () => {
  const referencia = (id: string, extra: Partial<Referencia> = {}): Referencia => ({
    id,
    autores: 'AUTORA, Ana',
    titulo: 'Obra',
    ano: 2000,
    veiculo: 'São Paulo: Editora',
    ...extra,
  });
  const orientacao = (extra: Partial<OrientacaoPais> = {}): OrientacaoPais => ({
    porQueImporta: 'a',
    comoParticipar: 'b',
    sinaisDeAtencao: 'c',
    referencias: ['r1'],
    ...extra,
  });
  const comOrientacao = (o: OrientacaoPais, referencias = [referencia('r1')]) =>
    conteudoBase({
      marcos: [marco('LG.FON.01', 1, { orientacaoPais: o })],
      atividades: [], // as de conteudoBase citam marcos que este teste não declara
      referencias,
    });

  it('orientação completa e referência existente são válidas', () => {
    expect(validarConteudo(comOrientacao(orientacao())).erros).toEqual([]);
  });

  it('acusa marco sem orientação para os pais (obrigatória em todo marco)', () => {
    const c = conteudoBase({ atividades: [] });
    c.marcos = [marco('LG.FON.01', 1, { orientacaoPais: undefined })];
    expect(validarConteudo(c).erros).toContain(
      'Marco LG.FON.01: falta a orientação para os pais (obrigatória em todo marco)',
    );
  });

  it('acusa referência citada que não existe no catálogo', () => {
    const c = comOrientacao(orientacao({ referencias: ['nao-existe'] }));
    expect(validarConteudo(c).erros).toContain(
      'Marco LG.FON.01: referência "nao-existe" não existe no catálogo',
    );
  });

  it('aceita citação com páginas (#147), inclusive dentro da vertente', () => {
    const c = comOrientacao(
      orientacao({
        referencias: ['r1', { id: 'r1', paginas: '53 e 79–80' }],
        porVertente: {
          Waldorf: { comoParticipar: 'x', referencias: [{ id: 'r1', paginas: '83' }] },
        },
      }),
    );
    expect(validarConteudo(c).erros).toEqual([]);
  });

  it('acusa citação com id inexistente', () => {
    const c = comOrientacao(orientacao({ referencias: [{ id: 'nao-existe', paginas: '1' }] }));
    expect(validarConteudo(c).erros).toContain(
      'Marco LG.FON.01: referência "nao-existe" não existe no catálogo',
    );
  });

  it.each([
    ['vazio', ''],
    ['só espaços', '  '],
    ['número', 83],
    ['longo demais', '1234567890123456789012'],
    ['com HTML', '<b>83</b>'],
    ['com letras', 'ver cap. 3'],
  ])('recusa páginas inválidas: %s', (_nome, paginas) => {
    const o = orientacao({
      referencias: [{ id: 'r1', paginas }] as unknown as OrientacaoPais['referencias'],
    });
    expect(validarConteudo(comOrientacao(o)).erros).toContain(
      'Marco LG.FON.01: citação da referência "r1" com "paginas" inválido',
    );
  });

  it('recusa chave extra na citação e citação que não é texto nem objeto', () => {
    const extra = orientacao({
      referencias: [
        { id: 'r1', paginas: '1', url: 'x' },
      ] as unknown as OrientacaoPais['referencias'],
    });
    expect(validarConteudo(comOrientacao(extra)).erros).toContain(
      'Marco LG.FON.01: citação da referência "r1" com chave desconhecida "url"',
    );
    const lixo = orientacao({ referencias: [42] as unknown as OrientacaoPais['referencias'] });
    expect(validarConteudo(comOrientacao(lixo)).erros).toContain(
      'Marco LG.FON.01: citação de referência inválida (esperado texto ou { id, paginas })',
    );
  });

  it('acusa referência inexistente também dentro do texto de uma vertente', () => {
    const c = comOrientacao(
      orientacao({
        porVertente: { Waldorf: { comoParticipar: 'x', referencias: ['nao-existe'] } },
      }),
    );
    expect(validarConteudo(c).erros).toContain(
      'Marco LG.FON.01: referência "nao-existe" não existe no catálogo',
    );
  });

  it('acusa vertente desconhecida (dado de fora é validado)', () => {
    const o = orientacao({
      porVertente: { Esotérica: { comoParticipar: 'x', referencias: [] } },
    } as unknown as Partial<OrientacaoPais>);
    expect(validarConteudo(comOrientacao(o)).erros).toContain(
      'Marco LG.FON.01: vertente "Esotérica" desconhecida na orientação para os pais',
    );
  });

  it('acusa texto vazio na orientação', () => {
    const c = comOrientacao(orientacao({ comoParticipar: '  ' }));
    expect(validarConteudo(c).erros).toContain(
      'Marco LG.FON.01: orientação para os pais com "comoParticipar" vazio',
    );
  });

  it('acusa orientação sem a lista de referências (a tela quebraria)', () => {
    const o = orientacao();
    delete (o as Partial<OrientacaoPais>).referencias;
    expect(validarConteudo(comOrientacao(o)).erros).toContain(
      'Marco LG.FON.01: orientação para os pais com "referencias" que não é uma lista',
    );
  });

  it('não lança com vertente nula ou malformada: reporta erro', () => {
    const ruins = [
      { Waldorf: null },
      { Waldorf: { comoParticipar: 'x' } }, // sem a lista de referências
    ] as unknown as OrientacaoPais['porVertente'][];
    for (const porVertente of ruins) {
      const c = comOrientacao(orientacao({ porVertente }));
      expect(() => validarConteudo(c)).not.toThrow();
      expect(validarConteudo(c).erros, JSON.stringify(porVertente)).toHaveLength(1);
    }
  });

  it('recusa asterisco nos campos da referência (deformaria o itálico do ABNT)', () => {
    const r = referencia('r1', { titulo: 'Obra *especial*' });
    expect(validarConteudo(comOrientacao(orientacao(), [r])).erros).toContain(
      'Referência r1: autores, título e veículo não podem conter "*"',
    );
  });

  it('acusa {idade} num texto cuja vertente não tem idade de introdução no marco', () => {
    const c = comOrientacao(
      orientacao({
        porVertente: {
          Waldorf: { comoParticipar: 'Por volta dos {idade} anos.', referencias: [] },
        },
      }),
    );
    expect(validarConteudo(c).erros).toContain(
      'Marco LG.FON.01: texto da vertente Waldorf usa {idade}, mas o marco não tem idadeIntroducao dessa vertente',
    );
    c.marcos[0]!.idadeIntroducao = { Waldorf: 7 };
    expect(validarConteudo(c).erros).toEqual([]);
  });

  it('acusa id de referência repetido', () => {
    const c = comOrientacao(orientacao(), [referencia('r1'), referencia('r1')]);
    expect(validarConteudo(c).erros).toContain('Referência com id repetido: r1');
  });

  it('acusa referência com dados incompletos ou ano inválido', () => {
    const ruins = [
      referencia('r1', { autores: '' }),
      referencia('r1', { titulo: ' ' }),
      referencia('r1', { veiculo: '' }),
      referencia('r1', { ano: 20 }),
    ];
    for (const r of ruins) {
      expect(
        validarConteudo(comOrientacao(orientacao(), [r])).erros,
        JSON.stringify(r),
      ).toHaveLength(1);
    }
  });

  it('só aceita link https (o link vira href na tela)', () => {
    const ruins = ['javascript:alert(1)', 'http://exemplo.gov.br', 'exemplo.gov.br'];
    for (const link of ruins) {
      const c = comOrientacao(orientacao(), [referencia('r1', { link })]);
      expect(validarConteudo(c).erros, link).toHaveLength(1);
    }
    const ok = comOrientacao(orientacao(), [referencia('r1', { link: 'https://exemplo.gov.br' })]);
    expect(validarConteudo(ok).erros).toEqual([]);
  });
});

describe('marcosVisiveis / revisaVisivel (marco em rascunho não aparece)', () => {
  const idx = indiceBase();
  const a = atividade('x', ['DI.CAD.04', 'LG.FON.01', 'LG.FON.02'], {
    revisa: ['DI.CAD.05', 'MA.SEN.01'],
  });

  it('mantém a ordem e descarta ids que não estão no índice', () => {
    expect(marcosVisiveis(idx, a)).toEqual(['LG.FON.01', 'LG.FON.02']);
    expect(revisaVisivel(idx, a)).toEqual(['MA.SEN.01']);
  });
  it('sem revisão devolve lista vazia; sem marcos publicados também', () => {
    expect(revisaVisivel(idx, atividade('y', ['LG.FON.01']))).toEqual([]);
    expect(marcosVisiveis(idx, atividade('z', ['DI.CAD.01']))).toEqual([]);
  });
});
