// Orientação para os pais: escolhe o que mostrar de acordo com a vertente da família.
// Funções puras: recebem o índice do conteúdo e a família por parâmetro.
import type { IndiceConteudo } from './conteudo';
import type { CitacaoReferencia, Familia, OrientacaoPais, Referencia, Vertente } from './tipos';

/** Uma vertente da família com algo a acrescentar sobre o marco. */
export interface OrientacaoDaVertente {
  vertente: Vertente;
  /** true = vertente principal; false = inspiração */
  principal: boolean;
  comoParticipar: string;
}

/** Referência do catálogo com as páginas que o marco cita, quando houver. */
export interface ReferenciaCitada {
  ref: Referencia;
  paginas?: string;
}

export interface OrientacaoDaFamilia {
  geral: Pick<OrientacaoPais, 'porQueImporta' | 'comoParticipar' | 'sinaisDeAtencao'>;
  /** principal primeiro, depois as inspirações na ordem em que a família as escolheu */
  vertentes: OrientacaoDaVertente[];
  /** referências do texto geral e das vertentes exibidas, sem repetir */
  referencias: ReferenciaCitada[];
}

/** 6.5 → "6,5": as idades aparecem no formato brasileiro. */
export function formatarIdade(idade: number): string {
  return String(idade).replace('.', ',');
}

/**
 * `{idade}` no texto de uma vertente vira a idade de introdução daquela vertente no marco. Assim o texto
 * não depende do aviso de ritmo estar na tela (ele só aparece para a vertente principal e antes da idade)
 * e a idade tem uma única fonte, `idadeIntroducao`.
 */
function preencherIdade(texto: string, idade: number | undefined): string {
  return idade === undefined ? texto : texto.replace(/\{idade\}/g, formatarIdade(idade));
}

/**
 * Referência em ABNT. O título vem entre `*` (itálico) para passar por `textoRico`.
 * Ex.: `MORAIS, Artur Gomes de. *Consciência fonológica*. Belo Horizonte: Autêntica, 2019.`
 */
export function formatarReferencia(r: Referencia, paginas?: string): string {
  // ABNT: a página fecha a referência ("..., 2022, p. 83."); sem páginas a saída é a de sempre.
  const pag = paginas ? `, p. ${paginas}` : '';
  const base = `${r.autores}. *${r.titulo}*. ${r.veiculo}, ${r.ano}${pag}.`;
  return r.link ? `${base} Disponível em: ${r.link}.` : base;
}

/** Id da citação, seja ela texto simples ou objeto com páginas. */
export function idDaCitacao(c: CitacaoReferencia): string {
  return typeof c === 'string' ? c : c.id;
}

export function paginasDaCitacao(c: CitacaoReferencia): string | undefined {
  return typeof c === 'string' ? undefined : c.paginas;
}

/** null = o marco não existe (a tela não mostra nada). A orientação é obrigatória em todo marco (ADR 0017). */
export function orientacaoParaFamilia(
  idx: IndiceConteudo,
  marcoId: string,
  familia: Familia,
): OrientacaoDaFamilia | null {
  const marco = idx.marco(marcoId);
  const orientacao = marco?.orientacaoPais;
  if (!marco || !orientacao) return null;

  const vertentesDaFamilia = [familia.vertentePrincipal, ...familia.inspiracoes];
  const vertentes: OrientacaoDaVertente[] = [];
  const citacoes: CitacaoReferencia[] = [...orientacao.referencias];
  for (const vertente of new Set(vertentesDaFamilia)) {
    const texto = orientacao.porVertente?.[vertente];
    if (!texto) continue;
    vertentes.push({
      vertente,
      principal: vertente === familia.vertentePrincipal,
      comoParticipar: preencherIdade(texto.comoParticipar, marco.idadeIntroducao[vertente]),
    });
    citacoes.push(...texto.referencias);
  }

  // Mesma obra com páginas diferentes continua em linhas separadas; só id+páginas iguais se juntam.
  const vistas = new Set<string>();
  const referencias: ReferenciaCitada[] = [];
  for (const c of citacoes) {
    const id = idDaCitacao(c);
    const paginas = paginasDaCitacao(c);
    const chave = `${id}\u0000${paginas ?? ''}`;
    const ref = idx.referencia(id);
    if (!ref || vistas.has(chave)) continue;
    vistas.add(chave);
    referencias.push(paginas ? { ref, paginas } : { ref });
  }

  const { porQueImporta, comoParticipar, sinaisDeAtencao } = orientacao;
  return { geral: { porQueImporta, comoParticipar, sinaisDeAtencao }, vertentes, referencias };
}
