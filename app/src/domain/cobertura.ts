// Cobertura do conteúdo (#121): quais marcos ficam sem atividade e onde há lacunas por idade e
// vertente. Puro: recebe o conteúdo já carregado (§3.0, §5).
import { estaPublicavel } from './revisao';
import { VERTENTES, type Atividade, type Conteudo, type Vertente } from './tipos';

export const IDADES = [2, 3, 4, 5, 6, 7, 8] as const;

/**
 * Atividade que "cobre" é a que chega à família: `autoria.status: publicado` e revisão ausente ou
 * aprovada. É a mesma regra do índice do app (`criarIndice`), para o teste não divergir do que a
 * família vê.
 */
function publicada(a: Atividade): boolean {
  return a.autoria.status === 'publicado' && estaPublicavel(a);
}

export interface ResultadoCobertura {
  /** ids dos marcos aprovados sem atividade publicada e sem exceção */
  semAtividade: string[];
  /** problemas na lista de exceções (sem justificativa, desnecessária ou marco inexistente) */
  excecoesInvalidas: string[];
}

/**
 * Marcos aprovados que nenhuma atividade publicada trabalha como principal (`marcos`);
 * quem só revisa (`revisa`) é complemento e não conta. `excecoes` mapeia id -> justificativa.
 */
export function marcosSemAtividade(
  conteudo: Conteudo,
  excecoes: Readonly<Record<string, string>>,
): ResultadoCobertura {
  const cobertos = new Set(conteudo.atividades.filter(publicada).flatMap((a) => a.marcos));
  const aprovados = conteudo.marcos.filter(estaPublicavel);
  const semCobertura = aprovados.map((m) => m.id).filter((id) => !cobertos.has(id));
  const existentes = new Set(conteudo.marcos.map((m) => m.id));

  const excecoesInvalidas: string[] = [];
  for (const [id, motivo] of Object.entries(excecoes)) {
    if (motivo.trim() === '') {
      excecoesInvalidas.push(`Exceção ${id} está sem justificativa.`);
    } else if (!existentes.has(id)) {
      excecoesInvalidas.push(`Exceção ${id} não corresponde a nenhum marco.`);
    } else if (!semCobertura.includes(id)) {
      excecoesInvalidas.push(`Exceção ${id} já não é necessária (o marco tem atividade); remova.`);
    }
  }
  return {
    semAtividade: semCobertura.filter((id) => !(id in excecoes && excecoes[id]?.trim())),
    excecoesInvalidas,
  };
}

export interface RelatorioIdadeVertente {
  /** idade (2 a 8) -> vertente -> nº de atividades publicadas cuja faixa contém a idade */
  atividades: Record<number, Record<Vertente, number>>;
  /** idade -> nº de marcos aprovados com essa `idadeTipica` */
  marcos: Record<number, number>;
  /** células com 0 atividades, nomeadas ("5 anos, Waldorf") */
  lacunas: string[];
}

export function relatorioIdadeVertente(conteudo: Conteudo): RelatorioIdadeVertente {
  const atividades: Record<number, Record<Vertente, number>> = {};
  const marcos: Record<number, number> = {};
  const publicadas = conteudo.atividades.filter(publicada);
  const aprovados = conteudo.marcos.filter(estaPublicavel);
  const lacunas: string[] = [];
  for (const idade of IDADES) {
    const linha = {} as Record<Vertente, number>;
    for (const v of VERTENTES) {
      linha[v] = publicadas.filter(
        (a) => a.vertentes.includes(v) && a.idade[0] <= idade && idade <= a.idade[1],
      ).length;
      if (linha[v] === 0) lacunas.push(`${idade} anos, ${v}`);
    }
    atividades[idade] = linha;
    marcos[idade] = aprovados.filter((m) => m.idadeTipica === idade).length;
  }
  return { atividades, marcos, lacunas };
}

/** Tabela em Markdown (colada no ROADMAP) seguida da lista de lacunas. */
export function tabelaMarkdown(r: RelatorioIdadeVertente): string {
  const linhas = [
    `| Idade | Marcos | ${VERTENTES.join(' | ')} |`,
    `|---|---|${VERTENTES.map(() => '---').join('|')}|`,
    ...IDADES.map(
      (i) =>
        `| ${i} anos | ${r.marcos[i]} | ${VERTENTES.map((v) => r.atividades[i]?.[v] ?? 0).join(' | ')} |`,
    ),
  ];
  const lacunas =
    r.lacunas.length === 0
      ? 'Lacunas (célula com 0 atividades): nenhuma.'
      : `Lacunas (célula com 0 atividades): ${r.lacunas.join('; ')}.`;
  return `${linhas.join('\n')}\n\n${lacunas}`;
}
