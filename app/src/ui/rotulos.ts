import { dataBR } from '../domain/datas';
import type { Engajamento, EstadoMarco } from '../domain/tipos';
import { confiavel, type HtmlSeguro } from './html';
import { icone } from './icones';

/** Engajamento (#11): o texto guardado é "baixo/ok/bom/alto"; ícone e rótulo são só da tela. */
export const NOME_ENGAJAMENTO: Record<Engajamento, string> = {
  baixo: 'Pouco',
  ok: 'Normal',
  bom: 'Animado',
  alto: 'Empolgado',
};

const broto = (tracos: string) =>
  confiavel(
    `<svg class="icone-broto" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${tracos}</svg>`,
  );

/** Ícones de traço (sem emoji, DESIGN.md): um broto que cresce com o engajamento. Constantes do próprio código. */
export const ICONE_ENGAJAMENTO: Record<Engajamento, HtmlSeguro> = {
  baixo: broto('<path d="M12 21v-5" /><path d="M12 16c0-2.5 1.5-4 4-4 0 2.5-1.5 4-4 4z" />'),
  ok: broto('<path d="M12 21v-9" /><path d="M12 12c0-4 3-6 7-6 0 4-3 6-7 6z" />'),
  bom: broto(
    '<path d="M12 21v-9" /><path d="M12 12c0-4 3-6 7-6 0 4-3 6-7 6z" /><path d="M12 15c0-3-2-5-6-5 0 3 2 5 6 5z" />',
  ),
  alto: broto(
    '<path d="M12 21V8" /><path d="M12 8c0-3 1-5 3-6 1 3 0 5-3 6z" /><path d="M12 13c0-4 3-6 7-6 0 4-3 6-7 6z" /><path d="M12 16c0-3-2-5-6-5 0 3 2 5 6 5z" />',
  ),
};

/**
 * "Registrada ✓": pílula igual no início, na busca, na lista de sessões e no plano semanal. Não é "Feita":
 * no plano, "feito" é só um lembrete, e o selo diz que o registro da sessão existe (#142).
 */
export const ROTULO_FEITA = 'Registrada ✓';
/** O contrário do selo: calmo, sem culpa (nunca "atrasada"). */
export const ROTULO_FALTA_REGISTRAR = 'Falta registrar';

export const NOME_ESTADO: Record<EstadoMarco, string> = {
  'nao-observado': 'Não observado',
  'em-desenvolvimento': 'Em desenvolvimento',
  consolidado: 'Consolidado',
};

/** "4 de 33 marcos consolidados": a unidade vem escrita, não só "4/33" (QA2-05). */
export const textoProgresso = (consolidados: number, total: number): string =>
  total === 1
    ? `${consolidados} de 1 marco consolidado`
    : `${consolidados} de ${total} marcos consolidados`;

/**
 * "Linguagem: 3 de 8 marcos consolidados": o nome acessível do resumo de uma linha recolhida na jornada (#143). O
 * texto visível traz só o progresso (o nome já é o título logo acima), e o nome acessível junta os dois.
 */
export const textoResumoLinha = (nome: string, consolidados: number, total: number): string =>
  `${nome}: ${textoProgresso(consolidados, total)}`;

/** Ícones de linha fina (ADR 0034); o "não observado" é um círculo de texto, não um emoji. */
export const ICONE_ESTADO: Record<EstadoMarco, HtmlSeguro | string> = {
  'nao-observado': '○',
  'em-desenvolvimento': icone('plant'),
  consolidado: icone('check-circle'),
};

/** DD/MM/AAAA no fuso do aparelho. */
export const dataCurta = dataBR;

export function anos(idade: number): string {
  const n = Math.floor(idade);
  return `${n} ${n === 1 ? 'ano' : 'anos'}`;
}

/** Aviso de versão nova (TEL-12, #143). A troca só recarrega a página: o que já foi salvo fica no aparelho (IndexedDB),
 * mas um formulário em edição se perderia; por isso o texto pede para atualizar "quando terminar". Texto neutro de gênero. */
export const AVISO_NOVA_VERSAO = {
  destaque: 'Há uma versão nova do Semear.',
  detalhe: 'Atualize quando terminar o que está fazendo; o que você já salvou fica guardado.',
  botao: 'Atualizar agora',
} as const;
