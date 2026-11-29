import type { FabricaPagina } from '../ui/app';
import { abrirDialogo, paragrafo } from '../ui/dialogo';
import { html, type HtmlSeguro } from '../ui/html';
import { agruparPorMes, estadoDoRegistro, filtrarPorCrianca } from '../domain/historico-sessoes';
import type { Crianca, Sessao } from '../domain/tipos';
import { dataCurta, ROTULO_FALTA_REGISTRAR, ROTULO_FEITA } from '../ui/rotulos';

/**
 * Todas as sessões (#142, §5.7): por mês, filtro por criança, selo de registro e exclusão com confirmação.
 * Tudo vem do aparelho; excluir usa `removerSessao` (apaga a sessão e as observações dela, nunca o estado do
 * marco, ADR 0030). O filtro vem de `?crianca=ID` e muda na própria tela, sem recarregar os dados.
 */
export const paginaSessoes: FabricaPagina = async (ctx, params) => {
  const criancas = await ctx.repo.criancas();
  let todas = await ctx.repo.sessoes();
  let filtro = criancas.some((c) => c.id === params.crianca) ? (params.crianca ?? '') : '';
  const nomeDe = (id: string) => criancas.find((c) => c.id === id)?.nome ?? '—';

  const vazioGeral = html`<section class="cartao reg-vazio">
    <p>Nenhuma sessão ainda. Prepare a primeira e ela aparece aqui.</p>
    <p><a class="botao primario" href="#/sessao/nova">Preparar sessão</a></p>
  </section>`;

  const item = (s: Sessao): HtmlSeguro => {
    const titulos = s.atividadeIds.map((id) => ctx.idx.atividade(id)?.titulo ?? id);
    const registrada = estadoDoRegistro(s) === 'registrada';
    // O botão Excluir é irmão do link, nunca filho: botão dentro de link não é HTML válido e gera toque errado.
    return html`<li class="sessoes-item">
      <a href="#/sessao/${s.id}/registrar">
        <span><b>${s.codigo}</b> · ${nomeDe(s.criancaId)} · ${dataCurta(s.criadaEm)}</span>
        <span class="nota">${titulos.join(' + ')}</span>
        ${
          registrada
            ? html`<span class="selo-feita">${ROTULO_FEITA}</span>`
            : html`<span class="selo-pronto">${ROTULO_FALTA_REGISTRAR}</span>`
        }
      </a>
      <button
        type="button"
        class="botao perigo"
        data-excluir="${s.id}"
        aria-label="Excluir a sessão ${s.codigo}"
      >
        Excluir
      </button>
    </li>`;
  };

  const lista = (): HtmlSeguro => {
    if (todas.length === 0) return vazioGeral;
    const doFiltro = filtrarPorCrianca(todas, filtro || null);
    if (doFiltro.length === 0) {
      const nome = nomeDe(filtro);
      return html`<section class="cartao reg-vazio">
        <p>${nome} ainda não tem sessões.</p>
        <p>
          <a class="botao primario" href="#/sessao/nova?crianca=${filtro}"
            >Preparar sessão de ${nome}</a
          >
        </p>
      </section>`;
    }
    const n = doFiltro.length;
    return html`<p class="nota" id="sessoes-contagem">${n === 1 ? '1 sessão' : `${n} sessões`}</p>
      ${agruparPorMes(doFiltro).map(
        (g) => html`<section class="sessoes-mes">
          <h2>${g.rotulo}</h2>
          <ul class="reg-lista-sessoes">
            ${g.sessoes.map(item)}
          </ul>
        </section>`,
      )}`;
  };

  const opcoes = (c: Crianca) =>
    html`<option value="${c.id}" ${c.id === filtro ? 'selected' : ''}>${c.nome}</option>`;

  return {
    titulo: 'Todas as sessões',
    conteudo: html`
      <h1 tabindex="-1" id="titulo-sessoes">Todas as sessões</h1>
      ${
        todas.length > 0 && criancas.length > 0
          ? html`<div class="sessoes-filtro">
              <label for="filtro-crianca"><b>Criança</b></label>
              <select class="reg-campo" id="filtro-crianca">
                <option value="">Todas as crianças</option>
                ${criancas.map(opcoes)}
              </select>
            </div>`
          : ''
      }
      <div id="sessoes-lista" aria-live="polite">${lista()}</div>
      <p><a class="link-discreto" href="#/sessao/registrar">Registrar pelo código</a></p>
    `,
    montar(raiz) {
      const area = raiz.querySelector<HTMLElement>('#sessoes-lista');
      const seletor = raiz.querySelector<HTMLSelectElement>('#filtro-crianca');
      if (!area) return;
      const desenhar = () => {
        area.innerHTML = lista().valor;
      };

      seletor?.addEventListener('change', () => {
        filtro = seletor.value;
        // Guarda o filtro no endereço sem navegar (replaceState não dispara hashchange).
        history.replaceState(null, '', filtro ? `#/sessoes?crianca=${filtro}` : '#/sessoes');
        desenhar();
      });

      area.addEventListener('click', async (ev) => {
        const botao = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-excluir]');
        const sessao = todas.find((s) => s.id === botao?.dataset.excluir);
        if (!botao || !sessao) return;
        const escolha = await abrirDialogo({
          titulo: `Excluir a sessão ${sessao.codigo}?`,
          texto: html`${paragrafo('Não dá para desfazer.')}${
            estadoDoRegistro(sessao) === 'registrada'
              ? paragrafo('O registro e as observações dela também serão apagados.')
              : ''
          }`,
          botoes: [
            { valor: 'cancelar', rotulo: 'Manter a sessão', tipo: 'primario' },
            { valor: 'excluir', rotulo: 'Excluir a sessão', tipo: 'perigo' },
          ],
        });
        if (escolha !== 'excluir') return;
        try {
          await ctx.repo.removerSessao(sessao.id);
        } catch {
          ctx.avisar('Não foi possível excluir a sessão. Nada foi apagado.', 'alerta');
          return;
        }
        todas = todas.filter((s) => s.id !== sessao.id);
        ctx.avisar('Sessão excluída.');
        desenhar();
        // O botão que tinha o foco sumiu: o foco vai para o título, para quem usa teclado ou leitor de tela.
        raiz.querySelector<HTMLElement>('#titulo-sessoes')?.focus();
      });
    },
  };
};
