// "Atividades já feitas" (#240): quais atividades uma criança já fez, para o selo e o filtro da lista e para o
// gerador preferir as inéditas. Tudo deriva das sessões já registradas (`registradaEm`, §5.5): nenhum campo novo
// e nenhuma mudança de backup. Funções puras; "agora" e "hoje" chegam por parâmetro.
import { dataLocalISO, dataValida } from './datas';
import { sessaoRegistrada } from './registro';
import type { Atividade, Sessao } from './tipos';

/** Uma realização: a sessão, o dia local dela (data de `criadaEm`) e se dá para desfazer só com ela. */
export interface RegistroFeito {
  sessaoId: string;
  /** AAAA-MM-DD no fuso do aparelho */
  data: string;
  /** só a avulsa de uma atividade: apagar não leva outras atividades junto */
  desfazivel: boolean;
}

export interface ResumoFeitas {
  vezes: number;
  ultima: string | null;
  /** do mais recente ao mais antigo */
  registros: RegistroFeito[];
}

export type FiltroFeitas = 'todas' | 'ineditas' | 'feitas' | 'repetir';

/** "Para repetir": feita e a última vez há pelo menos tantos meses (valor leve, reversível). */
export const MESES_PARA_REPETIR = 3;

/**
 * Por atividade, o que a criança já fez. Só conta sessão registrada dela; planejada ou impressa não conta (CA 2).
 * Sessões de outra criança e ids que não existem no conteúdo são irrelevantes aqui: o resumo é só por id.
 */
export function resumoDeFeitas(
  sessoes: Sessao[],
  criancaId: string,
  /** ids de sessões que geraram eventos de marco: apagar levaria a observação junto, então não se desfaz por aqui */
  sessoesComEventos: ReadonlySet<string> = new Set(),
): Map<string, ResumoFeitas> {
  const mapa = new Map<string, ResumoFeitas>();
  for (const s of sessoes) {
    if (s.criancaId !== criancaId || !sessaoRegistrada(s)) continue;
    const quando = new Date(s.criadaEm);
    if (Number.isNaN(quando.getTime())) continue; // dado importado estranho: ignora em vez de quebrar a lista
    const data = dataLocalISO(quando);
    // Desfazer apaga a sessão inteira: só vale para o registro "seco" que o Marcar como feita grava. Avulsa com
    // anotações, duração real ou engajamento foi registrada pela ficha completa e se perderia sem aviso.
    const desfazivel =
      s.tipo === 'avulsa' &&
      s.atividadeIds.length === 1 &&
      !sessoesComEventos.has(s.id) &&
      !s.anotacoes?.trim() &&
      s.duracaoReal === undefined &&
      s.engajamento === undefined;
    for (const id of new Set(s.atividadeIds)) {
      const atual = mapa.get(id) ?? { vezes: 0, ultima: null, registros: [] };
      atual.registros.push({ sessaoId: s.id, data, desfazivel });
      mapa.set(id, atual);
    }
  }
  for (const r of mapa.values()) {
    r.registros.sort(
      (a, b) => b.data.localeCompare(a.data) || a.sessaoId.localeCompare(b.sessaoId),
    );
    r.vezes = r.registros.length;
    r.ultima = r.registros[0]?.data ?? null;
  }
  return mapa;
}

export function situacao(resumo: ResumoFeitas | undefined): 'inedita' | 'feita' {
  return resumo && resumo.vezes > 0 ? 'feita' : 'inedita';
}

/** Ids feitos pela criança, para o gerador (peso, nunca proibição, CA 9). */
export function atividadesFeitas(sessoes: Sessao[], criancaId: string): Set<string> {
  return new Set(resumoDeFeitas(sessoes, criancaId).keys());
}

/** "12/11" a partir de AAAA-MM-DD. */
export function diaMes(data: string): string {
  const [, m, d] = data.split('-');
  return `${d}/${m}`;
}

/** "12/11/2026" a partir de AAAA-MM-DD. */
export function dataCompleta(data: string): string {
  const [a, m, d] = data.split('-');
  return `${d}/${m}/${a}`;
}

export function textoSelo(resumo: ResumoFeitas | undefined): string {
  if (!resumo || resumo.vezes === 0 || !resumo.ultima) return 'Inédita';
  return `Feita ${resumo.vezes}x, última em ${diaMes(resumo.ultima)}`;
}

/** Meses inteiros entre duas datas AAAA-MM-DD locais (o dia do mês conta: 12/09 a 11/12 são 2 meses). */
export function mesesDesdeUltima(ultima: string, agora: string): number {
  const [ua, um, ud] = ultima.split('-').map(Number);
  const [aa, am, ad] = agora.split('-').map(Number);
  if ([ua, um, ud, aa, am, ad].some((n) => n === undefined || Number.isNaN(n))) return 0;
  const meses = (aa! - ua!) * 12 + (am! - um!) - (ad! < ud! ? 1 : 0);
  return Math.max(0, meses);
}

/** Dica de Preparar sessão (#240): "feita há N meses" a partir de 1 mês; só exibe, nada é excluído por isso. */
export function dicaDeFeita(resumo: ResumoFeitas | undefined, hoje: string): string[] {
  const meses = resumo?.ultima ? mesesDesdeUltima(resumo.ultima, hoje) : 0;
  return meses >= 1 ? [`feita há ${meses} ${meses === 1 ? 'mês' : 'meses'}`] : [];
}

export function paraRepetir(resumo: ResumoFeitas | undefined, agora: string): boolean {
  return !!resumo?.ultima && mesesDesdeUltima(resumo.ultima, agora) >= MESES_PARA_REPETIR;
}

/** `agora` é a data local de hoje (AAAA-MM-DD). */
export function filtrarPorFeitas(
  atividades: Atividade[],
  resumos: Map<string, ResumoFeitas>,
  filtro: FiltroFeitas,
  agora: string,
): Atividade[] {
  if (filtro === 'todas') return atividades;
  return atividades.filter((a) => {
    const r = resumos.get(a.id);
    if (filtro === 'ineditas') return situacao(r) === 'inedita';
    if (filtro === 'feitas') return situacao(r) === 'feita';
    return paraRepetir(r, agora);
  });
}

export type ProblemaDataFeita = 'vazia' | 'formato' | 'futura';

export const MENSAGEM_DATA_FEITA: Record<ProblemaDataFeita, string> = {
  vazia: 'Escolha a data em que foi feita.',
  formato: 'Informe uma data que exista no calendário.',
  futura: 'A data não pode ser no futuro.',
};

/** Hoje é aceito (marcar na hora); vazia, inexistente ou futura é recusada. */
export function problemaDeDataFeita(texto: string, hoje: Date): ProblemaDataFeita | null {
  if (texto.trim() === '') return 'vazia';
  if (!dataValida(texto)) return 'formato';
  return texto > dataLocalISO(hoje) ? 'futura' : null;
}
