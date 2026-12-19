import { NaoEncontrado, type FabricaPagina } from '../ui/app';
import { confiavel, html, textoRico } from '../ui/html';
import { pareceProntoPara, SESSOES_PARA_PARECER_PRONTO } from '../domain/registro';
import { idadeEmAnos } from '../domain/datas';
import { ESTADOS, IDIOMAS, type EstadoMarco } from '../domain/tipos';
import {
  avisosTrilhas,
  escolherLinhaAtiva,
  idPista,
  linhasAbertas,
  pistasDaCrianca,
  posicaoDaLinha,
  posicionarAqui,
  type Pista,
} from '../domain/jornada';
import { formatarReferencia, orientacaoParaFamilia } from '../domain/orientacao';
import { seloDeConferencia } from '../ui/selo';
import { anos, ICONE_ESTADO, NOME_ESTADO, textoProgresso, textoResumoLinha } from '../ui/rotulos';
import { icone } from '../ui/icones';
import { restaurarFoco, seletorPorDados } from '../ui/foco';

/** Broto em linha (a especificação §5.2 pede ícone de broto e texto, sem emoji). Constante do próprio código. */
const ICONE_BROTO = confiavel(
  '<svg class="icone-broto" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
    '<path d="M12 21v-9" /><path d="M12 12c0-4 3-6 7-6 0 4-3 6-7 6z" />' +
    '<path d="M12 15c0-3-2-5-6-5 0 3 2 5 6 5z" /></svg>',
);

/**
 * Marcos cujo "Para os pais" estava aberto quando a tela foi redesenhada (ex.: ao marcar um
 * estado). A tela inteira é refeita, então sem isso o texto fecharia no meio da leitura.
 */
let reabrir = new Set<string>();

/**
 * Linhas abertas quando a tela foi redesenhada (ao marcar um estado), por criança e domínio. Só vale para o
 * redesenho seguinte: abrir a tela de novo, ou trocar de domínio, volta ao padrão (só a linha ativa).
 */
let linhasGuardadas: { chave: string; abertas: Set<string> } | null = null;

export const paginaJornada: FabricaPagina = async (ctx, params) => {
  const familia = await ctx.repo.familia();
  const crianca = params.id ? await ctx.repo.crianca(params.id) : null;
  if (!familia || !crianca) throw new NaoEncontrado('criança');
  const idade = idadeEmAnos(crianca.nascimento, new Date(ctx.agora()));
  const estados = await ctx.repo.estados(crianca.id);
  // O histórico alimenta o selo "parece pronto" (§5.2): a ficha de registro não muda o estado do marco.
  const historico = await ctx.repo.historico(crianca.id);
  const pistas = pistasDaCrianca(ctx.idx, familia, crianca);
  const dominios = ctx.idx.conteudo.dominios.filter((d) => d.comJornada);
  const dominioAtual = dominios.find((d) => d.id === params.d) ?? dominios[0];
  const pistasDoDominio = pistas.filter((p) => p.dominio.id === dominioAtual?.id);
  const posicoes = new Map(
    pistasDoDominio.map((p) => [
      idPista(p),
      posicaoDaLinha(ctx.idx, p, estados, idade, familia.vertentePrincipal),
    ]),
  );
  // Linhas sem marcos ("em breve") ficam recolhidas com a contagem, mas não somem: esconder demais passa a
  // impressão de app pequeno (D21, #130 decisão 5).
  const temMarcos = (p: Pista) => (posicoes.get(idPista(p))?.total ?? 0) > 0;
  const pistasComMarcos = pistasDoDominio.filter(temMarcos);
  const pistasEmBreve = pistasDoDominio.filter((p) => !temMarcos(p));
  const avisos = avisosTrilhas(ctx.idx, crianca, idade, estados);
  const porId = new Map(pistas.map((p) => [idPista(p), p]));
  const abertos = reabrir;
  reabrir = new Set();
  // Só a linha ativa abre na primeira vez (TEL-2, #143); depois de marcar um estado vale o que a pessoa deixou aberto.
  const chaveTela = `${crianca.id}|${dominioAtual?.id ?? ''}`;
  const guardadas = linhasGuardadas?.chave === chaveTela ? linhasGuardadas.abertas : null;
  linhasGuardadas = null;
  const linhasAbertasAgora = linhasAbertas(
    escolherLinhaAtiva(
      pistasComMarcos.map((p) => ({ id: idPista(p), posicao: posicoes.get(idPista(p))! })),
    ),
    guardadas,
    pistasComMarcos.map(idPista),
  );

  /** "Não substitui o pediatra" é fixo em "Para os pais" da Caderneta, com ou sem conferência pendente. */
  const marcoDaCaderneta = (marcoId: string) => ctx.idx.marco(marcoId)?.linha === 'DI.CAD';

  /** Bloco recolhido "Para os pais": a tela fica limpa e quem quer ler abre. */
  const orientacaoDoMarco = (chave: string, marcoId: string) => {
    const o = orientacaoParaFamilia(ctx.idx, marcoId, familia);
    if (!o) return '';
    return html`<details class="para-os-pais" data-marco="${chave}" ${abertos.has(chave) ? 'open' : ''}>
      <summary>${icone('book-open')} Para os pais</summary>
      <div class="para-os-pais-texto">
        <h3>Por que importa</h3>
        <p>${textoRico(o.geral.porQueImporta)}</p>
        <h3>Como participar</h3>
        <p>${textoRico(o.geral.comoParticipar)}</p>
        ${o.vertentes.map(
          (
            v,
          ) => html`<h3>${v.principal ? `Na pedagogia ${v.vertente}` : `Inspiração ${v.vertente}`}</h3>
            <p>${textoRico(v.comoParticipar)}</p>`,
        )}
        <h3>Sinais de atenção</h3>
        <p>${textoRico(o.geral.sinaisDeAtencao)}</p>
        ${marcoDaCaderneta(marcoId) ? seloDeConferencia([], { fixo: true }) : ''}
        ${
          o.referencias.length
            ? html`<h3>Para saber mais</h3>
                <ul class="referencias">
                  ${o.referencias.map(
                    (c) => html`<li>${textoRico(formatarReferencia(c.ref, c.paginas))}</li>`,
                  )}
                </ul>`
            : ''
        }
      </div>
    </details>`;
  };

  const cartaoPista = (pista: Pista) => {
    const id = idPista(pista);
    const pos = posicoes.get(id)!;
    const nome = pista.idioma ? `${pista.linha.nome} · ${IDIOMAS[pista.idioma]}` : pista.linha.nome;
    // O título (h2) fica FORA do <details>: o <summary> tem papel de botão e esconderia o título da navegação por
    // títulos dos leitores de tela. O resumo visível é só o progresso; o nome acessível leva o nome da linha.
    return html`<section class="cartao linha" id="linha-${id}">
      <header>
        <h2>${nome}</h2>
        ${pista.linha.vertentes ? html`<span class="etiqueta">extra ${pista.linha.vertentes.join('/')}</span>` : ''}
      </header>
      ${
        pos.total === 0
          ? html`<p class="nota">${icone('note-pencil')} Conteúdo desta linha em breve.</p>`
          : html`<details
              class="linha-detalhes"
              data-linha="${id}"
              ${linhasAbertasAgora.has(id) ? 'open' : ''}
            >
              <summary aria-label="${textoResumoLinha(nome, pos.consolidados, pos.total)}">
                <span class="resumo-linha">${textoProgresso(pos.consolidados, pos.total)}</span>
              </summary>
              <ol class="marcos">
              ${pos.marcos.map(
                (s) =>
                  html`<li
                    class="marco estado-${s.estado} ${s.fronteira ? 'fronteira' : ''}"
                    data-marco="${s.chave}"
                  >
                    <div class="marco-texto">
                      <b>${s.marco.titulo}</b>
                      ${
                        s.ativo
                          ? s.estado === 'em-desenvolvimento'
                            ? html`<span class="selo-ativo">trabalhando agora</span>`
                            : html`<span class="selo-ativo proximo">próximo</span>`
                          : ''
                      }
                      ${
                        pareceProntoPara(s.chave, estados, historico)
                          ? html`<p class="reg-dica">
                              <span class="selo-pronto">${ICONE_BROTO}parece pronto</span>
                              Observado como consolidado em ${SESSOES_PARA_PARECER_PRONTO} sessões. Se você concorda, marque
                              Consolidado aqui.
                            </p>`
                          : ''
                      }
                      <p class="nota">${s.marco.descricaoPais}</p>
                      ${
                        s.aguardando.length
                          ? html`<p class="aviso-marco">
                              ${icone('hourglass')} Aguardando:
                              ${s.aguardando
                                .map((id) => ctx.idx.marco(id)?.titulo ?? id)
                                .join(', ')}
                            </p>`
                          : ''
                      }
                      ${
                        s.avisoRitmo
                          ? html`<p class="aviso-marco">
                              ${icone('clock')} Na pedagogia ${familia.vertentePrincipal}, este marco costuma vir
                              por volta dos ${s.avisoRitmo} anos.
                            </p>`
                          : ''
                      }
                      ${
                        s.aindaCedo
                          ? html`<p class="aviso-marco">
                              ${icone('clock')} Ainda cedo para esta linha: este marco costuma aparecer por
                              volta dos ${String(s.marco.idadeTipica).replace('.', ',')} anos. Você decide
                              quando começar.
                            </p>`
                          : ''
                      }
                      ${orientacaoDoMarco(s.chave, s.marco.id)}
                    </div>
                    <div class="estado" role="group" aria-label="Estado de ${s.marco.titulo}">
                      ${ESTADOS.map(
                        (e) =>
                          html`<button
                            type="button"
                            class="estado-botao ${s.estado === e ? 'marcado' : ''}"
                            aria-pressed="${String(s.estado === e)}"
                            data-acao="estado"
                            data-chave="${s.chave}"
                            data-estado="${e}"
                            title="${NOME_ESTADO[e]}"
                          >
                            ${ICONE_ESTADO[e]}<span class="rotulo-estado">${NOME_ESTADO[e]}</span>
                          </button>`,
                      )}
                      <button
                        type="button"
                        class="link-discreto"
                        data-acao="posicionar"
                        data-pista="${idPista(pista)}"
                        data-marco="${s.marco.id}"
                      >
                        Está aqui
                      </button>
                    </div>
                  </li>`,
              )}
            </ol>
            </details>`
      }
    </section>`;
  };

  return {
    titulo: `Jornada de ${crianca.nome}`,
    conteudo: html`
      <h1>Jornada de ${crianca.nome} <span class="nota">${anos(idade)}</span></h1>
      <p class="nota">
        Em cada linha, toque em <b>“Está aqui”</b> no marco em que ${crianca.nome} está: os
        anteriores viram consolidados. Depois ajuste marco a marco quando precisar. Sem certeza de
        onde ${crianca.nome} está? <a href="#/sondagem/${crianca.id}">Faça a sondagem</a>. Quer organizar os dias? <a href="#/semana/${crianca.id}">Planejar a semana</a>.
      </p>
      <ul class="legenda-estados" aria-label="Legenda dos estados">
        ${ESTADOS.map((e) => html`<li>${ICONE_ESTADO[e]} ${NOME_ESTADO[e]}</li>`)}
      </ul>
      <nav class="abas" aria-label="Domínios">
        ${dominios.map(
          (d) =>
            html`<a
              href="#/jornada/${crianca.id}?d=${d.id}"
              class="${d.id === dominioAtual?.id ? 'ativo' : ''}"
              aria-current="${d.id === dominioAtual?.id ? 'page' : 'false'}"
              >${icone(d.icone)} ${d.nome}</a
            >`,
        )}
      </nav>
      ${
        dominioAtual?.trilhas && avisos.length
          ? html`<div class="alerta">${avisos.map((a) => html`<p>${a}</p>`)}</div>`
          : ''
      }
      ${
        dominioAtual?.trilhas && crianca.trilhas.length === 0
          ? html`<p class="cartao nota">
              Nenhuma língua escolhida para ${crianca.nome}.
              <a href="#/crianca/${crianca.id}">Escolher línguas</a>
            </p>`
          : ''
      }
      ${seloDeConferencia(pistasDoDominio.flatMap((p) => ctx.idx.marcosDaLinha(p.linha.id)))}
      ${pistasComMarcos.map(cartaoPista)}
      ${
        pistasEmBreve.length
          ? html`<details class="linhas-em-breve" id="linhas-em-breve" ${pistasComMarcos.length === 0 ? 'open' : ''}>
              <summary>
                ${pistasEmBreve.length === 1 ? '1 linha em breve' : `${pistasEmBreve.length} linhas em breve`}
              </summary>
              ${pistasEmBreve.map(cartaoPista)}
            </details>`
          : ''
      }
      <p>
        <a class="botao primario" href="#/sessao/nova?crianca=${crianca.id}">Preparar sessão</a>
      </p>
    `,
    montar(raiz) {
      raiz.addEventListener('click', async (ev) => {
        const alvo = (ev.target as HTMLElement).closest<HTMLElement>('[data-acao]');
        if (!alvo) return;
        const agora = ctx.agora();
        if (alvo.dataset.acao === 'estado') {
          const chave = alvo.dataset.chave;
          if (!chave) return;
          await ctx.repo.atualizarEstados(crianca.id, {
            [chave]: {
              estado: alvo.dataset.estado as EstadoMarco,
              atualizadoEm: agora,
              origem: 'manual',
            },
          });
        } else if (alvo.dataset.acao === 'posicionar') {
          const pista = porId.get(alvo.dataset.pista ?? '');
          const marcoId = alvo.dataset.marco;
          if (!pista || !marcoId) return;
          await ctx.repo.atualizarEstados(
            crianca.id,
            posicionarAqui(ctx.idx, pista, marcoId, estados, agora),
          );
          ctx.avisar('Posição atualizada.');
        }
        const y = window.scrollY;
        // O botão que a pessoa usou some quando a tela é refeita: guardamos o seletor do equivalente.
        const seletorFoco = seletorPorDados('button', {
          acao: alvo.dataset.acao,
          chave: alvo.dataset.chave,
          estado: alvo.dataset.estado,
          pista: alvo.dataset.pista,
          marco: alvo.dataset.marco,
        });
        linhasGuardadas = {
          chave: chaveTela,
          abertas: new Set(
            [...raiz.querySelectorAll<HTMLElement>('details.linha-detalhes[open]')].flatMap((d) =>
              d.dataset.linha ? [d.dataset.linha] : [],
            ),
          ),
        };
        reabrir = new Set(
          [...raiz.querySelectorAll<HTMLElement>('details.para-os-pais[open]')].flatMap((d) =>
            d.dataset.marco ? [d.dataset.marco] : [],
          ),
        );
        await ctx.atualizar();
        window.scrollTo(0, y);
        restaurarFoco(seletorFoco);
      });
    },
  };
};
