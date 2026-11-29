// Família fictícia SÓ para testes (ADR 0040): o app não oferece mais "família de exemplo". Fica fora de `src/`,
// então não entra no build publicado. Função pura: recebe o conteúdo e a data de hoje, então as idades nunca
// "envelhecem". Ids (`exemplo-ana`…) e datas são os de antes, para os testes e os e2e não mudarem de comportamento.
import type { Repositorio } from '../../src/dados/repositorio';
import type { IndiceConteudo } from '../../src/domain/conteudo';
import { dataLocalISO } from '../../src/domain/datas';
import { posicionarAqui } from '../../src/domain/jornada';
import { montarRegistro, observacoesDaSessao } from '../../src/domain/registro';
import { gerarCodigoSessao } from '../../src/domain/sessao';
import type {
  Atividade,
  Crianca,
  EstadosCrianca,
  EventoMarco,
  Familia,
  Sessao,
} from '../../src/domain/tipos';

export interface DadosFamiliaTeste {
  familia: Familia;
  criancas: Crianca[];
  estados: { criancaId: string; estados: EstadosCrianca }[];
  sessoes: Sessao[];
  /** observações das sessões já registradas (#11); o posicionamento é gravado a partir de `estados` */
  historico: EventoMarco[];
}

interface Modelo {
  id: string;
  nome: string;
  anos: number;
  meses: number;
  /** linha → marco onde a criança "está" */
  posicoes: Record<string, string>;
}

const ANA: Modelo = {
  id: 'exemplo-ana',
  nome: 'Ana',
  anos: 5,
  meses: 4,
  posicoes: { 'LG.FON': 'LG.FON.04', 'MA.SEN': 'MA.SEN.06' },
};
const THEO: Modelo = {
  id: 'exemplo-theo',
  nome: 'Theo',
  anos: 7,
  meses: 3,
  posicoes: { 'LG.FON': 'LG.FON.05', 'MA.SEN': 'MA.SEN.07' },
};
const MODELOS = [ANA, THEO];

const HORA = 3_600_000;
const DIA = 24 * HORA;

/** Volta anos e meses no calendário, sem cair num dia inexistente (ex.: 31 de fevereiro). */
function nascimentoPara(hoje: Date, anos: number, meses: number): string {
  const total = hoje.getFullYear() * 12 + hoje.getMonth() - anos * 12 - meses;
  const ano = Math.floor(total / 12);
  const mes = total % 12;
  const ultimoDia = new Date(ano, mes + 1, 0).getDate();
  return dataLocalISO(new Date(ano, mes, Math.min(hoje.getDate(), ultimoDia)));
}

/** Nome fictício da família de teste. */
export const EDUCADOR_TESTE = 'Marina';

export function criarFamiliaDeTeste(idx: IndiceConteudo, hoje: Date): DadosFamiliaTeste {
  const agora = hoje.toISOString();
  const familia: Familia = {
    educador: EDUCADOR_TESTE,
    vertentePrincipal: 'Montessori',
    inspiracoes: ['Charlotte Mason'],
    idiomasEducador: [],
    criadaEm: agora,
  };

  const criancas: Crianca[] = MODELOS.map((m) => ({
    id: m.id,
    nome: m.nome,
    nascimento: nascimentoPara(hoje, m.anos, m.meses),
    letra: null,
    trilhas: [],
  }));

  // A jornada foi posicionada há duas semanas, como faria uma família que já usa o app.
  const posicionadoEm = new Date(hoje.getTime() - 14 * DIA).toISOString();
  const estados = MODELOS.map((m) => {
    let atual: EstadosCrianca = {};
    for (const [linhaId, marcoId] of Object.entries(m.posicoes)) {
      const linha = idx.linha(linhaId);
      // Se o conteúdo mudar e o marco sumir, a linha fica sem posição em vez de quebrar a família de teste.
      if (!linha || !idx.marco(marcoId)) continue;
      atual = { ...atual, ...posicionarAqui(idx, { linha }, marcoId, atual, posicionadoEm) };
    }
    return { criancaId: m.id, estados: atual };
  });

  // Primeiro as atividades dos marcos em que a criança está; depois as das mesmas linhas (revisão).
  // Nunca uma atividade de outra trilha: quem usa a família de teste para entender o app veria uma incoerência.
  const daCrianca = (m: Modelo): Atividade[] => {
    const dosMarcos = Object.values(m.posicoes).flatMap((marcoId) =>
      idx.atividadesDoMarco(marcoId),
    );
    const dasLinhas = Object.keys(m.posicoes).flatMap((linhaId) => idx.atividadesDaLinha(linhaId));
    return [...new Set([...dosMarcos, ...dasLinhas])];
  };
  // Duas sessões já registradas e uma por registrar: dá para ver o "Registrada ✓", o registro por correção e,
  // registrando mais uma sessão da Ana, o selo "parece pronto" (§5.2).
  const planos: {
    modelo: Modelo;
    atividade: Atividade | undefined;
    diasAtras: number;
    registrada: boolean;
  }[] = [
    { modelo: ANA, atividade: daCrianca(ANA)[0], diasAtras: 10, registrada: true },
    { modelo: THEO, atividade: daCrianca(THEO)[0], diasAtras: 6, registrada: true },
    { modelo: ANA, atividade: daCrianca(ANA)[1], diasAtras: 3, registrada: false },
  ];

  const sessoes: Sessao[] = [];
  const historico: EventoMarco[] = [];
  for (const { modelo, atividade, diasAtras, registrada } of planos) {
    if (!atividade) continue;
    const criadaEm = new Date(hoje.getTime() - diasAtras * DIA);
    const codigo = gerarCodigoSessao(
      modelo.nome,
      criadaEm,
      sessoes.map((s) => s.codigo),
    );
    const sessao: Sessao = {
      id: `exemplo-sessao-${sessoes.length + 1}`,
      codigo,
      criancaId: modelo.id,
      criadaEm: criadaEm.toISOString(),
      duracaoMin: atividade.duracaoMin,
      foco: 'equilibrado',
      atividadeIds: [atividade.id],
      livroId: null,
    };
    if (!registrada) {
      sessoes.push(sessao);
      continue;
    }
    // O registro de teste passa pelas mesmas regras do app: só observações, nenhum estado muda.
    const ficha = observacoesDaSessao(sessao, idx);
    const registro = montarRegistro(
      sessao,
      ficha,
      {
        estados: Object.fromEntries(ficha.map((o) => [o.chave, 'consolidado'])),
        duracaoReal: sessao.duracaoMin,
        engajamento: 'bom',
        anotacoes: 'Pediu para repetir no dia seguinte.',
      },
      new Date(criadaEm.getTime() + 2 * HORA).toISOString(),
    );
    sessoes.push(registro.sessao);
    historico.push(...registro.eventos);
  }

  return { familia, criancas, estados, sessoes, historico };
}

/**
 * Grava a família de teste pelo repositório, só com os métodos públicos (o app não tem mais "carregar exemplo").
 * Mesma ordem de antes: primeiro o posicionamento de cada criança, depois as observações das sessões registradas,
 * que é a ordem que o selo "parece pronto" lê (§5.2).
 */
export async function semearFamiliaDeTeste(
  repo: Repositorio,
  dados: DadosFamiliaTeste,
): Promise<void> {
  await repo.salvarFamilia(dados.familia);
  for (const c of dados.criancas) await repo.salvarCrianca(c);
  for (const e of dados.estados) await repo.atualizarEstados(e.criancaId, e.estados);
  for (const s of dados.sessoes) {
    await repo.salvarSessao(s);
    const eventos = dados.historico.filter((h) => h.sessaoId === s.id);
    if (eventos.length > 0) await repo.registrarSessao(s, eventos);
  }
}
