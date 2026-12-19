import type { FabricaPagina } from '../ui/app';
import { html } from '../ui/html';
import { figuraGravura } from '../ui/gravura';
import { seloDeConferencia } from '../ui/selo';
import { rotuloDePaginas } from '../domain/material';
import { CADERNOS, enderecoDoPdf, VOLUMES } from '../tesouro';
import type { CadernoTesouro, UnidadeTesouro, VolumeTesouro } from '../tesouro';

// Os cadernos trazem orientações sobre desenvolvimento ainda sem conferência profissional (ADR 0015,
// adendo; ADR 0021 e 0026): o aviso aparece uma vez só, no topo, e cada caderno aponta para ele (#151, D2).
const AVISO_SAUDE =
  'Os cadernos trazem orientações sobre a fase do “não”, atenção curta e desenvolvimento que ainda não foram conferidas por um profissional de saúde. Não substituem o pediatra; em caso de dúvida sobre fala, audição, comportamento ou desenvolvimento, converse com ele.';

interface DadosCartao {
  titulo: string;
  arquivo: { arquivo: string };
  botao: string;
  unidades: UnidadeTesouro[];
  /** cadernos trazem o link "ver aviso" para o aviso do topo */
  comLinkDoAviso?: boolean;
}

/** "Em preparação" vale para lista de unidades vazia (#151): o cartão não fica sem conteúdo. */
export function rotuloDeUnidades(unidades: readonly UnidadeTesouro[]): string {
  return unidades.length === 0 ? 'Em preparação' : '';
}

/** Texto de "acompanha o Volume N"; só avisa "ainda não disponível" para um volume que não está no catálogo (ADR 0015, adendo). */
export function rotuloAcompanha(volume: number, existentes: readonly number[]): string {
  // Número que não é um volume possível (0, negativo, fracionário): sem rótulo, em vez de texto estranho.
  if (!Number.isInteger(volume) || volume < 1) return '';
  return existentes.includes(volume)
    ? `acompanha o Volume ${volume}`
    : `acompanha o Volume ${volume} (ainda não disponível no app)`;
}

function rotuloDoVolume(u: UnidadeTesouro) {
  const rotulo =
    u.volume === undefined
      ? ''
      : rotuloAcompanha(
          u.volume,
          VOLUMES.map((v) => v.numero),
        );
  return rotulo ? html`<span class="nota"> · ${rotulo}</span>` : '';
}

function cartao(c: DadosCartao) {
  return html`<section class="cartao">
    <h3>${c.titulo}</h3>
    ${
      c.comLinkDoAviso
        ? // O roteador usa o hash: "#aviso-saude" viraria rota. O handler em `montar` rola e foca, sem mexer na URL.
          html`<p class="nota">
            <a href="#/biblioteca" class="ver-aviso" data-rolar="aviso-saude" aria-label="ver aviso de saúde"
              >ver aviso</a
            >
          </p>`
        : ''
    }
    <p>
      <a class="botao primario" href="${enderecoDoPdf(c.arquivo)}" target="_blank" rel="noopener"
        >${c.botao}</a
      >
    </p>
    ${
      c.unidades.length === 0
        ? html`<p class="nota">${rotuloDeUnidades(c.unidades)}</p>`
        : html`<ul class="lista-unidades">
      ${c.unidades.map(
        (u) =>
          html`<li>
            <a href="${enderecoDoPdf(c.arquivo, u.paginas[0])}" target="_blank" rel="noopener"
              >Unidade ${u.numero} · ${u.titulo}</a
            >
            <span class="nota">${rotuloDePaginas(u.paginas)}</span>
            ${rotuloDoVolume(u)}
          </li>`,
      )}
    </ul>`
    }
  </section>`;
}

/** Cartão de um volume (h3, sob o h2 "Volumes 1 a 8"). */
export const cartaoDoVolume = (v: VolumeTesouro) =>
  cartao({
    titulo: `Volume ${v.numero} · ${v.titulo}`,
    arquivo: v,
    botao: 'Abrir o volume',
    unidades: v.unidades,
  });

/** Cartão de um caderno: o título sai do próprio catálogo; o aviso fica no topo da página. */
export function cartaoDoCaderno(c: CadernoTesouro) {
  return cartao({
    titulo: `${c.titulo} · ${c.subtitulo}`,
    arquivo: c,
    botao: 'Abrir o caderno',
    unidades: c.unidades,
    comLinkDoAviso: true,
  });
}

/** Biblioteca: abre os volumes e cadernos d'O Grande Tesouro de Marina direto na unidade (ADR 0015). */
export const paginaBiblioteca: FabricaPagina = async (ctx) => ({
  titulo: 'Biblioteca',
  conteudo: html`<div class="topo-gravura">
      <h1>Biblioteca</h1>
      ${figuraGravura('tulipas')}
    </div>
    <p class="nota">
      <i>O Grande Tesouro de Marina</i>: o material para imprimir ou ler na tela. Os volumes e
      cadernos abrem neste mesmo site; é preciso estar conectado à internet, a não ser que o
      arquivo já tenha sido baixado neste aparelho.
    </p>
    <div id="aviso-saude" class="aviso-saude" role="note" tabindex="-1"><p>${AVISO_SAUDE}</p></div>
    ${seloDeConferencia(ctx.idx.conteudo.atividades.filter((a) => a.materialImpresso))}
    <section aria-labelledby="faixa-comecar">
      <h2 id="faixa-comecar" class="titulo-secao">Para começar (2 a 3 anos)</h2>
      ${CADERNOS.map(cartaoDoCaderno)}
    </section>
    <section aria-labelledby="faixa-volumes">
      <h2 id="faixa-volumes" class="titulo-secao">Volumes 1 a 8</h2>
      ${VOLUMES.map(cartaoDoVolume)}
    </section>`,
  montar: (raiz) => {
    raiz.querySelectorAll<HTMLAnchorElement>('a[data-rolar]').forEach((a) => {
      a.addEventListener('click', (ev) => {
        ev.preventDefault();
        const alvo = raiz.querySelector<HTMLElement>(`#${a.dataset.rolar ?? ''}`);
        if (!alvo) return;
        alvo.scrollIntoView({ block: 'start' });
        alvo.focus({ preventScroll: true });
      });
    });
  },
});
