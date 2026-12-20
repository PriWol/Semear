import type { FabricaPagina } from '../ui/app';
import { lerFormulario, novoId } from '../ui/app';
import { html, type HtmlSeguro } from '../ui/html';
import { icone } from '../ui/icones';
import { dataLocalISO, idadeEmAnos } from '../domain/datas';
import {
  MENSAGEM_DATA_FEITA,
  dataCompleta,
  filtrarPorFeitas,
  problemaDeDataFeita,
  resumoDeFeitas,
  textoSelo,
  type FiltroFeitas,
  type ResumoFeitas,
} from '../domain/atividades-feitas';
import { montarSessaoFeita } from '../domain/sessao';
import { marcosVisiveis } from '../domain/conteudo';
import { buscarAtividades, criancaParaIdade, dominioDaAtividade } from '../domain/busca';
import {
  TAMANHO_PAGINA,
  fatiarPagina,
  contarFiltrosAtivos,
  mostrarLimparFiltros,
  proximoLote,
  textoContagem,
} from '../domain/paginacao';
import { imprimirAtividadeAvulsa } from './sessao-avulsa';
import { VERTENTES, type Atividade, type Crianca, type Vertente } from '../domain/tipos';

const DURACOES_MAX = [10, 20, 30, 40, 60];
const CHAVE_FILTROS = 'semear:filtros-atividades';
const IDADES = [2, 3, 4, 5, 6, 7, 8]; // faixa do app (2 a 8 anos)
const SITUACOES: { valor: FiltroFeitas; rotulo: string }[] = [
  { valor: 'todas', rotulo: 'Todas' },
  { valor: 'ineditas', rotulo: 'Inéditas' },
  { valor: 'feitas', rotulo: 'Já feitas' },
  { valor: 'repetir', rotulo: 'Para repetir' },
];
const CAMPOS_DO_FILTRO = ['texto', 'dominio', 'vertente', 'duracao', 'idade', 'situacao'];

/**
 * Atividades avulsas (#13): busca uma atividade e imprime só ela, para reforçar uma área fora da
 * sessão planejada. A sessão avulsa entra no histórico como as demais.
 */
export const paginaAtividades: FabricaPagina = async (ctx, params) => {
  // Eventos de marco ligados a sessões: avulsas antigas podem tê-los, e apagar a sessão apaga a observação (#240).
  const lerFeitas = async (criancaId: string): Promise<Map<string, ResumoFeitas>> => {
    const [sessoes, historico] = await Promise.all([
      ctx.repo.sessoes(criancaId),
      ctx.repo.historico(criancaId),
    ]);
    const comEventos = new Set(historico.flatMap((e) => (e.sessaoId ? [e.sessaoId] : [])));
    return resumoDeFeitas(sessoes, criancaId, comEventos);
  };
  const familia = await ctx.repo.familia();
  const criancas = await ctx.repo.criancas();
  const crianca = criancas.find((c) => c.id === params.crianca) ?? criancas[0] ?? null;
  // O que cada criança já fez vem das sessões registradas (#240); só a criança escolhida é lida de cada vez.
  let resumos: Map<string, ResumoFeitas> = crianca ? await lerFeitas(crianca.id) : new Map();
  const publicadas = ctx.idx.conteudo.atividades.filter((a) => a.autoria.status === 'publicado');
  const dominios = ctx.idx.conteudo.dominios.filter((d) =>
    publicadas.some((a) => dominioDaAtividade(a, ctx.idx) === d.id),
  );

  /** Título do marco principal e "+N" (QA3); o código curto só no title. A ficha impressa mantém o código (§5.7). */
  const marcosDoCartao = (a: Atividade): HtmlSeguro | '' => {
    const ids = marcosVisiveis(ctx.idx, a);
    const principal = ids[0];
    if (!principal) return '';
    const titulo = ctx.idx.marco(principal)?.titulo ?? '';
    const mais = ids.length > 1 ? ` +${ids.length - 1}` : '';
    return html`· <span class="marco-cartao" title="${ids.join(', ')}">${titulo}${mais}</span>`;
  };

  const cartao = (a: Atividade): HtmlSeguro => {
    const folha = a.folhas[0];
    const resumo = resumos.get(a.id);
    return html`<li class="cartao" data-atividade="${a.id}">
      ${
        crianca
          ? resumo
            ? html`<span class="selo-feita selo-situacao">✓ ${textoSelo(resumo)}</span>`
            : html`<span class="selo-pronto selo-situacao">${textoSelo(resumo)}</span>`
          : ''
      }
      <h2><a href="#/atividade/${a.id}">${a.titulo}</a></h2>
      <p class="nota">
        ${a.duracaoMin} min · ${a.idade[0]} a ${a.idade[1]} anos
        ${marcosDoCartao(a)}
      </p>
      <p>${a.objetivo.replace(/\*+/g, '')}</p>
      ${folha ? html`<p class="nota">Primeira folha: ${folha.titulo}</p>` : ''}
      <div class="acoes-cartao">
        <button class="botao primario" type="button" data-imprimir="${a.id}"
          ${crianca ? '' : 'disabled'}>
          ${icone('printer')} Imprimir esta atividade
        </button>
        <button class="botao" type="button" data-marcar="${a.id}" ${crianca ? '' : 'disabled'}>
          Marcar como feita
        </button>
      </div>
    </li>`;
  };
  const cartoes = (itens: Atividade[]): string => itens.map((a) => cartao(a).valor).join('');

  return {
    titulo: 'Atividades',
    conteudo: html`
      <h1>Atividades</h1>
      <p class="nota">
        Procure uma atividade e imprima só ela, para reforçar uma área fora da sessão planejada.
      </p>
      ${
        !familia || !crianca
          ? html`<p class="alerta">
              Cadastre uma criança para imprimir.
              ${
                familia
                  ? html`<a href="#/crianca/nova">Cadastrar a criança</a>`
                  : html`<a href="#/familia">Cadastrar a família</a>`
              }
            </p>`
          : ''
      }
      <form class="cartao formulario" id="filtros-atividades" role="search">
        <label>Buscar <input type="search" name="texto" placeholder="título, objetivo, marco ou tema" /></label>
        <details id="filtros-recolhidos">
          <summary>Filtros (0)</summary>
          <div class="filtros-campos">
        ${
          criancas.length > 1
            ? html`<label
                >Para quem imprimir
                <select name="crianca">
                  ${criancas.map(
                    (c) =>
                      html`<option value="${c.id}" ${c.id === crianca?.id ? 'selected' : ''}>${c.nome}</option>`,
                  )}
                </select></label
              >`
            : ''
        }
        <label
          >Situação
          <select name="situacao" ${crianca ? '' : 'disabled'}>
            ${SITUACOES.map((o) => html`<option value="${o.valor}">${o.rotulo}</option>`)}
          </select></label
        >
        ${
          crianca
            ? ''
            : html`<p class="nota">Escolha uma criança para ver inéditas e já feitas.</p>`
        }
        <label
          >Área
          <select name="dominio">
            <option value="">Todas</option>
            ${dominios.map((d) => html`<option value="${d.id}">${d.nome}</option>`)}
          </select></label
        >
        <label
          >Vertente
          <select name="vertente">
            <option value="">Todas</option>
            ${VERTENTES.map((v) => html`<option value="${v}">${v}</option>`)}
          </select></label
        >
        <label
          >Duração
          <select name="duracao">
            <option value="">Qualquer</option>
            ${DURACOES_MAX.map((d) => html`<option value="${d}">até ${d} min</option>`)}
          </select></label
        >
        <label
          >Idade
          <select name="idade">
            <option value="">Qualquer</option>
            ${crianca ? html`<option value="crianca">Idade de ${crianca.nome}</option>` : ''}
            ${IDADES.map((i) => html`<option value="${i}">${i} anos</option>`)}
          </select></label
        >
          </div>
        </details>
      </form>
      <p id="contagem-atividades" class="nota" role="status" aria-live="polite" tabindex="-1"></p>
      <button class="link-botao" type="button" id="limpar-filtros" hidden>Limpar filtros</button>
      <div id="resultado-atividades"></div>
      <button class="botao" type="button" id="ver-mais" hidden></button>
      <dialog class="dialogo-feita" id="dialogo-feita" aria-labelledby="dialogo-feita-titulo"></dialog>
    `,
    montar(raiz) {
      const form = raiz.querySelector<HTMLFormElement>('#filtros-atividades');
      const resultado = raiz.querySelector<HTMLElement>('#resultado-atividades');
      const contagem = raiz.querySelector<HTMLElement>('#contagem-atividades');
      const limpar = raiz.querySelector<HTMLButtonElement>('#limpar-filtros');
      const verMais = raiz.querySelector<HTMLButtonElement>('#ver-mais');
      if (!form || !resultado || !contagem || !limpar || !verMais) return;
      form.addEventListener('submit', (ev) => ev.preventDefault());

      const campo = (n: string) => form.elements.namedItem(n) as HTMLInputElement | null;
      const escolhida = () => criancas.find((c) => c.id === campo('crianca')?.value) ?? crianca;

      // Resultado completo da busca atual e quantos já aparecem (#130): muda busca/filtro, volta a 20.
      let achadas: Atividade[] = [];
      let mostrando = TAMANHO_PAGINA;

      const valoresFiltro = () => ({
        texto: campo('texto')?.value ?? '',
        dominio: campo('dominio')?.value ?? '',
        vertente: campo('vertente')?.value ?? '',
        duracao: campo('duracao')?.value ?? '',
        idade: campo('idade')?.value ?? '',
        // "Todas" não é filtro: o contador só conta quando a situação restringe a lista.
        situacao: campo('situacao')?.value === 'todas' ? '' : (campo('situacao')?.value ?? ''),
      });

      const painel = raiz.querySelector<HTMLElement>('#filtros-recolhidos');
      const resumo = raiz.querySelector<HTMLElement>('#filtros-recolhidos > summary');

      const atualizarRodape = () => {
        // O painel abre sempre fechado: o número no botão é o aviso de que há filtro ativo (TEL-4).
        const ativos = contarFiltrosAtivos(valoresFiltro());
        if (resumo) resumo.textContent = `Filtros (${ativos})`;
        painel?.setAttribute('data-ativos', String(ativos));
        contagem.textContent = textoContagem(achadas.length, mostrando);
        limpar.hidden = !mostrarLimparFiltros(valoresFiltro());
        const lote = proximoLote(achadas.length, mostrando);
        verMais.hidden = lote === 0;
        verMais.textContent = `Ver mais ${lote}`;
      };

      const hojeLocal = () => dataLocalISO(new Date(ctx.agora()));

      const atualizar = (manter = false) => {
        const alvo = escolhida();
        // "Idade de <criança>" usa a idade atual dela; os números escolhem uma idade qualquer (2 a 8).
        const escolhaIdade = campo('idade')?.value ?? '';
        const idade =
          escolhaIdade === 'crianca'
            ? alvo
              ? Math.floor(idadeEmAnos(alvo.nascimento, new Date(ctx.agora())))
              : undefined
            : escolhaIdade
              ? Number(escolhaIdade)
              : undefined;
        achadas = buscarAtividades(
          publicadas,
          {
            texto: campo('texto')?.value ?? '',
            dominio: campo('dominio')?.value || undefined,
            vertente: (campo('vertente')?.value || undefined) as Vertente | undefined,
            duracaoMax: campo('duracao')?.value ? Number(campo('duracao')?.value) : undefined,
            idade,
          },
          ctx.idx,
        ).map((r) => r.atividade);
        const situacao = (campo('situacao')?.value || 'todas') as FiltroFeitas;
        if (alvo) achadas = filtrarPorFeitas(achadas, resumos, situacao, hojeLocal());
        // Depois de marcar ou desfazer, o "Ver mais" já aberto continua aberto.
        mostrando = manter ? Math.max(mostrando, TAMANHO_PAGINA) : TAMANHO_PAGINA;
        resultado.innerHTML =
          achadas.length === 0
            ? vazio(situacao, alvo).valor
            : `<ul class="lista-atividades">${cartoes(fatiarPagina(achadas, mostrando))}</ul>`;
        atualizarRodape();
      };

      const vazio = (situacao: FiltroFeitas, alvo: Crianca | null): HtmlSeguro =>
        situacao === 'ineditas' && alvo
          ? html`<div class="cartao vazio-feitas">
              <p><strong>Nenhuma inédita: ${alvo.nome} já fez todas estas.</strong></p>
              <p class="nota">Veja as "Para repetir" ou tire o filtro.</p>
              <div class="acoes-cartao">
                <button class="botao" type="button" data-ver-repetir>Ver para repetir</button>
                <button class="botao" type="button" data-limpar-vazio>Limpar filtros</button>
              </div>
            </div>`
          : html`<p class="nota">
              Nenhuma atividade encontrada. Tente outra palavra ou tire um filtro.
            </p>`;

      // Troca de criança (ou idade que escolhe a criança): relê o que ela já fez antes de redesenhar.
      let leitura = 0;
      const trocarResumos = async () => {
        const alvo = escolhida();
        const minha = ++leitura;
        const novo = alvo ? await lerFeitas(alvo.id) : new Map();
        if (minha !== leitura) return; // outra troca chegou depois
        resumos = novo;
        atualizar();
      };

      const guardarFiltros = () => {
        try {
          sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFormulario(form)));
        } catch {
          /* sem armazenamento: só não lembra */
        }
      };

      // "Ver mais" acrescenta ao fim da lista, sem redesenhar o que já está na tela (o foco não se perde).
      verMais.addEventListener('click', () => {
        const lista = resultado.querySelector('ul');
        if (!lista) return;
        const antes = mostrando;
        mostrando += proximoLote(achadas.length, mostrando);
        lista.insertAdjacentHTML('beforeend', cartoes(achadas.slice(antes, mostrando)));
        atualizarRodape();
      });

      limpar.addEventListener('click', () => {
        for (const nome of CAMPOS_DO_FILTRO) {
          const el = campo(nome);
          if (el) el.value = nome === 'situacao' ? 'todas' : '';
        }
        atualizar();
        guardarFiltros();
        campo('texto')?.focus();
      });
      // Filtros guardados na sessão do navegador: ao voltar da página de uma atividade, a busca continua.
      // Nada sai do aparelho; se o armazenamento falhar, a lista só abre sem filtros.
      try {
        const salvo = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) ?? '{}') as Record<
          string,
          unknown
        >;
        for (const [nome, valor] of Object.entries(salvo)) {
          const el = campo(nome);
          if (el && typeof valor === 'string' && nome !== 'crianca' && nome !== 'situacao')
            el.value = valor;
        }
      } catch {
        /* sem armazenamento: segue sem restaurar */
      }
      atualizar();
      form.addEventListener('input', (ev) => {
        // Escolher a idade de uma criança já deixa "Para quem imprimir" nela. Só quando o evento vem do
        // select de idade, para não desfazer uma escolha manual feita depois (TEL-4).
        if (ev.target === campo('idade')) {
          const quem = criancaParaIdade(
            criancas,
            campo('idade')?.value ?? '',
            new Date(ctx.agora()),
            crianca?.id,
          );
          const select = campo('crianca');
          if (quem && select) select.value = quem.id;
        }
        guardarFiltros();
        if (ev.target === campo('crianca') || ev.target === campo('idade')) void trocarResumos();
        else atualizar();
      });

      // Estado vazio de "Inéditas": atalhos para sair dele sem procurar o filtro.
      raiz.addEventListener('click', (ev) => {
        const alvo = ev.target as HTMLElement;
        if (alvo.closest('[data-ver-repetir]')) {
          const sel = campo('situacao');
          if (sel) sel.value = 'repetir';
          atualizar();
          campo('texto')?.focus();
        } else if (alvo.closest('[data-limpar-vazio]')) {
          limpar.click();
        }
      });

      // ---------- "Marcar como feita" (#240): folha com data, lista de datas e desfazer com confirmação ----------
      const dialogo = raiz.querySelector<HTMLDialogElement>('#dialogo-feita');
      let aberta: { atividade: Atividade; crianca: Crianca; botao: HTMLElement } | null = null;
      let confirmando: string | null = null; // sessaoId esperando "Apagar" ou "Manter"
      let aviso = '';
      let erroData = '';

      const linhasDeDatas = (r: ResumoFeitas | undefined): HtmlSeguro =>
        !r || r.registros.length === 0
          ? html``
          : html`<h3>Já registrada em</h3>
              <ul class="datas-feitas">
                ${r.registros.map((g) =>
                  confirmando === g.sessaoId
                    ? html`<li class="alerta" data-confirmar="${g.sessaoId}">
                        <p>Apagar este registro de ${dataCompleta(g.data)}?</p>
                        <div class="acoes-cartao">
                          <button class="botao perigo" type="button" data-apagar="${g.sessaoId}">Apagar</button>
                          <button class="botao" type="button" data-manter>Manter</button>
                        </div>
                      </li>`
                    : html`<li>
                        <span>${dataCompleta(g.data)}</span>
                        ${
                          g.desfazivel
                            ? html`<button class="botao perigo" type="button" data-desfazer="${g.sessaoId}"
                                aria-label="Desfazer o registro de ${dataCompleta(g.data)}">Desfazer</button>`
                            : html`<a href="#/sessao/${g.sessaoId}">Ver sessão</a>`
                        }
                      </li>`,
                )}
              </ul>`;

      const desenharDialogo = () => {
        if (!dialogo || !aberta) return;
        const valorData =
          dialogo.querySelector<HTMLInputElement>('#data-feita')?.value ?? hojeLocal();
        dialogo.innerHTML =
          html`<form method="dialog" class="dialogo-feita-corpo" id="form-feita" novalidate>
          <h2 id="dialogo-feita-titulo">Marcar como feita</h2>
          <p class="nota">
            ${aberta.atividade.titulo} · ${aberta.crianca.nome}. Não muda a jornada: só registra que a
            atividade foi feita.
          </p>
          <label
            >Data em que foi feita
            <input
              type="date"
              id="data-feita"
              name="data"
              max="${hojeLocal()}"
              value="${valorData}"
              ${erroData ? html`aria-invalid="true" aria-describedby="erro-data-feita"` : ''}
            />
          </label>
          <p class="alerta erro" id="erro-data-feita" role="alert" ${erroData ? '' : 'hidden'}>${erroData}</p>
          ${linhasDeDatas(resumos.get(aberta.atividade.id))}
          <p class="nota" role="status">${aviso}</p>
          <div class="acoes-cartao">
            <button class="botao primario" type="submit" id="salvar-feita">Salvar</button>
            <button class="botao" type="button" data-fechar-feita>Cancelar</button>
          </div>
        </form>`.valor;
      };

      const abrirDialogo = (atividade: Atividade, botao: HTMLElement) => {
        const alvo = escolhida();
        if (!dialogo || !alvo) return;
        aberta = { atividade, crianca: alvo, botao };
        confirmando = null;
        aviso = '';
        erroData = '';
        // Folha nova começa em hoje: sem limpar, desenharDialogo reaproveitaria a data digitada na abertura anterior.
        dialogo.innerHTML = '';
        desenharDialogo();
        dialogo.showModal();
        dialogo.querySelector<HTMLElement>('#data-feita')?.focus();
      };

      // Cartão atualizado no lugar; se ele sair da lista por causa do filtro, o foco vai à contagem.
      const depoisDeMudar = async (atividadeId: string, quem: Crianca) => {
        resumos = await lerFeitas(quem.id);
        atualizar(true);
        desenharDialogo();
        const cartao = resultado.querySelector<HTMLElement>(`[data-atividade="${atividadeId}"]`);
        if (aberta) aberta.botao = cartao?.querySelector<HTMLElement>('[data-marcar]') ?? contagem;
      };

      // Trava de reentrada: dois toques rápidos em Salvar (ou Enter duplo) gravariam duas sessões (Dev B, #256).
      let salvando = false;
      const salvarFeita = async () => {
        if (!aberta || !dialogo || salvando) return;
        salvando = true;
        try {
          await gravarFeita(aberta, dialogo);
        } finally {
          salvando = false;
        }
      };

      const gravarFeita = async (atual: NonNullable<typeof aberta>, dialogo: HTMLDialogElement) => {
        const { atividade, crianca: quem } = atual;
        const texto = dialogo.querySelector<HTMLInputElement>('#data-feita')?.value ?? '';
        const problema = problemaDeDataFeita(texto, new Date(ctx.agora()));
        if (problema) {
          erroData = MENSAGEM_DATA_FEITA[problema];
          aviso = '';
          desenharDialogo();
          dialogo.querySelector<HTMLElement>('#data-feita')?.focus();
          return;
        }
        erroData = '';
        const existentes = (await ctx.repo.sessoes()).map((x) => x.codigo);
        const sessao = montarSessaoFeita({
          id: novoId(),
          crianca: quem,
          atividade,
          data: texto,
          agora: ctx.agora(),
          codigosExistentes: existentes,
        });
        await ctx.repo.registrarSessaoNova(sessao, []);
        aviso = `Registrado em ${dataCompleta(texto)}.`;
        await depoisDeMudar(atividade.id, quem);
        dialogo.close(); // devolve o foco ao botão do cartão (evento "close")
      };

      const apagarFeita = async (sessaoId: string) => {
        if (!aberta) return;
        const { atividade, crianca: quem } = aberta;
        await ctx.repo.removerSessao(sessaoId);
        confirmando = null;
        aviso = 'Registro apagado';
        await depoisDeMudar(atividade.id, quem);
        dialogo?.querySelector<HTMLElement>('[data-desfazer], #salvar-feita')?.focus();
      };

      dialogo?.addEventListener('close', () => {
        const botao = aberta?.botao;
        aberta = null;
        // O botão pode ter sido redesenhado: procura de novo pelo id da atividade.
        if (botao && botao.isConnected) botao.focus();
      });
      // Esc com confirmação aberta só volta atrás (não fecha a folha).
      dialogo?.addEventListener('cancel', (ev) => {
        if (confirmando) {
          ev.preventDefault();
          confirmando = null;
          desenharDialogo();
          dialogo.querySelector<HTMLElement>('[data-desfazer]')?.focus();
        }
      });
      dialogo?.addEventListener('submit', (ev) => {
        ev.preventDefault();
        void salvarFeita();
      });
      dialogo?.addEventListener('click', (ev) => {
        const alvo = ev.target as HTMLElement;
        const desfazer = alvo.closest<HTMLElement>('[data-desfazer]');
        if (desfazer) {
          confirmando = desfazer.dataset.desfazer ?? null;
          desenharDialogo();
          dialogo.querySelector<HTMLElement>('[data-manter]')?.focus(); // a opção segura
        } else if (alvo.closest('[data-manter]')) {
          const id = confirmando;
          confirmando = null;
          desenharDialogo();
          dialogo.querySelector<HTMLElement>(`[data-desfazer="${id}"]`)?.focus();
        } else if (alvo.closest('[data-apagar]')) {
          void apagarFeita(alvo.closest<HTMLElement>('[data-apagar]')?.dataset.apagar ?? '');
        } else if (alvo.closest('[data-fechar-feita]')) {
          dialogo.close();
        }
      });
      raiz.addEventListener('click', (ev) => {
        const botao = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-marcar]');
        const atividade = botao && publicadas.find((a) => a.id === botao.dataset.marcar);
        if (botao && atividade) abrirDialogo(atividade, botao);
      });

      let gerando = false;
      raiz.addEventListener('click', async (ev) => {
        const botao = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-imprimir]');
        const alvo = escolhida();
        if (!botao || !alvo || gerando) return;
        gerando = true; // evita duas sessões com o mesmo código num clique duplo
        botao.disabled = true;
        const atividade = publicadas.find((a) => a.id === botao.dataset.imprimir);
        if (!atividade) {
          gerando = false;
          botao.disabled = false;
          return;
        }
        await imprimirAtividadeAvulsa(ctx, atividade, alvo);
      });
    },
  };
};
