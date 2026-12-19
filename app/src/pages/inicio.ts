import { novoId, type FabricaPagina } from '../ui/app';
import { html } from '../ui/html';
import { icone } from '../ui/icones';
import { idadeEmAnos } from '../domain/datas';
import { precisaLembreteBackup } from '../domain/backup';
import { pistasDaCrianca, posicaoDaLinha } from '../domain/jornada';
import { linhasParaRessondar } from '../domain/ressondagem';
import { carregarSondagem } from '../conteudo';
import { anos, dataCurta, ROTULO_FEITA, textoProgresso } from '../ui/rotulos';
import { sessaoRegistrada } from '../domain/registro';
import { figuraGravura } from '../ui/gravura';
import { familiaSemNome } from '../domain/pendencias';
import { criancaPadrao } from '../domain/criancas';
import {
  DURACAO_PADRAO,
  montarSessaoDaProposta,
  proporSessao,
  type PropostaSessao,
} from '../domain/sessao';

export const paginaInicio: FabricaPagina = async (ctx) => {
  const familia = await ctx.repo.familia();
  if (!familia) {
    // Layout A (#4, prototipos/design/inicio-layout-a.html): a ordem do DOM é a da leitura e a do foco.
    // O <h1> e o h2 "Como funciona" não mudam de nome: vários testes e o leitor de tela dependem deles.
    return {
      titulo: 'Jornada para educar em casa',
      conteudo: html`<section class="cartao boas-vindas">
          ${figuraGravura('girassol')}
          <h1>Bem-vindo ao Semear</h1>
          <p class="proposta">
            Semear: prepara educadores para estarem presentes e ativos no desenvolvimento de seus
            filhos, por meio de atividades pensadas por curadores e pedagogos especializados.
          </p>
          <div class="chamada">
            <a class="botao primario grande" href="#/familia">Cadastrar a família</a>
            <p class="nota gratuito">
              Gratuito por ora, sem conta. <a class="link-alvo" href="#/termos">Termos de uso</a>
            </p>
          </div>
          <div class="aviso-telas" role="note">
            ${icone('leaf', { tamanho: 'g' })}
            <span>Nenhuma atividade do Semear exige que a criança acesse telas.</span>
          </div>
        </section>
        <section class="cartao como-funciona" aria-labelledby="como-funciona">
          <h2 id="como-funciona">Como funciona</h2>
          <ol class="passos">
            <li>Cadastre a família e as crianças (de 2 a 8 anos)</li>
            <li>Posicione cada criança na jornada</li>
            <li>Comece a atividade</li>
          </ol>
          <p>Escolha a pedagogia da sua família:</p>
          <ul class="vertentes">
            <li>Montessori</li>
            <li>Waldorf</li>
            <li>Clássica</li>
            <li>Religiosa</li>
            <li>Charlotte Mason</li>
          </ul>
          <a class="link-alvo" href="#/guia">Conheça as vertentes</a>
        </section>
        <p class="nota rodape-inicio">
          Seus dados ficam só neste aparelho; sem anúncios nem análise de uso.
          <a class="link-alvo" href="#/privacidade">Política de privacidade</a>
          <span aria-hidden="true">·</span>
          <a class="link-alvo" href="#/termos">Termos de uso</a>
        </p>`,
    };
  }

  const agora = ctx.agora();
  const hoje = new Date(agora);
  const criancas = await ctx.repo.criancas();
  const todasSessoes = await ctx.repo.sessoes();
  const sessoes = todasSessoes.slice(0, 6);
  // "Hoje com X" (D19): a criança da sessão mais recente, derivada das sessões (nada novo é guardado).
  const padrao = criancaPadrao(criancas, todasSessoes);
  const ultimoBackup = await ctx.repo.ultimoBackup();
  const precisaBackup = precisaLembreteBackup(criancas, ultimoBackup, agora);

  let propostaHoje: PropostaSessao | null = null;
  // A criança de hoje vem primeiro; as outras seguem na ordem de sempre.
  const ordenadas = padrao ? [padrao, ...criancas.filter((c) => c.id !== padrao.id)] : criancas;
  const cartoes = await Promise.all(
    ordenadas.map(async (c) => {
      const idade = idadeEmAnos(c.nascimento, hoje);
      const estados = await ctx.repo.estados(c.id);
      const porDominio = new Map<
        string,
        { nome: string; icone: string; cons: number; total: number }
      >();
      const ativos: string[] = [];
      for (const pista of pistasDaCrianca(ctx.idx, familia, c)) {
        const pos = posicaoDaLinha(ctx.idx, pista, estados, idade, familia.vertentePrincipal);
        const d = porDominio.get(pista.dominio.id) ?? {
          nome: pista.dominio.nome,
          icone: pista.dominio.icone,
          cons: 0,
          total: 0,
        };
        d.cons += pos.consolidados;
        d.total += pos.total;
        porDominio.set(pista.dominio.id, d);
        for (const id of pos.ativos) ativos.push(ctx.idx.marco(id)?.titulo ?? id);
      }
      const posicionada = Object.keys(estados).length > 0;
      // A sugestão de hoje é gerada ao abrir e não é gravada: só o toque em "Preparar sessão de hoje" cria a sessão.
      const proposta: PropostaSessao | null =
        c.id === padrao?.id
          ? proporSessao(ctx.idx, {
              familia,
              crianca: c,
              idade,
              estados,
              historico: todasSessoes.filter((x) => x.criancaId === c.id),
              duracaoMin: DURACAO_PADRAO,
              foco: 'equilibrado',
              agora,
            })
          : null;
      const sugestao = proposta !== null && proposta.escolhas.length > 0 ? proposta : null;
      if (sugestao) propostaHoje = sugestao;
      const paraRessondar = linhasParaRessondar(
        ctx.idx,
        pistasDaCrianca(ctx.idx, familia, c),
        carregarSondagem(),
        estados,
        familia.criadaEm,
        agora,
      );
      const blocoProgresso = posicionada
        ? html`<ul class="progresso-dominios">
                  ${[...porDominio.values()]
                    .filter((d) => d.total > 0)
                    .map(
                      (d) =>
                        html`<li>
                          <span>${icone(d.icone)} ${d.nome}</span>
                          <progress
                            max="${d.total}"
                            value="${d.cons}"
                            aria-label="${d.nome}: ${textoProgresso(d.cons, d.total)}"
                          ></progress>
                          <span class="nota">${textoProgresso(d.cons, d.total)}</span>
                        </li>`,
                    )}
                </ul>
                ${
                  ativos.length
                    ? html`<p class="nota">
                        <b>Trabalhando agora:</b> ${ativos.slice(0, 4).join(' · ')}
                      </p>`
                    : ''
                }`
        : html`<p class="nota">
                Ainda sem posição na jornada. Leva uns 5 minutos por domínio.
              </p>`;
      const blocoSugestao = sugestao
        ? html`<div class="hoje-sugestao">
                <p class="nota">Sugestão de hoje · cerca de ${sugestao.minutos} min</p>
                <ul>
                  ${sugestao.escolhas.map(
                    (e) =>
                      html`<li>${e.atividade.titulo} <span class="nota">${e.atividade.duracaoMin} min</span></li>`,
                  )}
                </ul>
              </div>`
        : '';
      // Uma ação principal (e "Mudar") em destaque; as demais são links sempre visíveis, sem esconder nada
      // atrás de "Mais" (cada um com alvo de toque). Os rótulos acessíveis seguem os de antes.
      const blocoAcoes = html`
        <div class="acoes">
          ${
            sugestao
              ? html`<button
                    class="botao primario grande"
                    type="button"
                    id="preparar-hoje"
                    data-crianca="${c.id}"
                  >
                    Preparar sessão de hoje
                  </button>
                  <a
                    class="botao"
                    href="#/sessao/nova?crianca=${c.id}"
                    aria-label="Mudar a sessão de ${c.nome} (duração e foco)"
                    >Mudar</a
                  >`
              : html`<a
                  class="botao primario"
                  href="#/sessao/nova?crianca=${c.id}"
                  aria-label="Preparar sessão de ${c.nome}"
                  >Preparar sessão</a
                >`
          }
        </div>
        <div class="acoes-sec">
          <a
            class="link-alvo"
            href="#/sessao/registrar?crianca=${c.id}"
            aria-label="Registrar sessão de ${c.nome}"
            >Registrar sessão</a
          >
          <a class="link-alvo" href="#/semana/${c.id}" aria-label="Planejar semana de ${c.nome}"
            >Planejar semana</a
          >
          <a
            class="link-alvo"
            href="#/jornada/${c.id}"
            aria-label="${posicionada ? `Ver jornada de ${c.nome}` : `Posicionar ${c.nome} na jornada`}"
            >${posicionada ? 'Ver jornada' : 'Posicionar'}</a
          >
        </div>
      `;
      // No cartão de hoje (D19) a sugestão e o botão vêm primeiro: o progresso fica abaixo, sem empurrá-los para fora da tela.
      const ehHoje = c.id === padrao?.id;
      return html`<article class="cartao crianca-cartao ${c.id === padrao?.id ? 'hoje' : ''}">
        <header>
          <h2>${c.id === padrao?.id ? `Hoje com ${c.nome}` : c.nome}</h2>
          <span class="nota">${anos(idade)}</span>
          <a class="link-alvo editar" href="#/crianca/${c.id}" aria-label="Editar ${c.nome}">Editar</a>
        </header>
        ${
          paraRessondar.length > 0
            ? html`<div class="alerta linha" role="note">
                ${icone('arrows-clockwise')}
                <p>
                  ${paraRessondar.length === 1 ? '1 linha' : `${paraRessondar.length} linhas`} de
                  ${c.nome} pedem uma ressondagem.
                </p>
                <a class="link-alvo" href="#/sondagem/${c.id}?ressondagem=1">Fazer a ressondagem</a>
              </div>`
            : ''
        }
        ${ehHoje ? blocoSugestao : ''}
        ${ehHoje ? blocoAcoes : ''}
        ${blocoProgresso}
        ${ehHoje ? '' : blocoAcoes}
      </article>`;
    }),
  );

  return {
    titulo: 'Início',
    conteudo: html`
      <h1>${familiaSemNome(familia) ? 'Olá!' : `Olá, ${familia.educador}!`}</h1>
      ${
        familiaSemNome(familia)
          ? html`<div class="alerta linha" id="pendencia-nome" role="note">
              ${icone('note-pencil')}
              <p><b>Complete o nome da família.</b></p>
              <a class="link-alvo" href="#/familia">Completar agora</a>
            </div>`
          : ''
      }
      ${
        precisaBackup
          ? html`<div class="alerta linha" role="note">
              ${icone('floppy-disk')}
              <p>
                ${ultimoBackup ? `Seu último backup foi em ${dataCurta(ultimoBackup)}. ` : ''}Que tal
                guardar uma cópia? Os dados ficam só neste aparelho.
              </p>
              <a class="link-alvo" href="#/config">Guardar cópia agora</a>
            </div>`
          : ''
      }
      <div class="inicio-familia">
      <div class="inicio-principal">
      ${
        criancas.length === 0
          ? html`<section class="cartao vazio-criancas">
              ${figuraGravura('gladiolo')}
              <h2>Ainda não há crianças por aqui</h2>
              <p>Cadastre a primeira para posicioná-la na jornada e preparar a sessão.</p>
              <a class="botao primario" href="#/crianca/nova">Cadastrar a criança</a>
            </section>`
          : html`<div class="grade-cartoes">${cartoes}</div>`
      }
      <div class="atalhos" id="atalhos-inicio">
        <a class="botao" href="#/crianca/nova">+ Adicionar criança</a>
        <a class="botao" href="#/biblioteca">${icone('books')} Biblioteca</a>
        <a class="botao" href="#/acervo">${icone('gift')} Acervo gratuito</a>
        <a class="botao" href="#/guia">${icone('compass')} Guia das vertentes</a>
      </div>
      </div>
      <section class="ultimas-sessoes" aria-labelledby="ultimas-sessoes">
      <h2 id="ultimas-sessoes">Últimas sessões</h2>
      ${
        sessoes.length
          ? html`<ul class="lista-sessoes">
              ${sessoes.map((s) => {
                const crianca = criancas.find((c) => c.id === s.criancaId);
                const titulos = s.atividadeIds.map((id) => ctx.idx.atividade(id)?.titulo ?? id);
                return html`<li>
                  <a href="#/sessao/${s.id}">
                    <span
                      ><b>${s.codigo}</b> · ${crianca?.nome ?? '—'} · ${dataCurta(s.criadaEm)}
                      ${sessaoRegistrada(s) ? html`<span class="selo-feita">${ROTULO_FEITA}</span>` : ''}</span
                    >
                    <span class="nota">${titulos.join(' + ')}</span>
                  </a>
                </li>`;
              })}
            </ul>
            <p><a class="link-discreto" href="#/sessoes">Ver todas as sessões</a></p>`
          : html`<p class="nota">Nenhuma sessão ainda. Prepare a primeira!</p>`
      }
      </section>
      </div>
    `,
    montar(raiz) {
      const botao = raiz.querySelector<HTMLButtonElement>('#preparar-hoje');
      const proposta = propostaHoje;
      const crianca = criancas.find((c) => c.id === botao?.dataset.crianca);
      if (!botao || !proposta || !crianca) return;
      botao.addEventListener('click', async () => {
        botao.disabled = true; // um toque duplo não cria duas sessões
        try {
          const existentes = (await ctx.repo.sessoes()).map((s) => s.codigo);
          const sessao = montarSessaoDaProposta({
            id: novoId(),
            crianca,
            proposta,
            foco: 'equilibrado',
            agora: ctx.agora(), // a hora do toque, não a de quando a tela abriu
            codigosExistentes: existentes,
          });
          await ctx.repo.salvarSessao(sessao);
          // A prévia continua antes de imprimir: a mãe confere idade, atividades e tempo na página da sessão.
          ctx.ir(`/sessao/${sessao.id}`);
        } catch (erro) {
          console.error(erro);
          botao.disabled = false;
          ctx.avisar('Não foi possível preparar a sessão. Tente de novo.', 'alerta');
        }
      });
    },
  };
};
