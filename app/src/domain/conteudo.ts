// Índice e validação do conteúdo curado. Funções puras: recebem o conteúdo já carregado.
import { ehNomeDeIcone } from './icones';
import { estaPublicavel, validarRevisao } from './revisao';
import {
  TIPOS_INDICACAO,
  VERTENTES,
  type Atividade,
  type Conteudo,
  type Dominio,
  type Folha,
  type Linha,
  type Livro,
  type Marco,
  type OrientacaoPais,
  type OrientacaoVertente,
  type Vertente,
  type Referencia,
} from './tipos';

export interface IndiceConteudo {
  conteudo: Conteudo;
  dominio(id: string): Dominio | undefined;
  linha(id: string): Linha | undefined;
  dominioDaLinha(linhaId: string): Dominio | undefined;
  marco(id: string): Marco | undefined;
  /** marcos da linha, em ordem */
  marcosDaLinha(linhaId: string): Marco[];
  atividade(id: string): Atividade | undefined;
  /** atividades publicadas que trabalham o marco (como principal) */
  atividadesDoMarco(marcoId: string): Atividade[];
  /** atividades complementares publicadas (sem marcos; §3.0) */
  complementares(): Atividade[];
  /** atividades publicadas cujos marcos principais estão na linha */
  atividadesDaLinha(linhaId: string): Atividade[];
  livro(id: string): Livro | undefined;
  referencia(id: string): Referencia | undefined;
}

export function linhaDoMarco(marcoId: string): string {
  return marcoId.split('.').slice(0, 2).join('.');
}

/**
 * Marcos que uma atividade pode mostrar. Só conteúdo aprovado entra no índice (`carregarConteudo`),
 * mas uma atividade aprovada pode citar um marco ainda em rascunho; esse id não existe para a
 * família e nunca aparece, nem some do cálculo, como id cru ou título vazio. Fonte única para
 * pacote, ficha de registro, proposta de sessão, busca e telas.
 */
export function marcosVisiveis(
  idx: Pick<IndiceConteudo, 'marco'>,
  atividade: Pick<Atividade, 'marcos'>,
): string[] {
  return atividade.marcos.filter((id) => idx.marco(id) !== undefined);
}

/** Igual a `marcosVisiveis`, para os marcos de revisão (`revisa`). */
export function revisaVisivel(
  idx: Pick<IndiceConteudo, 'marco'>,
  atividade: Pick<Atividade, 'revisa'>,
): string[] {
  return (atividade.revisa ?? []).filter((id) => idx.marco(id) !== undefined);
}

export function criarIndice(conteudo: Conteudo): IndiceConteudo {
  const dominios = new Map(conteudo.dominios.map((d) => [d.id, d]));
  const linhas = new Map<string, Linha>();
  const dominioPorLinha = new Map<string, Dominio>();
  for (const d of conteudo.dominios) {
    for (const l of d.linhas ?? []) {
      linhas.set(l.id, l);
      dominioPorLinha.set(l.id, d);
    }
  }
  const marcos = new Map(conteudo.marcos.map((m) => [m.id, m]));
  const marcosPorLinha = new Map<string, Marco[]>();
  for (const m of conteudo.marcos) {
    const lista = marcosPorLinha.get(m.linha) ?? [];
    lista.push(m);
    marcosPorLinha.set(m.linha, lista);
  }
  for (const lista of marcosPorLinha.values()) lista.sort((a, b) => a.ordem - b.ordem);

  const publicadas = conteudo.atividades.filter(
    (a) => a.autoria.status === 'publicado' && estaPublicavel(a),
  );
  const atividades = new Map(conteudo.atividades.map((a) => [a.id, a]));
  const livros = new Map(conteudo.livros.map((l) => [l.id, l]));
  const referencias = new Map(conteudo.referencias.map((r) => [r.id, r]));

  return {
    conteudo,
    dominio: (id) => dominios.get(id),
    linha: (id) => linhas.get(id),
    dominioDaLinha: (id) => dominioPorLinha.get(id),
    marco: (id) => marcos.get(id),
    marcosDaLinha: (id) => marcosPorLinha.get(id) ?? [],
    atividade: (id) => atividades.get(id),
    atividadesDoMarco: (marcoId) => publicadas.filter((a) => a.marcos.includes(marcoId)),
    complementares: () => publicadas.filter((a) => a.marcos.length === 0),
    atividadesDaLinha: (linhaId) =>
      publicadas.filter((a) => a.marcos.some((m) => linhaDoMarco(m) === linhaId)),
    livro: (id) => livros.get(id),
    referencia: (id) => referencias.get(id),
  };
}

// ---------- Validação ----------

export interface ResultadoValidacao {
  /** problemas que quebram o app: precisam ser corrigidos antes de publicar */
  erros: string[];
  /** conteúdo incompleto, mas utilizável (ex.: pré-requisito ainda não escrito) */
  avisos: string[];
}

const TIPOS_FOLHA: Folha['tipo'][] = [
  'ligar',
  'marcar',
  'cartas',
  'desenho',
  'contar',
  'quadro-dez',
  'comparar',
];

/** Atividade sem marcos só vale como complementar: domínio sem jornada e categoria conhecida. */
function validarComplementar(a: Atividade, idx: IndiceConteudo, erros: string[]): void {
  const dominio = a.dominio ? idx.dominio(a.dominio) : undefined;
  if (!dominio || dominio.comJornada) {
    erros.push(
      `Atividade ${a.id}: sem marco, precisa de "dominio" de um domínio sem jornada (complementar)`,
    );
  } else if (!a.categoria || !dominio.categorias?.includes(a.categoria)) {
    erros.push(`Atividade ${a.id}: categoria "${a.categoria ?? ''}" não existe em ${dominio.id}`);
  }
}

const CAMPOS_DA_ORIENTACAO = ['porQueImporta', 'comoParticipar', 'sinaisDeAtencao'] as const;

/** Orientação para os pais: texto preenchido, vertentes conhecidas e referências que existem. */
function validarOrientacao(
  m: Marco,
  o: OrientacaoPais,
  idx: IndiceConteudo,
  erros: string[],
): void {
  for (const campo of CAMPOS_DA_ORIENTACAO) {
    if (typeof o[campo] !== 'string' || o[campo].trim() === '')
      erros.push(`Marco ${m.id}: orientação para os pais com "${campo}" vazio`);
  }
  // Dado de fora: sem a lista, a tela da jornada quebraria ao montar as referências.
  if (!Array.isArray(o.referencias))
    erros.push(`Marco ${m.id}: orientação para os pais com "referencias" que não é uma lista`);
  const citadas = Array.isArray(o.referencias) ? [...o.referencias] : [];
  for (const [vertente, texto] of Object.entries(o.porVertente ?? {})) {
    if (!(VERTENTES as readonly string[]).includes(vertente)) {
      erros.push(`Marco ${m.id}: vertente "${vertente}" desconhecida na orientação para os pais`);
      continue;
    }
    const t = texto as OrientacaoVertente | null;
    if (typeof t !== 'object' || t === null) {
      erros.push(`Marco ${m.id}: texto da vertente ${vertente} inválido`);
      continue;
    }
    if (typeof t.comoParticipar !== 'string' || t.comoParticipar.trim() === '')
      erros.push(`Marco ${m.id}: texto da vertente ${vertente} com "comoParticipar" vazio`);
    if (
      typeof t.comoParticipar === 'string' &&
      t.comoParticipar.includes('{idade}') &&
      m.idadeIntroducao[vertente as Vertente] === undefined
    )
      erros.push(
        `Marco ${m.id}: texto da vertente ${vertente} usa {idade}, mas o marco não tem idadeIntroducao dessa vertente`,
      );
    if (Array.isArray(t.referencias)) citadas.push(...t.referencias);
    else
      erros.push(
        `Marco ${m.id}: texto da vertente ${vertente} com "referencias" que não é uma lista`,
      );
  }
  const ids = new Set<string>();
  for (const c of citadas) {
    const id = validarCitacao(m.id, c, erros);
    if (id !== undefined) ids.add(id);
  }
  for (const id of ids) {
    if (!idx.referencia(id)) erros.push(`Marco ${m.id}: referência "${id}" não existe no catálogo`);
  }
}

// Só números, espaço, vírgula, hífen, travessão e "e" ("53 e 79–80"); curto, para caber na linha da referência.
const PAGINAS_VALIDAS = /^[0-9][0-9 ,\-–e]*$/;

/**
 * Citação de referência: texto (id) ou `{ id, paginas }`. Dado de fora, então recusa chave desconhecida e
 * `paginas` com HTML ou fora do formato (#147). Devolve o id, ou undefined se a citação não tem forma.
 */
function validarCitacao(marcoId: string, c: unknown, erros: string[]): string | undefined {
  if (typeof c === 'string') return c;
  if (typeof c !== 'object' || c === null || typeof (c as { id?: unknown }).id !== 'string') {
    erros.push(
      `Marco ${marcoId}: citação de referência inválida (esperado texto ou { id, paginas })`,
    );
    return undefined;
  }
  const { id, paginas, ...resto } = c as { id: string; paginas?: unknown };
  for (const chave of Object.keys(resto))
    erros.push(`Marco ${marcoId}: citação da referência "${id}" com chave desconhecida "${chave}"`);
  if (typeof paginas !== 'string' || paginas.length > 20 || !PAGINAS_VALIDAS.test(paginas))
    erros.push(`Marco ${marcoId}: citação da referência "${id}" com "paginas" inválido`);
  return id;
}

/**
 * Dado de fora: confere o formato antes de usar. O link hoje aparece só como texto na tela, mas aceitamos
 * apenas https para que possa virar `href` sem risco (`javascript:` e similares ficam de fora).
 */
function validarReferencia(r: Referencia, erros: string[]): void {
  const vazio = (t: unknown) => typeof t !== 'string' || t.trim() === '';
  if (vazio(r.autores) || vazio(r.titulo) || vazio(r.veiculo))
    erros.push(`Referência ${r.id}: autores, título e veículo são obrigatórios`);
  // `*` vira itálico em textoRico e deformaria o ABNT (o título já entra entre asteriscos).
  else if (/\*/.test(`${r.autores}${r.titulo}${r.veiculo}`))
    erros.push(`Referência ${r.id}: autores, título e veículo não podem conter "*"`);
  else if (!Number.isInteger(r.ano) || r.ano < 1000 || r.ano > 2100)
    erros.push(`Referência ${r.id}: ano inválido`);
  else if (r.link !== undefined && !/^https:\/\/\S+$/.test(r.link))
    erros.push(`Referência ${r.id}: o link precisa começar com https://`);
}

export function validarConteudo(
  conteudo: Conteudo,
  /** ids dos cadernos do catálogo do Tesouro (domain/ não lê o catálogo); sem eles, nenhum caderno é aceito */
  cadernosConhecidos: readonly string[] = [],
): ResultadoValidacao {
  const erros: string[] = [];
  const avisos: string[] = [];
  const idx = criarIndice(conteudo);

  const vistos = new Set<string>();
  const unico = (id: string, tipo: string) => {
    if (vistos.has(id)) erros.push(`${tipo} com id repetido: ${id}`);
    vistos.add(id);
  };

  for (const d of conteudo.dominios) {
    unico(d.id, 'Domínio');
    // Dado de fora: o ícone é um nome do conjunto (ADR 0034); emoji ou texto livre não passa.
    if (!ehNomeDeIcone(d.icone))
      erros.push(`Domínio ${d.id}: ícone "${String(d.icone)}" não existe no conjunto de ícones`);
    for (const l of d.linhas ?? []) {
      unico(l.id, 'Linha');
      if (!l.id.startsWith(`${d.id}.`))
        erros.push(`Linha ${l.id} não começa com o domínio ${d.id}`);
    }
    for (const t of d.trilhas ?? []) {
      for (const p of t.preRequisitos ?? []) {
        if (!idx.marco(p)) avisos.push(`Trilha ${t.id}: pré-requisito ${p} ainda não existe`);
      }
    }
  }

  // O catálogo tem seu próprio espaço de ids (não concorre com marcos nem atividades).
  const idsDeReferencia = new Set<string>();
  for (const r of conteudo.referencias) {
    if (idsDeReferencia.has(r.id)) erros.push(`Referência com id repetido: ${r.id}`);
    idsDeReferencia.add(r.id);
    validarReferencia(r, erros);
  }

  const ordensPorLinha = new Map<string, Set<number>>();
  for (const m of conteudo.marcos) {
    unico(m.id, 'Marco');
    if (m.revisao !== undefined) validarRevisao(m.revisao, `Marco ${m.id}`, erros);
    const linha = idx.linha(m.linha);
    if (!linha) {
      erros.push(`Marco ${m.id}: linha ${m.linha} não existe`);
      continue;
    }
    if (!m.id.startsWith(`${m.linha}.`))
      erros.push(`Marco ${m.id} não começa com a linha ${m.linha}`);
    if (!idx.dominioDaLinha(m.linha)?.comJornada) {
      avisos.push(`Marco ${m.id}: o domínio da linha ${m.linha} ainda não tem jornada`);
    }
    const ordens = ordensPorLinha.get(m.linha) ?? new Set<number>();
    if (ordens.has(m.ordem)) erros.push(`Linha ${m.linha}: ordem ${m.ordem} repetida (${m.id})`);
    ordens.add(m.ordem);
    ordensPorLinha.set(m.linha, ordens);
    // Dado de fora: o JSON pode não ter o campo, apesar do tipo.
    const orientacao = m.orientacaoPais as OrientacaoPais | undefined;
    if (orientacao) validarOrientacao(m, orientacao, idx, erros);
    else erros.push(`Marco ${m.id}: falta a orientação para os pais (obrigatória em todo marco)`);
    for (const p of m.preRequisitos) {
      if (p === m.id) erros.push(`Marco ${m.id} é pré-requisito de si mesmo`);
      else if (!idx.marco(p)) avisos.push(`Marco ${m.id}: pré-requisito ${p} ainda não existe`);
    }
  }

  for (const a of conteudo.atividades) {
    if (a.revisao !== undefined) validarRevisao(a.revisao, `Atividade ${a.id}`, erros);
    unico(a.id, 'Atividade');
    if (a.marcos.length === 0) validarComplementar(a, idx, erros);
    if (
      a.palavrasChave !== undefined &&
      (!Array.isArray(a.palavrasChave) ||
        a.palavrasChave.some((p) => typeof p !== 'string' || p.trim() === ''))
    )
      erros.push(`Atividade ${a.id}: "palavrasChave" precisa ser uma lista de textos preenchidos`);
    if (a.idade[0] < 3) {
      // Aos 2 anos o risco é engasgo e a atenção é curta: aviso obrigatório e atividades curtas (#71).
      if (!a.cuidados?.trim())
        erros.push(
          `Atividade ${a.id}: começa antes dos 3 anos e precisa de "cuidados" (materiais pequenos)`,
        );
      if (a.duracaoMin > 10)
        erros.push(`Atividade ${a.id}: para 2 anos deve durar até 10 min (tem ${a.duracaoMin})`);
    }
    if (a.materialImpresso) {
      // Dado de fora: confere o formato antes de usar (nunca lança, sempre reporta).
      const { volume, caderno, unidade, paginas } = a.materialImpresso as {
        volume?: unknown;
        caderno?: unknown;
        unidade: unknown;
        paginas: unknown;
      };
      const inteiro = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1;
      if (volume !== undefined && caderno !== undefined)
        erros.push(`Atividade ${a.id}: material impresso com volume e caderno ao mesmo tempo`);
      else if (volume === undefined && caderno === undefined)
        erros.push(`Atividade ${a.id}: material impresso sem volume nem caderno`);
      else if (caderno !== undefined && !cadernosConhecidos.includes(caderno as string))
        erros.push(`Atividade ${a.id}: caderno ${String(caderno)} não existe no catálogo`);
      else if ((volume !== undefined && !inteiro(volume)) || !inteiro(unidade))
        erros.push(`Atividade ${a.id}: material impresso com volume ou unidade inválidos`);
      else if (
        !Array.isArray(paginas) ||
        paginas.length !== 2 ||
        !inteiro(paginas[0]) ||
        !inteiro(paginas[1]) ||
        paginas[1] < paginas[0]
      )
        erros.push(`Atividade ${a.id}: material impresso com páginas inválidas`);
    }
    for (const m of [...a.marcos, ...(a.revisa ?? [])]) {
      if (!idx.marco(m)) erros.push(`Atividade ${a.id}: marco ${m} não existe`);
    }
    if (a.idade[0] > a.idade[1]) erros.push(`Atividade ${a.id}: faixa de idade invertida`);
    if (a.duracaoMin <= 0) erros.push(`Atividade ${a.id}: duração precisa ser maior que zero`);
    if (a.folhas.length === 0) avisos.push(`Atividade ${a.id}: não tem folhas para a criança`);
    a.folhas.forEach((f, i) => {
      const onde = `Atividade ${a.id}, folha ${i + 1}`;
      if (!TIPOS_FOLHA.includes(f.tipo)) {
        erros.push(`${onde}: tipo de folha desconhecido "${(f as { tipo: string }).tipo}"`);
        return;
      }
      if (f.tipo === 'contar') {
        for (const item of f.itens) {
          if (!item.opcoes.includes(item.quantidade)) {
            erros.push(
              `${onde}: as opções de ${item.emoji} não incluem a resposta ${item.quantidade}`,
            );
          }
        }
      }
      if (f.tipo === 'quadro-dez' || f.tipo === 'cartas') {
        const numeros =
          f.tipo === 'quadro-dez'
            ? f.numeros
            : f.cartas.flatMap((c) => ('quadroDez' in c ? [c.quadroDez] : []));
        for (const n of numeros) {
          if (n < 0 || n > 20)
            erros.push(`${onde}: quadro de dez só representa de 0 a 20 (recebeu ${n})`);
        }
      }
      if (f.tipo === 'cartas' && f.cartas.length > 12) {
        avisos.push(`${onde}: mais de 12 cartas não cabem em uma página`);
      }
    });
    if (a.autoria.status !== 'publicado') {
      avisos.push(`Atividade ${a.id}: status "${a.autoria.status}" (não aparece para as famílias)`);
    }
  }

  for (const l of conteudo.livros) {
    unico(l.id, 'Livro');
    if (l.revisao !== undefined) validarRevisao(l.revisao, `Livro ${l.id}`, erros);
    for (const m of l.marcos) {
      if (!idx.marco(m)) avisos.push(`Livro ${l.id}: marco ${m} ainda não existe`);
    }
    if (l.linkCompra !== undefined && !enderecoHttpsValido(l.linkCompra)) {
      erros.push(`Livro ${l.id}: linkCompra precisa ser um endereço https`);
    }
    if (l.tipo !== undefined && !(TIPOS_INDICACAO as readonly string[]).includes(l.tipo))
      erros.push(`Livro ${l.id}: tipo "${String(l.tipo)}" fora de ${TIPOS_INDICACAO.join(', ')}`);
    if ((l.tipo === 'obra' || l.tipo === 'musica') && !l.fonte?.trim())
      erros.push(`Livro ${l.id}: ${l.tipo} precisa de "fonte" registrada`);
    for (const linha of l.linhas ?? []) {
      if (!idx.linha(linha)) erros.push(`Livro ${l.id}: linha ${linha} não existe`);
    }
    if (l.linkGratuito !== undefined && !enderecoHttpsValido(l.linkGratuito)) {
      erros.push(`Livro ${l.id}: linkGratuito precisa ser um endereço https`);
    }
  }

  for (const i of conteudo.acervo) {
    unico(i.id, 'Item do acervo');
    if (!enderecoHttpsValido(i.url))
      erros.push(`Acervo ${i.id}: url precisa ser um endereço https`);
    if (i.idade[0] > i.idade[1] || i.idade[0] < 2 || i.idade[1] > 8) {
      erros.push(`Acervo ${i.id}: idade fora de 2 a 8 anos`);
    }
  }

  return { erros, avisos };
}

/** Links do conteúdo só podem ser https (nada de javascript:, http ou endereço relativo). */
export function enderecoHttpsValido(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}
