// Lista completa das sessões (#142, §5.7): agrupar por mês e filtrar por criança. Funções puras, sem tela nem banco.
import { dataLocalISO } from './datas';
import { sessaoRegistrada } from './registro';
import type { Sessao } from './tipos';

export interface GrupoMes {
  /** AAAA-MM, pelo calendário do aparelho */
  chave: string;
  /** "novembro de 2026" */
  rotulo: string;
  sessoes: Sessao[];
}

// Escritos à mão, sem Intl: o texto sai igual em qualquer navegador e no CI.
const MESES = [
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

/** "2026-03" vira "março de 2026". Chave fora do formato volta como veio. */
export function rotuloMes(chave: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(chave);
  const nome = m ? MESES[Number(m[2]) - 1] : undefined;
  return m && nome ? `${nome} de ${m[1]}` : chave;
}

/** Sem criança escolhida (`null` ou vazio) devolve todas. Não altera a lista recebida. */
export function filtrarPorCrianca(sessoes: Sessao[], criancaId: string | null): Sessao[] {
  if (!criancaId) return [...sessoes];
  return sessoes.filter((s) => s.criancaId === criancaId);
}

/**
 * Agrupa por mês da data LOCAL de criação (uma sessão das 23h30 não cai no mês seguinte por causa do UTC).
 * Meses e sessões do mais recente ao mais antigo; empate pelo código, para a ordem não variar. Mês sem sessão não existe.
 */
export function agruparPorMes(sessoes: Sessao[]): GrupoMes[] {
  const ordenadas = [...sessoes].sort(
    (a, b) => b.criadaEm.localeCompare(a.criadaEm) || a.codigo.localeCompare(b.codigo),
  );
  const grupos = new Map<string, Sessao[]>();
  for (const s of ordenadas) {
    const chave = dataLocalISO(new Date(s.criadaEm)).slice(0, 7);
    grupos.set(chave, [...(grupos.get(chave) ?? []), s]);
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([chave, lista]) => ({ chave, rotulo: rotuloMes(chave), sessoes: lista }));
}

/** O selo da lista: reaproveita a regra do registro (uma só definição de "registrada"). */
export const estadoDoRegistro = (s: Pick<Sessao, 'registradaEm'>): 'registrada' | 'falta' =>
  sessaoRegistrada(s) ? 'registrada' : 'falta';
