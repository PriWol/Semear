import { NaoEncontrado, type Contexto, type FabricaPagina } from '../ui/app';
import { html } from '../ui/html';
import {
  montarRegistro,
  observacoesDaSessao,
  sugerirTudoFoiBem,
  observacoesRegistradas,
  sessaoRegistrada,
  type EntradaRegistro,
} from '../domain/registro';
import type { Sessao } from '../domain/tipos';
import { ANOTACOES_MAX, DURACAO_REAL_MAX, ENGAJAMENTOS, ESTADOS, IDIOMAS } from '../domain/tipos';
import { dataCurta, ICONE_ENGAJAMENTO, NOME_ENGAJAMENTO, NOME_ESTADO } from '../ui/rotulos';
import { abrirDialogo, paragrafo } from '../ui/dialogo';
import { lembrarParaDesfazer } from './sessao-registrada';
import {
  DIAS,
  inicioDaSemana,
  marcarFeito,
  rascunhoSessaoDoDia,
  semanaPadrao,
} from '../domain/semana';
import type { Dia, PlanoSemana, QualSemana } from '../domain/semana';

interface SessaoDoDia {
  sessao: Sessao;
  plano: PlanoSemana;
  dia: Dia;
  qual: QualSemana;
  /** a sessão já está no aparelho (ligada ao dia, ou gravada antes e sem ligação) */
  gravada: boolean;
}

const planoAtual = async (ctx: Contexto, planoId: string, criancaId: string) =>
  (await ctx.repo.planos(criancaId)).find((p) => p.id === planoId) ?? null;

/** Liga o dia à sessão e o marca como feito: registrar é a forma mais forte de "feito". */
async function ligarDiaNoPlano(
  ctx: Contexto,
  plano: PlanoSemana | null,
  dia: Dia,
  sessaoId: string,
): Promise<void> {
  const d = plano?.dias.find((x) => x.dia === dia);
  if (!plano || !d || (d.feito && d.sessaoId === sessaoId)) return;
  await ctx.repo.salvarPlano(marcarFeito(plano, dia, true, sessaoId));
}

/**
 * Resolve `/semana/:id/dia/:dia/registrar?semana=` (:id é a criança): plano da semana, dia válido e com
 * atividade. Usa a sessão ligada ao dia, ou a que já tenha o id do rascunho, ou o rascunho.
 */
async function resolverDia(ctx: Contexto, params: Record<string, string>): Promise<SessaoDoDia> {
  const crianca = params.id ? await ctx.repo.crianca(params.id) : null;
  const dia = DIAS.find((d) => d === params.dia);
  if (!crianca) throw new NaoEncontrado('criança');
  if (!dia) throw new NaoEncontrado('sessão');
  const hoje = new Date(ctx.agora());
  const qual: QualSemana =
    params.semana === 'esta' || params.semana === 'proxima' ? params.semana : semanaPadrao(hoje);
  const inicio = inicioDaSemana(hoje, qual);
  const plano = (await ctx.repo.planos(crianca.id)).find((p) => p.inicio === inicio);
  const d = plano?.dias.find((x) => x.dia === dia);
  if (!plano || !d || d.atividadeIds.length === 0) throw new NaoEncontrado('sessão');
  const ligada = d.sessaoId ? await ctx.repo.sessao(d.sessaoId) : null;
  const rascunho = rascunhoSessaoDoDia(
    ctx.idx,
    plano,
    dia,
    crianca,
    ctx.agora(),
    (await ctx.repo.sessoes()).map((s) => s.codigo),
  );
  const existente = ligada ?? (rascunho ? await ctx.repo.sessao(rascunho.id) : null);
  const sessao = existente ?? rascunho;
  if (!sessao) throw new NaoEncontrado('sessão');
  return { sessao, plano, dia, qual, gravada: existente !== null };
}

const ERRO_AO_SALVAR = 'Não foi possível salvar. Seus dados continuam na tela. Tente de novo.';

/**
 * Registrar sessão (#11), passo 2: a ficha de registro no app. Grava a OBSERVAÇÃO de cada marco e os
 * detalhes da sessão; NÃO muda o estado do marco (§5.2): só o pai muda o estado, no mapa da jornada.
 */
export const paginaSessaoRegistrar: FabricaPagina = async (ctx, params) => {
  // Rota do plano da semana (#142, PRE-5): `/semana/:id/dia/:dia/registrar`. A sessão do dia pode não existir
  // ainda; então ela é um rascunho em memória, gravado só no Salvar.
  const doDia = params.dia !== undefined ? await resolverDia(ctx, params) : null;
  const sessao = doDia ? doDia.sessao : params.id ? await ctx.repo.sessao(params.id) : null;
  const crianca = sessao ? await ctx.repo.crianca(sessao.criancaId) : null;
  if (!sessao || !crianca) throw new NaoEncontrado('sessão');
  const voltar = doDia ? `#/semana/${crianca.id}?semana=${doDia.qual}` : '#/';

  const ficha = observacoesDaSessao(sessao, ctx.idx);
  const anteriores = observacoesRegistradas(sessao.id, await ctx.repo.historico(crianca.id));
  const jaRegistrada = sessaoRegistrada(sessao);
  const titulos = sessao.atividadeIds.map((id) => ctx.idx.atividade(id)?.titulo ?? id);
  const plural = (n: number) => (n === 1 ? 'marco marcado' : 'marcos marcados');
  const contagem = (n: number) => `${n} de ${ficha.length} ${plural(ficha.length)}`;
  const marcados = ficha.filter((o) => anteriores[o.chave] !== undefined).length;

  return {
    titulo: `Registrar ${sessao.codigo}`,
    conteudo: html`
      <div class="reg-pagina">
        <div>
          <p><a href="${voltar}">Cancelar</a></p>
          <h1>Como foi a sessão?</h1>
          <p class="reg-contexto">
            ${sessao.codigo} · ${crianca.nome} · ${dataCurta(sessao.criadaEm)} ·
            ${titulos.join(' + ')}
          </p>
        </div>
        ${
          jaRegistrada
            ? html`<p class="reg-aviso" role="note">
                Esta sessão já foi registrada em
                ${dataCurta(sessao.registradaEm ?? sessao.criadaEm).slice(0, 5)}. Você pode
                corrigi-la.
              </p>`
            : ''
        }
        <form class="reg-form" id="form-registro" novalidate>
          ${
            ficha.length === 0
              ? html`<p class="nota">
                  Atividade complementar: não há marcos para registrar. Você ainda pode anotar como
                  foi.
                </p>`
              : html`<div class="reg-rapido">
                    <button class="botao" type="button" id="tudo-bem">Tudo foi bem</button>
                    <p class="reg-ajuda" id="ajuda-tudo-bem" role="status">
                      Preenche “${NOME_ESTADO['em-desenvolvimento']}” nos marcos que ainda não têm resposta.
                      É só uma sugestão: você muda o que quiser e nada é salvo até tocar em Salvar.
                    </p>
                  </div>
                  <p class="reg-ajuda">
                    Para desfazer uma escolha, marque “Não observado”. Sem escolha, o marco fica como
                    estava.
                  </p>`
          }
            ${
              ficha.length === 0
                ? ''
                : ficha.map(
                    (o, i) => html`<fieldset class="reg-marco">
                    <legend>
                      <b>${o.marcoId}</b>${o.idioma ? ` · ${IDIOMAS[o.idioma]}` : ''}${o.revisao ? ' (revisão)' : ''}
                      <span class="reg-titulo">${ctx.idx.marco(o.marcoId)?.titulo ?? ''}</span>
                    </legend>
                    <div class="reg-opcoes">
                      ${ESTADOS.map(
                        (e) => html`<label class="reg-opcao">
                          <input
                            type="radio"
                            name="m${i}"
                            value="${e}"
                            ${anteriores[o.chave] === e ? 'checked' : ''}
                          />
                          <span class="reg-rotulo">${NOME_ESTADO[e]}</span>
                        </label>`,
                      )}
                    </div>
                  </fieldset>`,
                  )
            }

          <section class="reg-detalhes" aria-labelledby="titulo-detalhes">
            <h2 id="titulo-detalhes">Detalhes (opcional)</h2>
            <div class="reg-campo-bloco">
              <label for="duracao">Duração real (minutos)</label>
              <input
                class="reg-campo"
                id="duracao"
                name="duracao"
                type="text"
                inputmode="numeric"
                autocomplete="off"
                maxlength="3"
                aria-describedby="ajuda-duracao"
                value="${sessao.duracaoReal ?? ''}"
              />
              <p class="reg-ajuda" id="ajuda-duracao">
                Planejado: ${sessao.duracaoMin} min. De 1 a ${DURACAO_REAL_MAX}.
              </p>
            </div>
            <fieldset class="reg-engajamento">
              <legend>Engajamento</legend>
              <div class="reg-opcoes">
                ${ENGAJAMENTOS.map(
                  (e) => html`<label class="reg-opcao">
                    <input
                      type="radio"
                      name="engajamento"
                      value="${e}"
                      ${sessao.engajamento === e ? 'checked' : ''}
                    />
                    <span class="reg-rotulo"
                      >${ICONE_ENGAJAMENTO[e]}
                      ${NOME_ENGAJAMENTO[e]}</span
                    >
                  </label>`,
                )}
              </div>
            </fieldset>
            <div class="reg-campo-bloco">
              <label for="anotacoes">Anotações (opcional)</label>
              <textarea
                class="reg-campo"
                id="anotacoes"
                name="anotacoes"
                rows="4"
                maxlength="${ANOTACOES_MAX}"
                aria-describedby="contador-anotacoes aviso-anotacoes"
              >${sessao.anotacoes ?? ''}</textarea>
              <p class="reg-ajuda" id="aviso-anotacoes">
                Fica só neste aparelho e entra no backup.
              </p>
              <p class="reg-ajuda" id="contador-anotacoes">
                <span id="contagem-anotacoes">${(sessao.anotacoes ?? '').length}</span> de
                ${ANOTACOES_MAX}
              </p>
            </div>
          </section>

          <p class="reg-erro" id="erro-registro" role="alert" hidden></p>

          <div class="reg-acoes">
            ${
              ficha.length > 0
                ? html`<p class="reg-contador" id="contador-marcos" aria-live="polite">
                    ${contagem(marcados)}
                  </p>`
                : ''
            }
            <button class="botao primario" type="submit" id="salvar">
              ${jaRegistrada ? 'Salvar alterações' : 'Salvar registro'}
            </button>
          </div>
        </form>
      </div>
    `,
    montar(raiz) {
      const form = raiz.querySelector<HTMLFormElement>('#form-registro');
      const botao = raiz.querySelector<HTMLButtonElement>('#salvar');
      const erro = raiz.querySelector<HTMLElement>('#erro-registro');
      const contador = raiz.querySelector<HTMLElement>('#contador-marcos');
      const contagemAnotacoes = raiz.querySelector<HTMLElement>('#contagem-anotacoes');
      if (!form || !botao || !erro) return;
      const rotuloBotao = botao.textContent ?? '';
      let salvando = false;

      const mostrarErro = (texto: string) => {
        erro.textContent = texto;
        erro.hidden = false;
      };

      const atualizarContador = () => {
        if (!contador) return;
        const n = ficha.filter((_, i) => form.querySelector(`input[name="m${i}"]:checked`)).length;
        contador.textContent = contagem(n);
      };
      form.addEventListener('change', () => {
        erro.hidden = true;
        atualizarContador();
      });

      // "Tudo foi bem" (D10): só PREENCHE os marcos sem resposta, como sugestão editável. Não salva e não
      // mexe no estado do marco (ADR 0030); "Consolidado" nunca é marcado em silêncio.
      const ajudaTudoBem = raiz.querySelector<HTMLElement>('#ajuda-tudo-bem');
      raiz.querySelector<HTMLButtonElement>('#tudo-bem')?.addEventListener('click', () => {
        const respostas: Record<string, string | undefined> = {};
        ficha.forEach((o, i) => {
          const marcado = form.querySelector<HTMLInputElement>(`input[name="m${i}"]:checked`);
          if (marcado) respostas[o.chave] = marcado.value;
        });
        const sugestao = sugerirTudoFoiBem(ficha, respostas);
        let preenchidos = 0;
        ficha.forEach((o, i) => {
          const estado = sugestao[o.chave];
          if (!estado) return;
          const radio = form.querySelector<HTMLInputElement>(
            `input[name="m${i}"][value="${estado}"]`,
          );
          if (radio) {
            radio.checked = true;
            preenchidos++;
          }
        });
        erro.hidden = true;
        atualizarContador();
        if (ajudaTudoBem) {
          ajudaTudoBem.textContent =
            preenchidos === 0
              ? 'Todos os marcos já têm resposta.'
              : `Preenchi “${NOME_ESTADO['em-desenvolvimento']}” em ${preenchidos} ${preenchidos === 1 ? 'marco' : 'marcos'}. Confira e toque em Salvar.`;
        }
      });
      form.addEventListener('input', (ev) => {
        if ((ev.target as HTMLElement).id === 'anotacoes' && contagemAnotacoes) {
          contagemAnotacoes.textContent = String((ev.target as HTMLTextAreaElement).value.length);
        }
      });

      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        if (salvando) return; // um toque duplo não grava duas vezes
        const dados = new FormData(form);
        const entrada: EntradaRegistro = { estados: {} };
        ficha.forEach((o, i) => {
          const valor = dados.get(`m${i}`);
          if (typeof valor === 'string') entrada.estados[o.chave] = valor;
        });
        const duracao = String(dados.get('duracao') ?? '').trim();
        // Texto que não é só dígitos vira NaN, que o domínio recusa com a mensagem certa.
        if (duracao !== '') entrada.duracaoReal = /^\d+$/.test(duracao) ? Number(duracao) : NaN;
        const engajamento = dados.get('engajamento');
        if (typeof engajamento === 'string') entrada.engajamento = engajamento;
        entrada.anotacoes = String(dados.get('anotacoes') ?? '');

        let registro;
        try {
          registro = montarRegistro(sessao, ficha, entrada, ctx.agora(), anteriores);
        } catch (e) {
          mostrarErro(e instanceof Error ? e.message : ERRO_AO_SALVAR);
          return;
        }

        // Sessão já registrada: pede confirmação antes de trocar o registro anterior.
        if (jaRegistrada) {
          const em = dataCurta(sessao.registradaEm ?? sessao.criadaEm).slice(0, 5);
          const escolha = await abrirDialogo({
            titulo: 'Substituir o registro anterior?',
            texto: paragrafo(
              `Esta sessão já foi registrada em ${em}. Salvar troca a duração, o engajamento e as anotações pelo que está na tela.`,
            ),
            botoes: [
              { valor: 'substituir', rotulo: 'Substituir o registro', tipo: 'primario' },
              { valor: 'cancelar', rotulo: 'Voltar à ficha', tipo: 'neutro' },
            ],
          });
          if (escolha !== 'substituir') return;
        }

        salvando = true;
        erro.hidden = true;
        botao.disabled = true;
        botao.setAttribute('aria-busy', 'true');
        botao.textContent = 'Salvando…';
        try {
          if (doDia && !doDia.gravada) {
            // O plano pode ter mudado em outra aba desde que a ficha abriu: confere o dia antes de gravar.
            const atual = await planoAtual(ctx, doDia.plano.id, crianca.id);
            if (!atual?.dias.some((d) => d.dia === doDia.dia)) {
              throw new Error('O dia não está mais no plano da semana.');
            }
            await ctx.repo.registrarSessaoNova(registro.sessao, registro.eventos);
          } else {
            await ctx.repo.registrarSessao(registro.sessao, registro.eventos);
          }
        } catch (e) {
          console.error(e);
          salvando = false;
          botao.disabled = false;
          botao.removeAttribute('aria-busy');
          botao.textContent = rotuloBotao;
          mostrarErro(ERRO_AO_SALVAR); // a tela fica como está: nada do que foi marcado se perde
          return;
        }
        // O resumo mostra o efeito (marcos observados) e oferece Desfazer por 10 s (D20).
        if (doDia) {
          // O registro já está salvo: se só a marcação do dia falhar, avisa e segue, sem desfazer nada.
          try {
            const atual = await planoAtual(ctx, doDia.plano.id, crianca.id);
            await ligarDiaNoPlano(ctx, atual, doDia.dia, sessao.id);
          } catch (e) {
            console.error(e);
            ctx.avisar('O registro foi salvo, mas não consegui marcar o dia no plano.', 'alerta');
          }
        }
        lembrarParaDesfazer(sessao, registro.sessao.registradaEm ?? ctx.agora());
        ctx.ir(`/sessao/${sessao.id}/registrada`);
      });
    },
  };
};
