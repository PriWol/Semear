// Estilo do conteúdo (#147, ADR 0037): a nota interna "conferência por profissional pendente" não
// pode ficar dentro dos textos que a família lê; o estado vive em `revisao.conferenciaProfissional` e
// a tela mostra um selo único.
import { describe, expect, it } from 'vitest';
import { carregarConteudoBruto } from '../src/conteudo';
import type { Conteudo, Revisao } from '../src/domain/tipos';
import { atividade, conteudoBase, marco } from './fabricas';

/** Frases internas que não devem aparecer nos textos visíveis. */
export const FRASES_PROIBIDAS = [
  /confer[êe]ncia por profissional( de sa[úu]de)?( ainda)? pendente/i,
  /orienta[çc][ãa]o ainda sem confer[êe]ncia/i,
  /sem confer[êe]ncia/i,
  /confer[êe]ncia[^.]{0,30}pendente/i,
  /ainda n[ãa]o foram? conferid/i,
];

export interface Achado {
  item: string;
  campo: string;
  conferenciaProfissional: boolean;
}

function textosDe(valor: unknown, caminho: string, saida: [string, string][]): void {
  if (typeof valor === 'string') saida.push([caminho, valor]);
  else if (Array.isArray(valor)) valor.forEach((v, i) => textosDe(v, `${caminho}[${i}]`, saida));
  else if (typeof valor === 'object' && valor !== null)
    for (const [k, v] of Object.entries(valor)) {
      if (k === 'revisao' || k === 'id') continue; // o registro de revisão não é texto de família
      textosDe(v, caminho ? `${caminho}.${k}` : k, saida);
    }
}

/** Procura a frase interna em todos os textos de marcos e atividades. */
export function acharFrasesInternas(c: Pick<Conteudo, 'marcos' | 'atividades'>): Achado[] {
  const achados: Achado[] = [];
  const itens: { id: string; revisao?: Revisao }[] = [...c.marcos, ...c.atividades];
  for (const item of itens) {
    const textos: [string, string][] = [];
    textosDe(item, '', textos);
    for (const [campo, texto] of textos) {
      if (FRASES_PROIBIDAS.some((f) => f.test(texto)))
        achados.push({
          item: item.id,
          campo,
          conferenciaProfissional: item.revisao?.conferenciaProfissional !== undefined,
        });
    }
  }
  return achados;
}

describe('estilo do conteúdo: nota de conferência nos textos', () => {
  it('detecta a frase em marcos e atividades (e só ali)', () => {
    const c = conteudoBase({
      marcos: [
        marco('LG.FON.01', 1, {
          orientacaoPais: {
            porQueImporta: 'ok',
            comoParticipar: 'ok',
            sinaisDeAtencao: 'Converse com o pediatra. Conferência por profissional pendente.',
            referencias: [],
          },
        }),
      ],
      atividades: [
        atividade('a1', ['LG.FON.01'], {
          cuidados: 'Orientação ainda sem conferência por profissional.',
        }),
        atividade('a2', ['LG.FON.01'], { cuidados: 'Fique junto.' }),
      ],
    });
    expect(acharFrasesInternas(c).map((a) => a.item)).toEqual(['LG.FON.01', 'a1']);
  });

  // A migração (#147 Fatia B, ADR 0037) tirou a frase dos marcos e atividades: o estado vive em
  // revisao.conferenciaProfissional e a tela mostra um selo só. Os cartões do Tesouro e o aviso da
  // Biblioteca saem na fatia seguinte (lote 5) e não são varridos aqui.
  it('nenhum marco ou atividade do conteúdo real traz a frase de conferência no texto', () => {
    expect(acharFrasesInternas(carregarConteudoBruto())).toEqual([]);
  });

  // Regressão de saúde: migrar não pode apagar cuidado concreto. 450 = atividades com `cuidados`
  // não vazio em 2026-12-05, antes da migração; o piso só sobe.
  it('mantém os cuidados concretos das atividades (piso 450)', () => {
    const comCuidados = carregarConteudoBruto().atividades.filter(
      (a) => (a.cuidados ?? '').trim() !== '',
    );
    expect(comCuidados.length).toBeGreaterThanOrEqual(450);
  });

  it('cuidado de atividade nunca é só uma sobra de pontuação ou de "Não substitui o pediatra"', () => {
    const fracos = carregarConteudoBruto()
      .atividades.filter((a) => (a.cuidados ?? '').trim() !== '')
      .filter(
        (a) => (a.cuidados ?? '').replace(/n[ãa]o substitui o pediatra\.?/i, '').trim().length < 8,
      )
      .map((a) => a.id);
    expect(fracos).toEqual([]);
  });

  // Invariante central da migração (#147 Fatia B): a frase saiu do texto E o aviso foi para o campo.
  // Pisos de 2026-12-05 (149 atividades e 81 marcos migrados); só sobem. Quando a especialista conferir
  // um item, ele sai de "pendente" e o piso é revisto no mesmo PR, com o motivo.
  it('itens migrados mantêm conferenciaProfissional: { estado: "pendente" }', () => {
    const c = carregarConteudoBruto();
    const pendentes = (itens: { revisao?: Revisao }[]) =>
      itens.filter((i) => i.revisao?.conferenciaProfissional?.estado === 'pendente').length;
    expect(pendentes(c.atividades)).toBeGreaterThanOrEqual(149);
    expect(pendentes(c.marcos)).toBeGreaterThanOrEqual(81);
  });

  // Marcos: o cuidado concreto (`sinaisDeAtencao`) não pode sumir na migração. 234 = marcos com o campo
  // não vazio em 2026-12-05; o piso só sobe.
  it('mantém os sinais de atenção dos marcos (piso 234)', () => {
    const comSinais = carregarConteudoBruto().marcos.filter(
      (m) => (m.orientacaoPais?.sinaisDeAtencao ?? '').trim() !== '',
    );
    expect(comSinais.length).toBeGreaterThanOrEqual(234);
  });

  // JÁ falha: item que tem o campo não repete a nota no texto (seria o aviso duplicado).
  it('item com conferenciaProfissional não pode ter a frase no texto', () => {
    const duplicados = acharFrasesInternas(carregarConteudoBruto()).filter(
      (a) => a.conferenciaProfissional,
    );
    expect(duplicados).toEqual([]);
  });

  it('o teste pega o duplicado quando existe', () => {
    const c = conteudoBase({
      marcos: [marco('LG.FON.01', 1)],
      atividades: [
        atividade('a1', ['LG.FON.01'], {
          cuidados: 'Conferência por profissional pendente.',
          revisao: {
            estado: 'aprovado',
            por: 'P',
            em: '2026-11-08',
            conferenciaProfissional: { estado: 'pendente' },
          },
        }),
      ],
    });
    expect(acharFrasesInternas(c).filter((a) => a.conferenciaProfissional)).toHaveLength(1);
  });
});

// #147 C1-7: a página mora na referência ({ id, paginas }), nunca no corpo. O conteúdo da Caderneta (DI) ainda
// traz "pág. N" no texto; a migração acompanha a reescrita da Fatia D, e só então este teste é ativado.
describe('página só na referência (#147)', () => {
  it.todo('nenhum campo de texto da orientação aos pais contém "pág. N"');
});
